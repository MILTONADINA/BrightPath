# Feature: Native Offline Journeys under One Error Contract

**Feature ID:** 25
**BrightPath feature:** BPA-NATIVE-OFFLINE-JOURNEYS
**Branch pattern:** `feature/25-native-offline-journeys`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Native offline journeys (attendance and other admitted daily operations) fail, retry and recover through one generated error envelope and registry, so no 409, 401, timeout, lost response or provider-degraded state ever deletes work, leaks internals or invites a duplicate effect.
**Graph tasks:** PRODUCT-D1-BPA-NATIVE-OFFLINE-JOURNEYS (spec) · PRODUCT-D2..D5-BPA-NATIVE-OFFLINE-JOURNEYS (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-01](feature-01-academic-publication.md) `PRODUCT-D3-BPA-ACADEMIC-PUBLICATION` (before this feature's D4/D5); [feature-09](feature-09-communication-moderation.md) `PRODUCT-D3-BPA-COMMUNICATION-MODERATION` (before this feature's D4/D5); [feature-19](feature-19-finance-collection.md) `PRODUCT-D3-BPA-FINANCE-COLLECTION` (before this feature's D4/D5); [feature-31](feature-31-record-boundaries.md) `PRODUCT-D3-BPA-RECORD-BOUNDARIES` (before this feature's D4/D5); [feature-39](feature-39-typed-offline.md) `PRODUCT-D3-BPA-TYPED-OFFLINE` (before this feature's D4/D5); [feature-52](feature-52-api-cohort-export.md) `PRODUCT-D3-BPB-API-COHORT-EXPORT` (before this feature's D4/D5); [feature-57](feature-57-api-sync.md) `PRODUCT-D3-BPB-API-SYNC` (before this feature's D4/D5); [feature-89](feature-89-tertiary-timetable.md) `PRODUCT-D3-BPB-TERTIARY-TIMETABLE` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): [BPB-API-SYNC](feature-57-api-sync.md) (outbound operation contract and conflict primitives); [BPA-TYPED-OFFLINE](feature-39-typed-offline.md) (allowlisted operation records); [BPA-RECORD-BOUNDARIES](feature-31-record-boundaries.md) (feature 31, attendance commit semantics); [BPA-NATIVE-SESSION-CUSTODY](feature-26-native-session-custody.md) (feature 26, session and push/event catch-up); [BPB-API-DTO-ERRORS](feature-53-api-dto-errors.md) (strict DTO and operation-only responses); and, because the graph joins their D3 primitives into the native offline journeys, [BPA-ACADEMIC-PUBLICATION](feature-01-academic-publication.md) (grade and report states), [BPA-COMMUNICATION-MODERATION](feature-09-communication-moderation.md) (message states), [BPA-FINANCE-COLLECTION](feature-19-finance-collection.md) (payment and settlement states), [BPB-API-COHORT-EXPORT](feature-52-api-cohort-export.md) (export states) and [BPB-TERTIARY-TIMETABLE](feature-89-tertiary-timetable.md) (timetable states)
**Related:** BP-ERROR-CONTRACT-001 with BP-ERROR-CONTRACT-AC-001 and Blueprint-derived BP-BLUEPRINT-0314-R02, 0364-R01, 0371-R01, 0388, 0389, 0390 acceptance; BP-IDENTIFIER-CONTRACT-001; OWNER-API-001; ADR-005, ADR-007; CLAUDE.md rules 3, 6, 9, 10; API_DESIGN_SPEC.md; UX_SPEC.md; FIRST_SCHOOL_PORTAL_V1 sections 4 and 6

---

## User Stories

### US-25.1: One generated error envelope and registry for every client
**As a** client developer (portal, Flutter) and security reviewer  
**I want** every response and error class to come from one machine-readable registry published through the generated OpenAPI and projected into both clients  
**So that** each failure keeps its documented status and stable product code, leaks no provider token or private identifier, and never needs a prose table or a hand-written SDK branch

**Priority:** P1  
**Independent test:** Trigger validation, authentication, forbidden/non-disclosing lookup, conflict, rate limit and provider-degraded cases against one operation; each returns its registry status, stable code and correlation id, and the generated TypeScript and Dart error types decode every one.  
**Acceptance scenarios:** see ### US-25.1 under Acceptance Criteria

### US-25.2: Unresolved offline work is never deleted by an error
**As a** teacher using the native app on an unreliable network  
**I want** a 409, 401, timeout, exhausted retry budget or validation error to keep my queued work and tell me the safe next step  
**So that** nothing I recorded is silently lost, and I never see an invitation to "charge again" or re-enter what I typed

**Priority:** P1  
**Independent test:** Queue an attendance commit, then answer it with 409, 401, a timeout and retry exhaustion in turn; the intent stays visible as attention with preserved work and a typed next action each time.  
**Acceptance scenarios:** see ### US-25.2 under Acceptance Criteria

### US-25.3: Unauthorized, revoked, disabled, unsupported and provider-degraded states differ
**As a** native app user  
**I want** each unavailable side state to explain what happened and what I can safely do  
**So that** "online", "pushed" and "provider accepted" are never mistaken for reachable, read or settled

**Priority:** P1  
**Independent test:** Drive five fixtures (unauthorized, revoked, profile-disabled, unsupported app version, provider degraded); each renders a different screen with a different safe action.  
**Acceptance scenarios:** see ### US-25.3 under Acceptance Criteria

### US-25.4: A lost response keeps one intent, effect and reconciliation identity
**As a** native app user and finance or attendance owner  
**I want** a retry after a lost response to reuse the same intent, effect and reconciliation identity  
**So that** a provider that already succeeded is reconciled, never repeated with a new request key

**Priority:** P1  
**Independent test:** Make the provider succeed while the response is lost; both generated clients show the same intent/effect/reconciliation identity and offer status, not a new request.  
**Acceptance scenarios:** see ### US-25.4 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-ERROR-CONTRACT-001): An accepted machine schema and the generated OpenAPI MUST own one error envelope and one error registry; no prose table, SDK branch or controller-local shape is a second registry.
- **FR-002** (BP-ERROR-CONTRACT-001): For every `catalogue_operation_id` and error code the registry MUST bind HTTP status, stable domain meaning (namespaced code), safe user message or localization key, minimum typed and redacted details, retryability, idempotency/reconciliation instruction, client state transition and identity/existence-disclosure policy. A code that a global guard puts on the wire in a legacy spelling (`MFA_REQUIRED`, `MFA_POLICY_UNAVAILABLE`, `FORCE_PASSWORD_CHANGE`, `PASSWORD_POLICY_UNAVAILABLE`) MUST resolve to a registered entry with the same HTTP status through the legacy-alias table; the emitted `code` is not renamed (SEC-028), proved by `backend/src/auth/global-guard-error-codes.SEC-028.http.spec.ts`.
- **FR-003** (BP-ERROR-CONTRACT-001): The success schema and the failure schema MUST be distinct generated schemas; a failure carries a stable code, correlation id and typed safe details and MUST NOT contain stack traces, provider tokens, private record identifiers, internal exception text or existence/authorization distinctions.
- **FR-004** (BP-ERROR-CONTRACT-001): HTTP status MUST communicate transport semantics and the stable code MUST communicate product state; validation, unauthenticated, forbidden/non-disclosing lookup, not-found, conflict/stale version, rate limit, unsupported app version, profile disabled, provider degraded and internal failure MUST each keep a distinct documented status and code.
- **FR-005** (BP-ERROR-CONTRACT-001): Unknown code or envelope versions and intermediary or non-JSON responses (proxy HTML, captive portal) MUST become typed unavailable/indeterminate outcomes, and clients MUST retain the safe typed details needed for recovery instead of reducing the failure to a message.
- **FR-006** (BP-ERROR-CONTRACT-001): On native offline journeys a 409, 401, timeout or exhausted retry budget MUST move the unresolved intent to visible attention with preserved work and a safe typed next action; HTTP status alone MUST NOT authorize deleting an intent, and reaching a limit MUST NOT report success.
- **FR-007** (BP-ERROR-CONTRACT-001): Unauthorized, revoked, disabled, unsupported-version and provider-degraded responses MUST render different safe actions; interface-online, push and provider acceptance MUST NOT stand in for backend reachability, authenticated read or settlement.
- **FR-008** (BP-ERROR-CONTRACT-001): Validation and pre-authentication errors MUST retain entered work and MUST NOT reveal whether an account exists; an unknown provider or payment outcome MUST offer reconciliation and MUST NOT show a charge-again or retry-the-effect prompt.
- **FR-009** (BP-ERROR-CONTRACT-001): After a lost response, both generated clients MUST retain the same `intent_id`, server-issued `effect_id` set and reconciliation identity and MUST prohibit a new request key; retry advice MUST NOT repeat a possibly completed effect (payment and provider messages stay indeterminate until authenticated reconciliation is conclusive).

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-ERROR-CONTRACT-001` | CONTROL_PREREQUISITE / PILOT_TEMPLATE_UNAPPROVED | 007, 010..013 | 001..006, 008..009 |

---

## Assumptions

- The graph binds this package to `BP-ERROR-CONTRACT-001` and seven acceptance entries (one control-level and six Blueprint-derived: 0314-R02, 0364-R01, 0371-R01, 0388, 0389, 0390). The Blueprint-derived entries are owned by this requirement even where their candidate (for example BP-CAND-0314 under BP-OFFLINE-REPAIR-001) is owned elsewhere.
- The error registry itself is a control prerequisite owned by the release-authority lane (LB-11, OWNER-API-001); this feature specifies the native offline consequences and the proof, and consumes the registry through the generated OpenAPI. Until the registry exists, the current `HttpExceptionFilter` shape is the baseline and the anchors target the registry contract.
- FIRST_SCHOOL_PORTAL_V1 enables no native or offline journey (online-only, LB-18); the native states are specified for a later profile and proved against fixtures now so the contract is not retrofitted. Online portal errors already use the same envelope.
- Retry limits, batch size, warning age, cache age and reauthentication thresholds are versioned, profile-specific values supported by device and network evidence; none is fixed here.
- Offline queue records are generated, allowlisted operation records with durable intent; arbitrary HTTP mutations are never queued (CLAUDE.md rule 6).

## Edge Cases

- Captive portal or proxy returns HTML with 200: the client classifies it as a typed unavailable/indeterminate outcome, never as data and never as a decoded success.
- Response body exceeds the documented maximum or is truncated: typed malformed/oversized outcome; the intent stays queued.
- A new code or envelope version the client does not know: typed unsupported-version/unavailable outcome with the safe fallback action; no crash, no deletion.
- 401 during sync after refresh fails: the queue is locked to the principal, the session ceremony is offered, and intents are retained; a different principal signing in never sees or sends them.
- 409 stale version on an attendance aggregate: typed conflict with both versions recoverable; the roster is never defaulted to present.
- Device clock skew moves "age" thresholds: ages are computed from server-issued times where available; a skewed clock cannot expire an intent.
- Timeout after a provider may have succeeded: indeterminate state with a reconciliation identity; no "try again" that issues a new key.
- App updated while intents are queued under the old schema: migration is interrupted-safe; unsupported-version state keeps intents and explains the update.
- Rate limit (429) with `Retry-After`: backoff is honored; the budget is bounded and ends in attention, not deletion.
- Validation error on pre-auth screens: entered text kept, no account-existence signal (same copy for unknown and known accounts).

## Success Criteria

- **SC-001**: Every registered response/error class plus unknown, malformed, oversized, stale-version, proxy-HTML, timeout and lost-response cases decodes in both generated TypeScript and Dart clients with 0 lost typed details (AC-001).
- **SC-002**: For each of 409, 401, timeout and exhausted retry budget, 0 queued intents are deleted and 100 percent surface as attention with preserved work and a typed next action.
- **SC-003**: The five side-state fixtures render five distinct screens, each with a distinct safe action; 0 screens treat interface-online, push or provider acceptance as reachability, read or settlement.
- **SC-004**: An injected exception containing a provider token and a private record identifier yields 0 occurrences of either in the response, and a stable code plus correlation id are present.
- **SC-005**: After a simulated lost response following provider success, 0 new request keys are generated and the same intent/effect/reconciliation identity is shown by both clients.
- **SC-006**: All 7 acceptance entries bound to this feature (one Gherkin scenario per distinct AC id) have an executable anchor in each of the four implementation tasks D2-D5 and a `SPEC-CASE requirement-trace` row in D1; `features/anchors/BPA-NATIVE-OFFLINE-JOURNEYS.json` and `check_specs.py` agree row for row.
- **SC-007**: No claim of enablement, availability or release-readiness is made by this feature; its Release Status section is the only statement of profile standing, and it is derived from `FIRST_SCHOOL_PORTAL_V1` and the owner decisions of 2026-10-07.

---

## Data Ownership & Isolation

Error handling must never become an enumeration or cross-scope channel.

| Rule | Requirement |
|---|---|
| **Non-disclosure** | Unauthorized and not-found lookups return the documented non-disclosing outcome; an out-of-scope id and a missing id are indistinguishable. |
| **Scope on replay** | Each queued intent is re-authorized by NestJS against the current principal, tenant, school and resource predicates; a stale device-side check never authorizes anything. |
| **Per-principal queue** | The device queue is owned by one principal and tenant; principal or tenant switch locks it. |
| **Details are scoped** | Typed details contain only fields the caller could already read; no other tenant's identifiers. |
| **Roles** | Role names grant nothing; the registry's authorization codes derive from capability checks, not rank. |
| **Logging** | Authorization denials are logged without protected identifiers or payloads. |

---

## Key Entities

- **Error registry**: generated, versioned list of codes with status, meaning, message key, detail schema, retryability, reconciliation instruction, client transition and disclosure policy.
- **Error envelope**: `code`, `message_key`, `correlation_id`, `details` (typed, redacted), `retry` and `reconciliation` metadata.
- **Offline intent**: `intent_id`, catalogue operation, owner principal, tenant, school, state (`queued|syncing|conflict|indeterminate|attention`), preserved payload reference, next typed action.
- **Effect and reconciliation identity**: server-issued `effect_id` set and reconciliation id bound to one intent.
- **Side state**: unauthorized, revoked, profile-disabled, unsupported-app-version, provider-degraded; each with a safe recovery action.

---

## API Requirements

Registry-driven; paths below are the current neighbours of the offline surface and are all disabled in FIRST_SCHOOL_PORTAL_V1. `catalogue_operation_id` is assigned by LB-09.

| Operation class | Current neighbour | Success | Error codes (registry examples) | Authorization predicate |
|---|---|---|---|---|
| Allowlisted record push | `POST /sync/:table`, `POST /sync/record/:table`, `PATCH/DELETE /sync/record/:table/:id` | operation DTO + effect ids | validation, unauthenticated, forbidden/non-disclosing, conflict (stale), rate limit, unsupported app version, profile disabled, internal | capability + tenant + school + resource, durable idempotency (`ZERO_OR_ONE` or declared graph) |
| Offline pack request | `POST /sync/offline-pack` | manifest | same set | capability + admission |
| Conflict read | `GET /sync/conflicts/:table/:id` | both versions | non-disclosing not-found, stale | resource predicate |
| Preload | `GET /offline/preload` | cursor page | validation, rate limit | capability |
| Status / reconciliation read | by `intent_id` | intent state, effect ids, reconciliation | not-found (non-disclosing), indeterminate | owner principal + scope |

**Closed table allowlist (independent audit addition).** The current `POST /sync/:table`, `POST /sync/record/:table` and `PATCH/DELETE /sync/record/:table/:id` routes (`SyncController`, `SyncRecordController`) take the target table from the path. On the target contract the path segment MUST resolve through the generated, closed operation-record allowlist to exactly one `catalogue_operation_id` before any database access; an unlisted `:table`, a listed table whose operation is not admitted by the active profile, or a payload that does not match that operation's generated DTO MUST be refused with the registered code, and the server MUST never derive a Prisma model or SQL identifier from the path text. A generic table write is the "arbitrary HTTP mutation" CLAUDE.md rule 6 forbids.

Every list endpoint is paginated at most 100 per page. Every public/auth endpoint is rate limited, and offline replay has its own abuse model (SECURITY_SPEC 1.2): sync routes use a per-principal, per-device and per-tenant limiter with an atomic counter shared across Vercel instances that fails closed (no write) on counter-store failure and answers the registered rate-limit code with a `retry_after`, sized so that a device returning with its maximum queue completes catch-up within the profile window while a flooding client cannot exhaust the tenant budget. DTOs are validated (class-validator); unknown fields rejected. OpenAPI is generated from NestJS; the Dart and TypeScript projections must preserve status, code, safe details, catalogue type, intent/effect/reconciliation identities and retry policy. Idempotent replay returns the one existing result/status; it is not a duplicate-conflict error.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

**Native (Flutter, Material 3 / Cupertino).**
- *Attention list* ("Needs attention"): each intent card shows what was recorded, its state, the safe next action (retry now, review conflict, sign in again, update the app, wait for reconciliation) and never a delete-by-error. States: loading, empty ("Nothing needs attention"), error (typed), offline (labelled local), denied/revoked.
- *Side-state screens*: five distinct designs for unauthorized, revoked, profile-disabled, unsupported app version, provider degraded; each with its own primary action and a support route.
- *Validation and pre-auth errors*: inline field errors, entered values preserved, identity-opaque copy.
- *Indeterminate outcome*: "We are checking the result" with a status action; no "charge again".
- Accessibility: 48 dp targets, screen-reader labels naming state and action, no colour-only status, text scaling; tested on a low-end Android device.

**Portal (MUI).** The same registry drives alert components: `Alert` with code-specific action, preserved form values, a correlation id the user can copy for support, WCAG 2.2 AA.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

- Existing: `idempotency_keys` (keyed by `key`, with `method`, `path`, `response`, `status_code`, a nullable `tenant_id` and `expires_at`; no digest column today) and sync tables; no new business table is mandated by this feature.
- Registry is a build artifact (generated from the NestJS source of truth and published in `backend/openapi.json`); it is not edited by hand in either client.
- Device (Drift/SQLite, not Postgres): `offline_intent(intent_id PK, owner_principal, tenant_id, organization_id, catalogue_operation_id, state, attempt_count, first_seen_at_server_time, last_error_code, last_error_correlation, payload_ref, effect_ids, reconciliation_id)`; no request headers, no bearer token, no provider URL. The database file holding queued payloads is encrypted at rest with a key held by the platform-backed secure adapter of the native session authority (feature 26; the exact representation is the pending custody ADR), is readable only while that principal's session is unlocked, and is purged or quarantined on sign-out, principal switch, revocation or profile withdrawal. Queue length per principal and device, automatic attempts per intent and maximum intent age before attention are profile values with recommended defaults in OPEN question 2.
- Server: where an operation needs a durable reconciliation record, it is tenant-scoped (`tenant_id`, school scope), RLS-enabled, with a migration under `supabase/migrations/`; error codes are never stored as free text.

---

## Security, Privacy & Offline

**Threats.** Information leakage through error text; account enumeration on pre-auth screens; blind retry that repeats a payment or commit; arbitrary request replay; token retention in queued headers; a device queue read by another principal.

**Controls.** Redaction before serialization (provider tokens, private ids, stack traces); single registry with distinct codes; identity-opaque pre-auth messages; idempotent replay returning the one result; allowlisted generated records only; per-principal queue; unknown outcome shown as reconciling, not failed.

**PII classes.** Queued payloads may contain learner data: held only under the custody class of the admitted journey and purged on sign-out, revocation or profile withdrawal.

**Audit events.** Intent entered attention; intent resolved; conflict resolved with actor; reconciliation completed; denied replay (count only).

**Offline-capable portion.** None in FIRST_SCHOOL_PORTAL_V1 (online-only). For a later profile: exactly the allowlisted operation records of admitted journeys; queued is never shown as "saved on server"; provider accepted is never shown as settled/delivered; push is never shown as read. Recovery point: server-acknowledged writes; unsynced device input is lost with the device and the UI says so.

---

## Non-Functional Requirements

**Performance (profile evidence, not defaults).** Error decoding adds no extra round trip; envelope size is bounded by the registry. Measure on a current, obtainable low-end Android phone and a constrained network: time to render the attention list with the profile's maximum queue length, memory while holding the maximum queue, and cold start; record them as versioned profile evidence (CLAUDE.md rule 7). No number is asserted here.

**Scale.** Queue length per device is bounded by a profile value; attempts per intent are bounded; a school with 150 staff devices produces bounded sync traffic with jittered backoff.

**Availability / RPO / RTO.** Server RPO per LB-32. Device queue has no RPO; loss states (lock, repair, loss) are explicit.

**Localisation.** Message keys, not strings, cross the wire; English only in V1; dates in the school timezone; plural and number formats by locale.

**Accessibility.** WCAG 2.2 AA for portal; native platform guidance; errors announced with state and action.

**Data retention.** Queued payload retention follows the custody class; correlation ids retained per audit schedule.

---

## Observability & Operations

- **Logs:** structured with `code`, `correlation_id`, operation class and outcome; no payloads, tokens or private identifiers.
- **Metrics:** `error_response_total{code,operation_class}`, `offline_intent_attention_total{reason}`, `offline_intent_age_seconds` histogram, `reconciliation_pending_total`, `registry_unknown_code_total` (client-reported only if telemetry is approved; browser diagnostics are off for V1).
- **Alerts:** unknown or unregistered code returned by the server (must be zero; any occurrence opens an incident); a registry/OpenAPI digest mismatch against either client projection; sustained rise in attention states; indeterminate outcomes older than the profile threshold.
- **SLO impact:** error rate and reconciliation latency per enabled journey; thresholds come from measurement.
- **Runbooks:** "unknown error code in the field", "attention backlog after outage", "reconcile indeterminate provider outcome".
- **Support tooling:** lookup by correlation id returning the redacted envelope and intent state; no payload viewing.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Idempotency / reconciliation | Recovery |
|---|---|---|---|---|
| Network loss | connectivity monitor + failed request | Offline state, queued is not saved | Same `intent_id`, new `request_id` per attempt | Automatic bounded retry; attention at limit |
| Provider outage | provider-degraded code | Provider-degraded screen; work kept | No new effect; status read by intent | Retry when healthy |
| Partial write | server effect graph state | Per-item outcomes | Retry reproduces exact declared effect set | Reconcile nodes |
| Duplicate request | key + digest match | Same result, not a conflict error | Existing result returned | None |
| Concurrent edit (409) | stale-version code | Conflict screen with both versions | Intent preserved as conflict | Reasoned resolution appends history |
| Lost response | timeout after possible effect | "Checking result" | Same intent/effect/reconciliation identity; no new key | Authenticated status resolves |
| Revoked access mid-flow | 401/403 registry code at next boundary | Revoked state; replay denied | Initiated external effects enter restricted reconciliation | New grant; queue unlocks only for the same principal |
| Unknown envelope / proxy HTML | decode failure | Typed unavailable/indeterminate | Intent retained | Retry or update app |
| Unsupported app version | version code | Update required (offline recovery path kept) | Intent retained | Update, then replay |

---

## Rollout, Migration & Feature Flags

- **Gating:** native offline journeys are dark in FIRST_SCHOOL_PORTAL_V1. Registry enforcement ships first for the online portal, then native.
- **Migration order (expand/contract):** (1) publish registry and envelope v1 beside the current filter shape; (2) generate both client projections; (3) switch controllers to the registry in report-only mode (compare shapes); (4) enforce; (5) retire legacy shapes after one release. Client decoders accept old and new for one version window (mixed-version safe).
- **Data import:** none.
- **Flags/kill-switch:** envelope enforcement flag per module; unsupported-version gate is server-controlled and fail-safe for recovery (offline recovery stays possible).
- **Rollback:** disable enforcement flag; never drop queued intents; keep registry additive (codes are never reused or removed within a major).

---

## Dependencies, Risks & Open Questions

**Upstream:** OWNER-API-001/LB-11 registry decisions; BPB-API-SYNC; BPA-TYPED-OFFLINE; BPB-API-DTO-ERRORS. **Downstream:** every enabled journey's UX states (BPA-UX-JOURNEYS, BPA-UX-ACCESSIBILITY).

| Risk | Mitigation |
|---|---|
| Second registry emerges in a Dart or TS branch | Single generated source; contract test fails on a hand-written code |
| "Retry" button repeats a payment | Registry `retryability` + reconciliation instruction; lost-response test |
| Error text leaks existence | Non-disclosure policy per code; enumeration tests |
| Attention backlog frightens users | Plain-language next actions; counts; support route |
| Unknown future codes crash old apps | Typed unavailable fallback for unknown codes |

**Open questions.** (Each is now answered in "Decisions applied 2026-10-09" at the end of this section, which governs over any older open label or recommended default here; owner-only items stay open.) (1) Final envelope field names and namespacing (OWNER-API-001 / LB-11, release-authority lane). (2) Retry, queue and age thresholds: owner operations with UX (OWNER-UX-001, profile evidence), before any native profile enables a journey; recommended defaults until measured: at most 500 queued intents per principal per device (the 501st is refused locally with a visible message, never silently dropped), at most 8 automatic attempts per intent with exponential backoff from 5 s capped at 15 min plus full jitter, an intent unresolved for 72 h moves to attention, an indeterminate provider outcome older than 30 min raises the reconciliation alert. (3) Whether the first native profile includes payment settlement at all (owner; profile says none).

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **O-57-6** (DECIDED). Who anchors the client halves of STATUS-UX, STORAGE-ARCHITECTURE, FOREGROUND-RECOVERY, DOCUMENT-CUSTODY and the service-worker policy BP-BLUEPRINT-0674? **Decided value:** Assign by surface, not by widening feature 57: STATUS-UX client half to feature 41 (UX journeys); STORAGE-ARCHITECTURE, FOREGROUND-RECOVERY and DOCUMENT-CUSTODY native halves to feature 25 (native offline journeys); BP-BLUEPRINT-0674 service-worker policy to feature 27 (offline boundaries). Each owning spec adds the anchors in its next D1 edit; until then those criteria stay unverified and no native profile can cite them.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **OWNER-UX-001-BUDGETS** (DECIDED-PENDING-EVIDENCE). Numeric UX budgets: offline storage/queue/purge budgets (27), native retry/queue/age thresholds (25), native offline envelope values (39), TVET offline bounds (92 Q4), quiz size bounds (O-71-1), numeric performance budgets (40). **Decided value:** No numeric budget is approved now. Provisional targets to measure against: release 1 retains nothing offline, so no storage budget is needed (27); native, when a profile is drafted, at most 500 queued intents per principal per device with the 501st refused visibly, at most 8 automatic attempts with exponential backoff from 5 s capped at 15 min plus full jitter, 72 h to attention, 30 min indeterminate-provider alert (25); TVET at most one plan period of unsynced entries with a hard truthful refusal (92); quiz bounds as stated in feature 71 API Requirements (O-71-1). Values are frozen only from measurement on the named low-end Android phone over the constrained profile (no better than Slow 4G). Evidence that changes it: LB-24 measurements on the purchased device.
- **LB-11** (DECIDED). Error/identifier registry freeze and final typed code names (25 Q1, 41 c, 51 Q1, 54 Q2, 55 Q3, 56 Q2, 94 Q2). **Decided value:** Freeze the LB-11 registry skeleton at TRUST-R1 (2026-10-30) for list A operations: one registry in backend/src/common/errors/error-codes.ts, DOMAIN.CATEGORY.SPECIFIC names, statuses only from ERROR_STATUS_MAP, VALIDATION.FIELD_REQUIRED and VALIDATION.FIELD_INVALID reused, each entry with retryability and a reconcile instruction. Every SCREAMING_SNAKE or two-part code in a feature spec is a working label that feature 53 registers in that form when the operation is admitted; WORKFLOW.* codes (94) join the same registry, not a second one. Envelope field names follow API_DESIGN_SPEC identifiers (catalogue_operation_id, intent_id, request_id, idempotency_key, effect_id). Generated TypeScript and Dart projections are the only client source.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-19-3** (DECIDED). Whether any payment provider operation is ever admitted (19, 25 Q3, 29 Q3, 73, 75). **Decided value:** None in release 1 (manual cash and bank only; provider credentials absent from release environments). A later admission names country, currency, product, version and account, with sandbox and controlled-live receipts, under an OWNER-PROVIDER-001 amendment and OWNER-COMMERCIAL-001 cost ownership.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

| Layer | What is proved | Anchor home |
|---|---|---|
| Unit (policy helper) | Registry rules: every code binds status, meaning, message key, details, retryability, reconciliation instruction, client transition and disclosure; no unregistered code | D2 `graph-native-offline-journeys-policy-helper.spec.ts` |
| Integration | Server returns each registered class with its documented status and stable code; redaction removes tokens and private ids; lost-response replay returns the same effect set | D3 `sync-offline.controller.spec.ts`, `sync.controller.spec.ts`, `sync-upsert.service.spec.ts`, `sync-conflict-read.service.spec.ts`, `sync-offline-authz.spec.ts`, `dto/sync-push.dto.spec.ts` |
| Contract | Generated TypeScript and Dart decode every class plus unknown, malformed, oversized, stale-version, proxy-HTML, timeout and lost-response | D3 `sync-generated-contract.integration.spec.ts`; D4 `error_envelope_contract_test.dart` |
| Flutter widget/unit | Attention list, five side-state screens, work-preserving validation, lost-response identity | D4 `sync_attention_state_test.dart`, `native_side_states_test.dart`, `error_preserves_work_test.dart`, `lost_response_identity_test.dart` |
| Device | 409/401/timeout/retry exhaustion with a real queue on a low-end Android phone | D5 `native_offline_attention_test.dart` |
| Acceptance | All seven entries end to end | D5 `graph-native-offline-journeys-acceptance.spec.ts` |

**Gates:** canonical backend verification `run` then `check`; `bash scripts/ci-local-gates.sh`; coverage 99/99/99/81; `openapi-freshness` (the registry is part of `openapi.json`); semgrep ratchet (no hand-written second registry, no `catch` that drops error details); Flutter `FLUTTER_SUPPRESS_ANALYTICS=true flutter test` and the device lane. **Mutation proof:** remove the never-delete rule, the redaction, the identity retention or one registry code and watch the matching anchor fail.

---

## DevSecOps & Supply Chain

**STRIDE.** Spoofing: forged error body from a proxy (decoded as unavailable, never trusted). Tampering: modified envelope version (unknown version becomes typed unavailable). Repudiation: correlation id plus audit of resolved attention items. Information disclosure: stack traces, provider tokens, private ids, existence signals (redaction + non-disclosure policy; injected-exception test). Denial of service: retry storms (bounded budget, jitter, `Retry-After`). Elevation: error path bypassing authorization (replay re-authorizes).

**OWASP mapping.** API8 security misconfiguration / improper error handling, API4 resource consumption (429), API2 authentication (401 handling), ASVS V7 error handling and logging, MASVS-CODE and MASVS-STORAGE for the queue.

**Tooling.** Semgrep: forbid `res.status(...).json({ message: err.message })` style leaks in controllers and forbid Dart `catch (_) {}` around sync calls; ratchet must not grow. Secrets: none in envelopes or queue; provider tokens only in the native session authority. Dependencies: none new; the registry and clients are generated by the pinned OpenAPI scripts (supply-chain pinned). SBOM unchanged; least-privilege service role for reconciliation reads.

---

## Code Quality & Consistency

Layering: controller (DTO + Swagger) -> service -> helper; errors thrown as `DomainException` with a registered code from `backend/src/common/errors/error-codes.ts`; the global `HttpExceptionFilter` is the only serializer, and it emits the registry envelope. Reuse: `backend/src/sync/*`, `backend/src/offline/*`, `common/errors`, `common/filters`, `common/interceptors/idempotency.interceptor.ts`; Flutter `lib/core/offline/offline_error.dart`, `sync_failure_banner_view.dart`, `sync_failed_operations_copy.dart`, `sync_dio_failure_helper.dart` and the `core/api` interceptors are extended, not forked. Both clients use generated types from `packages/shared` and `packages/dart-sdk` only. Naming: stable namespaced codes (`domain.reason`), never reused. Caps: services 200, controllers 150, portal 300, Flutter lib 200 lines. Generated code untouched. Sibling consistency: identical vocabulary with features 26, 27, 28 and BPB-API-DTO-ERRORS.

---

## UX Content, Design System & Accessibility

Components: MUI v7 `Alert` (severity by code class) and `Dialog` on web; Material 3 `Card`, `Banner`, `SnackBar` and Cupertino alerts on native, themed from existing tokens. Information architecture: "Needs attention" is a top-level native destination with a count badge; side states are full-screen but never dead ends (a support action is always present). Microcopy: plain language, states what happened and what to do; examples: "We saved your attendance on this phone. It has not reached the school yet. We will keep trying." / "We are checking whether the payment went through. Please do not pay again." / "Update the app to continue. Your saved work is safe." Pre-auth errors use the same sentence for every account. Keys not strings; logical layout properties for RTL readiness. Low bandwidth: no remote images in error screens; short strings. WCAG 2.2 AA: errors announced with state and action, focus moved to the first invalid field, contrast 4.5:1, 48 dp targets, text scaling to 200 percent; tested with axe, TalkBack/VoiceOver passes and Flutter semantics tests.

---

## Compliance & Data Governance

**Data classes.** Error details and correlation ids must not carry personal data; queued payloads carry learner data under the journey's custody class. **Minimisation:** typed details name fields, not values. **Lawful basis / consent:** unchanged by this feature; local queue storage needs the LB-08 matrix entry for any later offline journey. **Retention / deletion:** queued payload purged on sign-out, revocation, resolution or profile withdrawal; correlation ids retained per audit schedule. **Subject access / export:** error envelopes are not a record of processing beyond audit; the server record answers requests. **Cross-border:** none added. **Processor obligations:** crash/diagnostic processors only as LB-26 allows (backend only, scrubbed). **Audit trail:** attention resolution, reconciliation completion and denied replay (count only). Links: LB-08, LB-26, OWNER-API-001.

---

## Documentation & Support

Swagger decorators for every response/error class; regenerated `backend/openapi.json`, `packages/shared` and `packages/dart-sdk` projections; `API_DESIGN_SPEC.md` error section updated to point at the registry (not a second table); `UX_SPEC.md` side-state patterns updated; runbooks "unknown error code in the field", "attention backlog after outage", "reconcile indeterminate provider outcome"; teacher guide "What does Needs attention mean"; support script keyed by correlation id; release notes state that native offline journeys remain disabled in the first release.

---

## Blueprint Reconciliation

BLUEPRINT.md chapters 11 (offline), 13 (UI/UX states) and 14 (API & contract architecture) are the sources: BP-CAND-0314 (11.3), 0364 (13.4), 0371 (13.6), 0388, 0389, 0390 (14.4). All are `ACCEPTED` future specifications; BP-CAND-0314 is owned by BP-OFFLINE-REPAIR-001 (BPB-API-SYNC) but its acceptance entry is bound to this package.

### Source spans

| Candidate | BLUEPRINT.md lines | Section | Owning requirement | Reviewed outcome | Disposition |
|---|---|---|---|---|---|
| `BP-CAND-0314` | 2455-2460 | 11. Offline & Degraded Operation > 11.3 Pull and outbound operation contract > Independent proof | `BP-OFFLINE-REPAIR-001` | Retry and age limits surface attention instead of discarding intent. | ACCEPTED |
| `BP-CAND-0364` | 2866-2870 | 13. UI/UX & Service Design > 13.4 Complete interaction states > Independent proof | `BP-ERROR-CONTRACT-001` | Unavailable side states retain distinct safe recovery semantics. | ACCEPTED |
| `BP-CAND-0371` | 2929-2933 | 13. UI/UX & Service Design > 13.6 Forms and high-integrity actions > Independent proof | `BP-ERROR-CONTRACT-001` | Errors preserve work and communicate safe typed next actions. | ACCEPTED |
| `BP-CAND-0388` | 3111-3116 | 14. API & Contract Architecture > 14.4 Response and error contract > Independent proof | `BP-ERROR-CONTRACT-001` | Generate distinct success and safe typed error response schemas. | ACCEPTED |
| `BP-CAND-0389` | 3117-3121 | 14. API & Contract Architecture > 14.4 Response and error contract > Independent proof | `BP-ERROR-CONTRACT-001` | Preserve separate transport statuses and actionable product failure states. | ACCEPTED |
| `BP-CAND-0390` | 3122-3128 | 14. API & Contract Architecture > 14.4 Response and error contract > Independent proof | `BP-ERROR-CONTRACT-001` | Preserve intent/effect/reconciliation identities and operation-specific retry policy across both clients. | ACCEPTED |

### Contradictions and resolutions

| # | BLUEPRINT.md / source statement | Conflicts with | Resolution | Status |
|---|---|---|---|---|
| C1 | BLUEPRINT.md 14.4 asks for an error with "safe localized message key/text" | UI_SPEC/profile: English only in V1 | Message keys are the contract; English text only in V1; later locales add text without code changes | Resolved (OWNER-UX-001) |
| C2 | BP-CAND-0314 sits under BP-OFFLINE-REPAIR-001 but the graph binds its acceptance to BP-ERROR-CONTRACT-001 | Ownership split across BPA-NATIVE-OFFLINE-JOURNEYS and BPB-API-SYNC | This feature proves the client/attention consequences; BPB-API-SYNC owns the repair semantics | Resolved by scoping; confirm at next graph reconciliation |
| C3 | Current `HttpExceptionFilter` response shape (`success:false`) predates the registry | BP-ERROR-CONTRACT-001: one generated envelope | Migrate behind report-only comparison, then enforce | OPEN until D3 lands (decision OWNER-API-001) |
| C4 | BLUEPRINT.md 14.4 lists "unsupported app" and "profile disabled" as codes | FIRST_SCHOOL_PORTAL_V1: forced-update activation disabled until an accepted signed app-support policy (CLAUDE.md) | Codes exist in the registry; forced-update behavior stays off and recovery stays offline-safe | Resolved (CLAUDE.md Do/Don't table) |
| C5 | Declared graph write paths for this package are `backend/src/offline/**` and `backend/src/sync/**` only | Dart tests and the device test are outside them | Declared `new_paths` for those anchors; catalogue boundary amendment | ADDRESSED IN CANDIDATE (candidate catalogue rebind on `feature/catalogue-rebind-2026-10-09`, effective only once installed with graph package 1d: D4 and D5 name Dart and device cases, which the backend-only recipe cannot execute, so both are declared `CANONICAL-MULTISURFACE-V1` and own the Flutter test files and their `apps/flutter/lib` subjects as their own write paths; owner: engineering lead) |
| C6 | Profile: no native app, no offline journey | BLUEPRINT.md 11 describes native offline journeys | Specified and proved on fixtures; not enabled | Resolved (LB-18, LB-05) |

---

## Acceptance Criteria (Gherkin)

### US-25.1 — One generated error envelope and registry for every client

These scenarios prove the server-side registry and the generated-client compatibility; the native recovery behavior follows in the next stories.

#### Scenario: BP-ERROR-CONTRACT-AC-001: Generated TypeScript/Dart compatibility and end-to-end tests exercise every registered

*   **Given** a native offline journey using an allowlisted operation record, the generated error registry in force and a backend that can return every registered error class
*   **And** a two-tenant, two-sibling-school fixture with one authorized teacher, one forbidden actor and a separately constructed queue of intents
*   **When** the generated TypeScript and Dart compatibility suite and the end-to-end suite exercise every registered response and error class, plus an unknown code, a malformed body, an oversized body, a stale-version response, proxy HTML, a timeout and a lost response
*   **Then** every case decodes to its registry outcome or to a typed unavailable/indeterminate outcome in both clients with the safe typed details retained
*   **And** authorization and not-found policy does not enumerate (an out-of-scope id and a missing id are indistinguishable)
*   **And** validation errors identify safe, actionable fields
*   **And** retry advice never repeats a possibly completed effect
*   **And** payment and provider messages stay indeterminate until authenticated reconciliation proves a conclusive outcome
*   **And** the outcome is recorded against `BP-ERROR-CONTRACT-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0388-AC-001: Trigger an internal exception containing a provider token and private record identifier

*   **Given** a native offline journey using an allowlisted operation record, the generated error registry in force and a backend that can return every registered error class
*   **And** a two-tenant, two-sibling-school fixture with one authorized teacher, one forbidden actor and a separately constructed queue of intents
*   **When** an internal exception whose message contains a provider token and a private record identifier is triggered inside an operation
*   **Then** the generated error response contains neither value
*   **And** it retains a safe stable code and a correlation id that support can look up
*   **And** the stack trace, provider internals and existence or authorization distinctions are absent
*   **And** the outcome is recorded against `BP-BLUEPRINT-0388-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0389-AC-001: Trigger validation, authentication, forbidden/non-disclosing lookup, conflict

*   **Given** a native offline journey using an allowlisted operation record, the generated error registry in force and a backend that can return every registered error class
*   **And** a two-tenant, two-sibling-school fixture with one authorized teacher, one forbidden actor and a separately constructed queue of intents
*   **When** validation, authentication, forbidden or non-disclosing lookup, conflict, rate limit and provider-degraded cases are each triggered on the same operation
*   **Then** each case returns its documented HTTP status
*   **And** each case carries a distinct stable product code, so transport semantics and product state are never conflated
*   **And** the codes and statuses match the registry bound to that `catalogue_operation_id`
*   **And** the outcome is recorded against `BP-BLUEPRINT-0389-AC-001` and its evidence appears in the Test Coverage Map

---

### US-25.2 — Unresolved offline work is never deleted by an error

#### Scenario: BP-BLUEPRINT-0314-R02-AC-001: A 409, 401, timeout or exhausted retry budget cannot delete an unresolved intent

*   **Given** an attendance commit intent queued on the device with work preserved
*   **When** the server answers 409, or 401 after refresh failure, or the request times out, or the retry budget is exhausted
*   **Then** the intent is never deleted by that response
*   **And** it appears in the "Needs attention" list as visible attention with the preserved work shown
*   **And** the card offers a safe typed next action (review conflict, sign in again, retry later, wait for reconciliation)
*   **And** reaching the retry limit does not report success
*   **And** the outcome is recorded against `BP-BLUEPRINT-0314-R02-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0371-R01-AC-001: Validation and pre-auth errors retain entered work without revealing account existence

*   **Given** a user filling a form on a pre-authentication screen and on a post-authentication screen with unsent work
*   **When** validation fails, or sign-in fails for an unknown or a known account, or a payment outcome is unknown
*   **Then** the entered values are kept and the affected field or operation is named
*   **And** the pre-auth message is identical for known and unknown accounts so no account existence is revealed
*   **And** an unknown provider outcome offers "check the result" reconciliation and never a charge-again or retry-the-payment prompt
*   **And** the outcome is recorded against `BP-BLUEPRINT-0371-R01-AC-001` and its evidence appears in the Test Coverage Map

---

### US-25.3 — Unauthorized, revoked, disabled, unsupported and provider-degraded states differ

#### Scenario: BP-BLUEPRINT-0364-R01-AC-001: Unauthorized, revoked, disabled, unsupported-version and provider-degraded responses render

*   **Given** a native offline journey using an allowlisted operation record, the generated error registry in force and a backend that can return every registered error class
*   **And** a two-tenant, two-sibling-school fixture with one authorized teacher, one forbidden actor and a separately constructed queue of intents
*   **When** the backend answers unauthorized, revoked, profile-disabled, unsupported-app-version and provider-degraded in turn
*   **Then** the app renders five different screens with five different safe actions (sign in, access removed, not available for your school, update the app, wait and check status)
*   **And** interface-online is not shown as backend-reachable
*   **And** a received push is not shown as read and provider acceptance is not shown as delivered or settled
*   **And** queued work is labelled as not yet saved on the server
*   **And** the outcome is recorded against `BP-BLUEPRINT-0364-R01-AC-001` and its evidence appears in the Test Coverage Map

---

### US-25.4 — A lost response keeps one intent, effect and reconciliation identity

#### Scenario: BP-BLUEPRINT-0390-AC-001: Make the provider succeed while the response is lost

*   **Given** a provider-backed operation whose provider call succeeds
*   **When** the response to the client is lost and the user or the retry loop acts again
*   **Then** both generated clients retain the same intent, effect and reconciliation identity
*   **And** a new request key is prohibited, so the provider effect cannot be repeated
*   **And** an authenticated status read resolves the outcome and the idempotent replay returns the one existing result, not a duplicate-conflict error
*   **And** the outcome is recorded against `BP-BLUEPRINT-0390-AC-001` and its evidence appears in the Test Coverage Map

---

## Test Coverage Map

One row per `ac_map` entry of every graph task; the same rows, in the same order, are in `features/anchors/BPA-NATIVE-OFFLINE-JOURNEYS.json`. D1 rows are specification traces; D2-D5 rows are executable. Anchors whose file is not in the task's declared write paths are listed under `new_paths` in the anchors file and in the open items of this feature.

| Scenario | Task | Requirement | AC | Executable anchor |
|---|---|---|---|---|
| BP-ERROR-CONTRACT-AC-001: Generated TypeScript/Dart compatibility and end-to-end tests exercise every registered | D1 | `BP-ERROR-CONTRACT-001` | `BP-ERROR-CONTRACT-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0314-R02-AC-001: A 409, 401, timeout or exhausted retry budget cannot delete an unresolved intent | D1 | `BP-ERROR-CONTRACT-001` | `BP-BLUEPRINT-0314-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0364-R01-AC-001: Unauthorized, revoked, disabled, unsupported-version and provider-degraded responses render | D1 | `BP-ERROR-CONTRACT-001` | `BP-BLUEPRINT-0364-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0371-R01-AC-001: Validation and pre-auth errors retain entered work without revealing account existence | D1 | `BP-ERROR-CONTRACT-001` | `BP-BLUEPRINT-0371-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0388-AC-001: Trigger an internal exception containing a provider token and private record identifier | D1 | `BP-ERROR-CONTRACT-001` | `BP-BLUEPRINT-0388-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0389-AC-001: Trigger validation, authentication, forbidden/non-disclosing lookup, conflict | D1 | `BP-ERROR-CONTRACT-001` | `BP-BLUEPRINT-0389-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0390-AC-001: Make the provider succeed while the response is lost | D1 | `BP-ERROR-CONTRACT-001` | `BP-BLUEPRINT-0390-AC-001` | `SPEC-CASE requirement-trace` |
| BP-ERROR-CONTRACT-AC-001: Generated TypeScript/Dart compatibility and end-to-end tests exercise every registered | D2 | `BP-ERROR-CONTRACT-001` | `BP-ERROR-CONTRACT-AC-001` | `JEST-CASE backend/src/common/graph-native-offline-journeys-policy-helper.spec.ts::policy: BP-ERROR-CONTRACT-AC-001: Generated TypeScript/Dart compatibility and end-to-end tests exercise every registered` |
| BP-BLUEPRINT-0314-R02-AC-001: A 409, 401, timeout or exhausted retry budget cannot delete an unresolved intent | D2 | `BP-ERROR-CONTRACT-001` | `BP-BLUEPRINT-0314-R02-AC-001` | `JEST-CASE backend/src/common/graph-native-offline-journeys-policy-helper.spec.ts::policy: BP-BLUEPRINT-0314-R02-AC-001: A 409, 401, timeout or exhausted retry budget cannot delete an unresolved intent` |
| BP-BLUEPRINT-0364-R01-AC-001: Unauthorized, revoked, disabled, unsupported-version and provider-degraded responses render | D2 | `BP-ERROR-CONTRACT-001` | `BP-BLUEPRINT-0364-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-offline-journeys-policy-helper.spec.ts::policy: BP-BLUEPRINT-0364-R01-AC-001: Unauthorized, revoked, disabled, unsupported-version and provider-degraded responses render` |
| BP-BLUEPRINT-0371-R01-AC-001: Validation and pre-auth errors retain entered work without revealing account existence | D2 | `BP-ERROR-CONTRACT-001` | `BP-BLUEPRINT-0371-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-offline-journeys-policy-helper.spec.ts::policy: BP-BLUEPRINT-0371-R01-AC-001: Validation and pre-auth errors retain entered work without revealing account existence` |
| BP-BLUEPRINT-0388-AC-001: Trigger an internal exception containing a provider token and private record identifier | D2 | `BP-ERROR-CONTRACT-001` | `BP-BLUEPRINT-0388-AC-001` | `JEST-CASE backend/src/common/graph-native-offline-journeys-policy-helper.spec.ts::policy: BP-BLUEPRINT-0388-AC-001: Trigger an internal exception containing a provider token and private record identifier` |
| BP-BLUEPRINT-0389-AC-001: Trigger validation, authentication, forbidden/non-disclosing lookup, conflict | D2 | `BP-ERROR-CONTRACT-001` | `BP-BLUEPRINT-0389-AC-001` | `JEST-CASE backend/src/common/graph-native-offline-journeys-policy-helper.spec.ts::policy: BP-BLUEPRINT-0389-AC-001: Trigger validation, authentication, forbidden/non-disclosing lookup, conflict` |
| BP-BLUEPRINT-0390-AC-001: Make the provider succeed while the response is lost | D2 | `BP-ERROR-CONTRACT-001` | `BP-BLUEPRINT-0390-AC-001` | `JEST-CASE backend/src/common/graph-native-offline-journeys-policy-helper.spec.ts::policy: BP-BLUEPRINT-0390-AC-001: Make the provider succeed while the response is lost` |
| BP-ERROR-CONTRACT-AC-001: Generated TypeScript/Dart compatibility and end-to-end tests exercise every registered | D3 | `BP-ERROR-CONTRACT-001` | `BP-ERROR-CONTRACT-AC-001` | `JEST-CASE backend/src/sync/sync-generated-contract.integration.spec.ts::primitive: BP-ERROR-CONTRACT-AC-001: Generated TypeScript/Dart compatibility and end-to-end tests exercise every registered` |
| BP-BLUEPRINT-0314-R02-AC-001: A 409, 401, timeout or exhausted retry budget cannot delete an unresolved intent | D3 | `BP-ERROR-CONTRACT-001` | `BP-BLUEPRINT-0314-R02-AC-001` | `JEST-CASE backend/src/sync/sync-conflict-read.service.spec.ts::primitive: BP-BLUEPRINT-0314-R02-AC-001: A 409, 401, timeout or exhausted retry budget cannot delete an unresolved intent` |
| BP-BLUEPRINT-0364-R01-AC-001: Unauthorized, revoked, disabled, unsupported-version and provider-degraded responses render | D3 | `BP-ERROR-CONTRACT-001` | `BP-BLUEPRINT-0364-R01-AC-001` | `JEST-CASE backend/src/sync/sync-offline-authz.spec.ts::primitive: BP-BLUEPRINT-0364-R01-AC-001: Unauthorized, revoked, disabled, unsupported-version and provider-degraded responses render` |
| BP-BLUEPRINT-0371-R01-AC-001: Validation and pre-auth errors retain entered work without revealing account existence | D3 | `BP-ERROR-CONTRACT-001` | `BP-BLUEPRINT-0371-R01-AC-001` | `JEST-CASE backend/src/sync/dto/sync-push.dto.spec.ts::primitive: BP-BLUEPRINT-0371-R01-AC-001: Validation and pre-auth errors retain entered work without revealing account existence` |
| BP-BLUEPRINT-0388-AC-001: Trigger an internal exception containing a provider token and private record identifier | D3 | `BP-ERROR-CONTRACT-001` | `BP-BLUEPRINT-0388-AC-001` | `JEST-CASE backend/src/sync/sync-offline.controller.spec.ts::primitive: BP-BLUEPRINT-0388-AC-001: Trigger an internal exception containing a provider token and private record identifier` |
| BP-BLUEPRINT-0389-AC-001: Trigger validation, authentication, forbidden/non-disclosing lookup, conflict | D3 | `BP-ERROR-CONTRACT-001` | `BP-BLUEPRINT-0389-AC-001` | `JEST-CASE backend/src/sync/sync.controller.spec.ts::primitive: BP-BLUEPRINT-0389-AC-001: Trigger validation, authentication, forbidden/non-disclosing lookup, conflict` |
| BP-BLUEPRINT-0390-AC-001: Make the provider succeed while the response is lost | D3 | `BP-ERROR-CONTRACT-001` | `BP-BLUEPRINT-0390-AC-001` | `JEST-CASE backend/src/sync/sync-upsert.service.spec.ts::primitive: BP-BLUEPRINT-0390-AC-001: Make the provider succeed while the response is lost` |
| BP-ERROR-CONTRACT-AC-001: Generated TypeScript/Dart compatibility and end-to-end tests exercise every registered | D4 | `BP-ERROR-CONTRACT-001` | `BP-ERROR-CONTRACT-AC-001` | `DART-CASE apps/flutter/test/core/api/error_envelope_contract_test.dart::journey: BP-ERROR-CONTRACT-AC-001: Generated TypeScript/Dart compatibility and end-to-end tests exercise every registered` |
| BP-BLUEPRINT-0314-R02-AC-001: A 409, 401, timeout or exhausted retry budget cannot delete an unresolved intent | D4 | `BP-ERROR-CONTRACT-001` | `BP-BLUEPRINT-0314-R02-AC-001` | `DART-CASE apps/flutter/test/core/offline/sync_attention_state_test.dart::journey: BP-BLUEPRINT-0314-R02-AC-001: A 409, 401, timeout or exhausted retry budget cannot delete an unresolved intent` |
| BP-BLUEPRINT-0364-R01-AC-001: Unauthorized, revoked, disabled, unsupported-version and provider-degraded responses render | D4 | `BP-ERROR-CONTRACT-001` | `BP-BLUEPRINT-0364-R01-AC-001` | `DART-CASE apps/flutter/test/core/offline/native_side_states_test.dart::journey: BP-BLUEPRINT-0364-R01-AC-001: Unauthorized, revoked, disabled, unsupported-version and provider-degraded responses render` |
| BP-BLUEPRINT-0371-R01-AC-001: Validation and pre-auth errors retain entered work without revealing account existence | D4 | `BP-ERROR-CONTRACT-001` | `BP-BLUEPRINT-0371-R01-AC-001` | `DART-CASE apps/flutter/test/core/offline/error_preserves_work_test.dart::journey: BP-BLUEPRINT-0371-R01-AC-001: Validation and pre-auth errors retain entered work without revealing account existence` |
| BP-BLUEPRINT-0388-AC-001: Trigger an internal exception containing a provider token and private record identifier | D4 | `BP-ERROR-CONTRACT-001` | `BP-BLUEPRINT-0388-AC-001` | `JEST-CASE backend/src/sync/sync-record.controller.spec.ts::journey: BP-BLUEPRINT-0388-AC-001: Trigger an internal exception containing a provider token and private record identifier` |
| BP-BLUEPRINT-0389-AC-001: Trigger validation, authentication, forbidden/non-disclosing lookup, conflict | D4 | `BP-ERROR-CONTRACT-001` | `BP-BLUEPRINT-0389-AC-001` | `JEST-CASE backend/src/sync/sync-record.controller.spec.ts::journey: BP-BLUEPRINT-0389-AC-001: Trigger validation, authentication, forbidden/non-disclosing lookup, conflict` |
| BP-BLUEPRINT-0390-AC-001: Make the provider succeed while the response is lost | D4 | `BP-ERROR-CONTRACT-001` | `BP-BLUEPRINT-0390-AC-001` | `DART-CASE apps/flutter/test/core/offline/lost_response_identity_test.dart::journey: BP-BLUEPRINT-0390-AC-001: Make the provider succeed while the response is lost` |
| BP-ERROR-CONTRACT-AC-001: Generated TypeScript/Dart compatibility and end-to-end tests exercise every registered | D5 | `BP-ERROR-CONTRACT-001` | `BP-ERROR-CONTRACT-AC-001` | `JEST-CASE backend/src/common/graph-native-offline-journeys-acceptance.spec.ts::acceptance: BP-ERROR-CONTRACT-AC-001: Generated TypeScript/Dart compatibility and end-to-end tests exercise every registered` |
| BP-BLUEPRINT-0314-R02-AC-001: A 409, 401, timeout or exhausted retry budget cannot delete an unresolved intent | D5 | `BP-ERROR-CONTRACT-001` | `BP-BLUEPRINT-0314-R02-AC-001` | `DEVICE-CASE apps/flutter/integration_test/native_offline_attention_test.dart::acceptance: BP-BLUEPRINT-0314-R02-AC-001: A 409, 401, timeout or exhausted retry budget cannot delete an unresolved intent` |
| BP-BLUEPRINT-0364-R01-AC-001: Unauthorized, revoked, disabled, unsupported-version and provider-degraded responses render | D5 | `BP-ERROR-CONTRACT-001` | `BP-BLUEPRINT-0364-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-offline-journeys-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0364-R01-AC-001: Unauthorized, revoked, disabled, unsupported-version and provider-degraded responses render` |
| BP-BLUEPRINT-0371-R01-AC-001: Validation and pre-auth errors retain entered work without revealing account existence | D5 | `BP-ERROR-CONTRACT-001` | `BP-BLUEPRINT-0371-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-offline-journeys-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0371-R01-AC-001: Validation and pre-auth errors retain entered work without revealing account existence` |
| BP-BLUEPRINT-0388-AC-001: Trigger an internal exception containing a provider token and private record identifier | D5 | `BP-ERROR-CONTRACT-001` | `BP-BLUEPRINT-0388-AC-001` | `JEST-CASE backend/src/common/graph-native-offline-journeys-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0388-AC-001: Trigger an internal exception containing a provider token and private record identifier` |
| BP-BLUEPRINT-0389-AC-001: Trigger validation, authentication, forbidden/non-disclosing lookup, conflict | D5 | `BP-ERROR-CONTRACT-001` | `BP-BLUEPRINT-0389-AC-001` | `JEST-CASE backend/src/common/graph-native-offline-journeys-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0389-AC-001: Trigger validation, authentication, forbidden/non-disclosing lookup, conflict` |
| BP-BLUEPRINT-0390-AC-001: Make the provider succeed while the response is lost | D5 | `BP-ERROR-CONTRACT-001` | `BP-BLUEPRINT-0390-AC-001` | `DEVICE-CASE apps/flutter/integration_test/native_offline_attention_test.dart::acceptance: BP-BLUEPRINT-0390-AC-001: Make the provider succeed while the response is lost` |

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file and its anchors file):

```text
Implement Feature 25 from @features/feature-25-native-offline-journeys.md on branch `feature/25-native-offline-journeys`.

Use @features/anchors/BPA-NATIVE-OFFLINE-JOURNEYS.json as the executable contract: every row is a test in the named file with the quoted case name; files not in a task's declared write paths are listed under `new_paths` and must be created.
Order: registry policy helper (D2) -> server registry/envelope and allowlisted replay primitives (D3) -> Dart and TypeScript decoders + attention/side-state screens (D4) -> acceptance incl. device lane (D5).
The registry has one source (NestJS -> OpenAPI -> generated clients); never hand-edit generated code. Never queue arbitrary HTTP; never show a charge-again prompt; never delete an intent because of a status code.
Regenerate OpenAPI/clients only through the pinned scripts; run canonical backend verification then its `check`; Flutter: FLUTTER_SUPPRESS_ANALYTICS=true.
Do not implement behavior not in this spec.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPA-NATIVE-OFFLINE-JOURNEYS.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPA-NATIVE-OFFLINE-JOURNEYS`: `backend/src/sync/native-offline-journeys.controller.ts`, `backend/src/sync/native-offline-journeys.helper.ts`, `backend/src/sync/dto/native-offline-journeys.dto.ts`
- `PRODUCT-D4-BPA-NATIVE-OFFLINE-JOURNEYS`: `apps/flutter/lib/core/api/error_envelope_contract.dart`, `apps/flutter/lib/core/offline/error_preserves_work.dart`, `apps/flutter/lib/core/offline/lost_response_identity.dart`, `apps/flutter/lib/core/offline/native_side_states.dart`, `apps/flutter/lib/core/offline/sync_attention_state.dart`

---

## Definition of Done

- [ ] every anchor in `features/anchors/BPA-NATIVE-OFFLINE-JOURNEYS.json` implemented and passing in its canonical check (D2 helper spec, D3 primitives, D4 journeys, D5 acceptance); no anchor weakened to pass
- [ ] migrations applied and reversible; OpenAPI + generated TypeScript and Dart clients regenerated through the pinned scripts and the whole diff reviewed
- [ ] isolation / authorization negative tests pass (two tenants, two sibling leaves, separately constructed authorized and forbidden actors)
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] both generated clients decode every registry class plus unknown, malformed, oversized, stale-version, proxy-HTML, timeout and lost-response fixtures (round-trip contract test)
- [ ] mutation proof: removing the "never delete on status" rule, the redaction step or the identity-retention rule makes the matching anchor fail
- [ ] no hand-written duplicate of the registry exists in `apps/portal`, `apps/flutter` or `packages/*` (checked by the semgrep ratchet)
- [ ] a negative test proves an unlisted `:table`, an unadmitted operation and a DTO-mismatched payload on every `/sync/*` write route are refused before any database access, and no Prisma model name is derived from the path
- [ ] sync limiter proven: maximum-queue catch-up succeeds within the window while a flood beyond the per-device budget is refused, with a counter shared across two instances; the device intent store is proven unreadable after sign-out

---

## Out of Scope

- Offline repair, conflict, intent, preload, pull and send semantics: [BPB-API-SYNC](feature-57-api-sync.md).
- The identifier taxonomy (`intent_id`, `request_id`, `idempotency_key`, `effect_id`): `BP-IDENTIFIER-CONTRACT-001`, feature 26 [BPA-NATIVE-SESSION-CUSTODY](feature-26-native-session-custody.md).
- Strict DTO validation and operation-only responses: [BPB-API-DTO-ERRORS](feature-53-api-dto-errors.md).
- Per-surface offline boundaries: feature 27 [BPA-OFFLINE-BOUNDARIES](feature-27-offline-boundaries.md).
- Country-profile bounding: feature 28 [BPA-OFFLINE-RECOVERY](feature-28-offline-recovery.md).
- Payment provider operations and reconciliation logic: [BPA-FINANCE-COLLECTION](feature-19-finance-collection.md) (this feature only fixes the UI/contract rule that unknown outcomes reconcile).
- Forced-update policy activation and certificate pinning: disabled until their accepted ADRs.

---

## Release Status

| Row | Standing in FIRST_SCHOOL_PORTAL_V1 | Evidence |
|---|---|---|
| `BP-ERROR-CONTRACT-001` | Control prerequisite, "referenced, never enabled"; its registry governs the enabled online list-A operations | Profile section 3 (control prerequisites); LB-11 |
| Native offline journeys, push, provider-degraded states | Not in profile (native excluded); offline rows disabled (list C) | Profile sections 3C and 4; LB-18 |

**Waiting on owner decisions:** registry shape and namespacing (OWNER-API-001, LB-11); signed profile receipts (LB-05); ADR-007 envelope. **Post-launch:** the first native profile with an admitted offline journey, with retry/age thresholds from device evidence.

### Register standing of each bound requirement

Generated from `PRODUCT_REQUIREMENT_REGISTER.csv` and `FIRST_SCHOOL_PORTAL_V1.md` (sections 3A, 3B, 3C and the control-prerequisite list); the register disposition `APPROVED_REQUIREMENT` is a preparer's label, not approval.

| Requirement | Kind | Register profile | FIRST_SCHOOL_PORTAL_V1 standing |
|---|---|---|---|
| `BP-ERROR-CONTRACT-001` | CONTROL_PREREQUISITE | PILOT_TEMPLATE_UNAPPROVED | Control prerequisite, referenced and never enabled |

**Activation blockers from the register (generated).** 1 of the 1 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? This section answers it for this feature without claiming any state the evidence does not yet support.

### 1. Specification integrity

Evidence: PRODUCT_SPEC `BP-ERROR-CONTRACT-001` and AC-001 plus the Blueprint-derived acceptance entries 0314-R02, 0364-R01, 0371-R01, 0388, 0389, 0390; BLUEPRINT.md 11.3, 13.4, 13.6 and 14.4 (`BP-CAND-0314`, `0364`, `0371`, `0388..0390`, ACCEPTED); OWNER-API-001 and LB-11; CLAUDE.md rules 6, 9 and 10; the observed baseline (`HttpExceptionFilter` shape, Flutter `offline_error.dart`). The spec is deliberately about consequences (never delete, never leak, never repeat) so it stays correct as the registry's field names change.

**Falsifiers (evidence that would prove this specification wrong):**

- A single injected failure class (proxy HTML, unknown version, oversized body, lost response) makes either generated client lose typed details, crash or delete an intent.
- A hand-written second registry or SDK branch is found (the single-source rule is not enforceable).
- Real users on low-end devices cannot understand the attention list (usability evidence from the first native cohort contradicts the copy).
- OWNER-API-001 chooses an envelope that cannot carry intent/effect/reconciliation identity.

### 2. Implementation conformance

Chain, kept whole for every one of the 7 acceptance entries: requirement (FR list) -> acceptance criterion (Gherkin scenario) -> decision (owner decisions and ADRs in Related and Blueprint Reconciliation) -> implementation boundary (graph tasks `PRODUCT-D2..D5-BPA-NATIVE-OFFLINE-JOURNEYS` and the write paths in the anchors file) -> independent evidence (the anchor named in the Test Coverage Map, with a revert/restore mutation proof) -> production signal (Observability & Operations) -> recovery control (Failure Modes & Recovery and Rollout). The two fresh-process exact-repeat zeros required for code convergence are taken against the unchanged, content-addressed anchor set `features/anchors/BPA-NATIVE-OFFLINE-JOURNEYS.json`; learning may change this contract only before the zero anchor.

Detection: `registry_unknown_code_total`, OpenAPI/projection digest mismatch, attention-backlog and indeterminate-age alerts. Containment: per-module enforcement flag (report-only), server-controlled unsupported-version gate that keeps offline recovery possible, kill switch for any native journey. Reversal: disable enforcement; codes are additive and never reused; queued intents are never dropped.

### 3. Completion path

| State | What makes it true for this feature |
|---|---|
| IMPLEMENTED | Registry, envelope, redaction, replay-identity and both client decoders/screens are merged; no hand-written duplicate registry remains. |
| VERIFIED | All 7 acceptance entries x D2-D5 anchors pass (backend battery, Dart tests, device lane) with revert/restore proofs; contract tests decode every error class in TypeScript and Dart. |
| CODE-CONVERGED | Engineering-graph `next` reports no open node for the feature. The INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H; anchor set `features/anchors/BPA-NATIVE-OFFLINE-JOURNEYS.json`; no weakened or deleted anchor. |
| RELEASE-READY | OWNER-API-001/LB-11 registry accepted; profile receipts list the enabled online operations under the registry; native remains disabled in FIRST_SCHOOL_PORTAL_V1. |
| PRODUCTION-COMPLETE | For online portal journeys: error-rate and reconciliation-latency SLOs within thresholds over the observation window with zero PII or token leaks in error bodies; native: first native profile cohort evidence recorded when that profile is approved. |

**Owned follow-ups (nothing here may be FIXED-NOT-LIVE without a named owner action):**

- Owner/release-authority lane: accept the error-envelope decision (OWNER-API-001, LB-11).
- Engineering lead: measure retry and age thresholds on a current, obtainable low-end Android device before any native profile.
- Owner: confirm that forced-update activation stays disabled until the signed app-support policy exists.
- Engineering lead: confirm at graph reconciliation that BP-CAND-0314's acceptance stays bound here while repair semantics stay in BPB-API-SYNC.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
