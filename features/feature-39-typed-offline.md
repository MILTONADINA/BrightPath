# Feature: Typed Offline Envelope, Operation Catalogue and Release Manifest Controls

**Feature ID:** 39  
**BrightPath feature:** BPA-TYPED-OFFLINE
**Branch pattern:** `feature/39-typed-offline`  
**Status:** Draft  
**Created:** 2026-10-09  
**Input:** Replace "sync any table" with a closed, typed operation catalogue: every offline promise names its exact journey and loss boundary, every executable operation has one catalogue identity that a signed, validated release manifest must admit, and a minimal trusted bootstrap keeps working when everything else is unavailable  
**Graph tasks:** PRODUCT-D1-BPA-TYPED-OFFLINE (spec) · PRODUCT-D2..D5-BPA-TYPED-OFFLINE (implementation)  
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-26](feature-26-native-session-custody.md) `PRODUCT-D3-BPA-NATIVE-SESSION-CUSTODY` (before this feature's D4/D5); [feature-57](feature-57-api-sync.md) `PRODUCT-D3-BPB-API-SYNC` (before this feature's D4/D5); [feature-73](feature-73-provider-custody.md) `PRODUCT-D3-BPB-PROVIDER-CUSTODY` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Co-delivered cluster (mutual D3 prerequisites, delivered together): 01, 02, 05, 14, 15, 18, 19, 21, 30, 31, 36, 37, 42, 52, 73. Functional context (informative, not graph edges): [Feature 35 — Surface Contracts](feature-35-surface-contracts.md) (artifact identity and client-contract projections); ADR-007 acceptance (TRUST-R1/R2) gates activation; [Feature 34 — Session Custody](feature-34-session-custody.md) for the credential-channel dimension
**Related:** PRODUCT_SPEC BP-BLUEPRINT-0017-001, BP-RELEASE-MANIFEST-001, BP-RELEASE-OPERATIONS-001, BP-RELEASE-TCB-001 (parents BP-RELEASE-ACTIVATION-001, BP-RELEASE-MANIFEST-001); ADR-007 (sections 3, 4, 7, 9; A1-A7); BLUEPRINT.md 1.5, 2.11, 14.2; OFFLINE_SYNC.md; owner decisions LB-18, J-C23, OWNER-API-001, LB-10-D10-1..D10-9, J-C02, J-C11; CLAUDE.md rule 6; release profile FIRST_SCHOOL_PORTAL_V1 sections 3, 6 and 10

---

## User Stories

### US-39.1: Every offline promise names its journey, custody and loss boundary
**As a** product owner  
**I want** each enabled offline journey to declare its preload authority, principal/tenant/school/schema partition, versions, item and byte limits, stale state and logout recovery  
**So that** no blanket "works offline" promise exists, and an envelope missing any of those parts is rejected before the journey can be enabled

**Priority:** P1  
**Independent test:** Submit an offline envelope that omits its logout recovery; the validator rejects it. A complete envelope passes and the named portion works after disconnect  
**Acceptance scenarios:** see ### US-39.1 under Acceptance Criteria

### US-39.2: A release manifest is validated, bound and recoverable
**As a** release owner  
**I want** the release manifest to be rejected when it has missing or duplicate requirements, unknown dependencies, stale evidence, wrong artifact/environment/tenant, expired or revoked authority, bad signatures, replay, partial activation or an unretainable audit receipt  
**So that** a profile can only activate whole, with deterministic recovery from a lost response

**Priority:** P1  
**Independent test:** Run the manifest validator over a fixture set with one defect each; every defect is refused with a distinct typed reason  
**Acceptance scenarios:** see ### US-39.2 under Acceptance Criteria

### US-39.3: Only individually declared operations can be executed
**As a** security reviewer  
**I want** one closed catalogue where every public, authentication, business HTTP, sync, file, export, event, job, provider and recovery operation has an immutable `catalogue_operation_id` with its full authorization contract  
**So that** a route, a controller prefix, a feature flag, a parent label or a neighbouring route can never stand in for an operation's own permission, and a revoked entitlement stops delayed work before its effect

**Priority:** P1  
**Independent test:** Delete one catalogue mapping and call that route directly; the build fails and the direct call is denied  
**Acceptance scenarios:** see ### US-39.3 under Acceptance Criteria

### US-39.4: A minimal trusted bootstrap that survives its dependencies failing
**As a** platform operator  
**I want** the trusted computing base (validator, key-registry reader, monotonic state store, atomic activator, operation gate, artifact-identity probe, clock source, audit/disable path) to be established from an approved root without trusting an unadmitted manifest  
**So that** when any of those dependencies is missing, corrupt, skewed or unreachable, no product operation becomes available by default while the approved disable and reconciliation path stays usable

**Priority:** P1  
**Independent test:** Corrupt each TCB dependency in turn in a fresh environment; no product operation is reachable, the disable path works  
**Acceptance scenarios:** see ### US-39.4 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-BLUEPRINT-0017-001): An enabled offline journey MUST declare an envelope containing: preload authority, principal/tenant/school/schema-profile partition, dataset and operation versions, item and byte limits, stale-state behavior, local custody/encryption, and logout/revocation recovery; an envelope missing any part MUST be rejected at admission.
- **FR-002** (BP-BLUEPRINT-0017-001): The named offline portion MUST be demonstrated after disconnect, and nothing outside it MUST be promised; interface connectivity is a hint, a bounded authenticated request proves reachability, local intent is labelled local/pending and never server-committed, and device loss before sync is an explicit RPO limitation.
- **FR-003** (BP-BLUEPRINT-0017-001): Offline mutation MUST be expressed only as generated allowlisted typed operation records (stable `intent_id`, `catalogue_operation_id`, bound idempotency key, authored/base/dependency versions, minimum validated payload, lifecycle and recovery); generic table names, arbitrary payloads and arbitrary HTTP replays MUST NOT be accepted.
- **FR-004** (BP-RELEASE-MANIFEST-001): Before profile activation is implemented, an accepted technical ADR and machine schemas MUST define the release-manifest trust boundary; development and tests use isolated test identities only, and production admission additionally requires every applicable owner decision, actual identity, key custody, deployment selector and activation receipt.
- **FR-005** (BP-RELEASE-MANIFEST-001): Manifest validation MUST reject missing or duplicate requirements, unknown dependencies, stale evidence or configuration, wrong artifact/environment/tenant, expired or revoked authority, bad or unknown signatures, downgrade or replay, partial activation, and an activation whose audit receipt cannot be retained; a lost response MUST reconcile to exactly the committed prior or new state without reapplying a transition.
- **FR-006** (BP-RELEASE-MANIFEST-001): A profile missing jurisdiction, institution, locale, device, identity, provider or journey/data-owner bindings MUST NOT activate, and a manifest MUST NOT choose its own trusted root or bootstrap exceptions.
- **FR-007** (BP-RELEASE-OPERATIONS-001): A closed, versioned operation catalogue MUST give every executable public, authentication/BFF, business HTTP, generic sync, file byte/control, export/download, event/push, scheduled/queue job, provider callback/outbound, reconciliation/recovery and release-control operation one immutable `catalogue_operation_id`, mapped to its artifact member, client versions, atomic requirement and acceptance criteria, scope rules, dependencies, data class, intent/idempotency/effect class, gates, audit policy, signals and recovery path.
- **FR-008** (BP-RELEASE-OPERATIONS-001): Build and startup MUST fail closed on a missing, duplicate, unrecognized, cyclic, family-only or wrong-artifact mapping, except that startup accepts the unrouted excluded-family entry that feature 13 FR-003 allows; a route, wildcard family, controller prefix, role, parent label or feature flag MUST NOT stand in for the catalogue, and an unlisted direct invocation MUST NOT inherit permission from a neighbouring route.
- **FR-009** (BP-RELEASE-OPERATIONS-001): Each entry MUST declare purpose, resource scope, duty separation, projection and effect-time revalidation; a revoked entitlement, relationship, profile or provider gate after queueing MUST deny the delayed operation before its effect, while only an explicit least-privilege reconciliation path may resolve an already-initiated effect (for example a payment already begun).
- **FR-010** (BP-RELEASE-OPERATIONS-001): The legacy generic table-sync routes (`POST /sync/:table`, `POST /sync/record/:table`, `PATCH`/`DELETE /sync/record/:table/:id`, `POST /sync/offline-pack`) MUST be replaced by typed catalogue operations and MUST be denied in any profile that does not enable them; the portal generic offline queue is retired (LB-18).
- **FR-011** (BP-RELEASE-TCB-001): The minimal bootstrap/meta-control trusted computing base (schema validator, signature/key-registry reader, monotonic admission-state store, atomic activator, operation gate, exact-artifact identity probe, clock/effective-window source, durable audit and disable path) MUST be content-addressed and independently admitted by a boot policy that does not depend circularly on the manifest it is deciding.
- **FR-012** (BP-RELEASE-TCB-001): Bootstrap, health, version-policy, lead, authentication, callback, reconciliation and emergency-disable routes MUST NOT be implicitly public or exempt; each has an explicit catalogue class and least-privilege boot/admission rule.
- **FR-013** (BP-RELEASE-TCB-001): If the key registry, clock, state store or audit receipt is unavailable or inconsistent, new activation MUST fail closed while already-initiated reconciliation and the approved containment path remain possible; an unknown key, insufficient quorum or older monotonic generation MUST deny activation.
- **FR-014** (all four rows; `BP-GLOBAL-AC-013`): Register applicability differs per row and MUST be honoured: `BP-BLUEPRINT-0017-001` has `BP_GLOBAL_AC_001` to `012` `PENDING`; `BP-RELEASE-MANIFEST-001`, `BP-RELEASE-OPERATIONS-001` and `BP-RELEASE-TCB-001` have `BP_GLOBAL_AC_001` to `006`, `008` and `009` `PENDING` and `007`, `010`, `011`, `012`, `013` `APPLIES`. The `APPLIES` cells are binding now: AC-007 (minimised, redacted manifest and receipt data), AC-010 (mixed-version coexistence, rollback and feature-disable paths rehearsed against the real topology), AC-011 (signals with owner, threshold and runbook) and AC-012 (mutation proof; content-addressed production build). Each `PENDING` cell blocks activation of its row until the LB-06 review records `APPLIES` or `N/A:<decision-receipt-ref>`.
- **FR-015** (BP-RELEASE-MANIFEST-001, BP-RELEASE-TCB-001): Release-control operations (manifest admission, activation, emergency disable, rollback) MUST be operator-only catalogue operations bound to the BFF session credential channel (ADR-007-A7), rate-limited on the shared `short` throttler tier, idempotent by `intent_id` with a `ZERO_OR_ONE` effect class, and audited atomically; the emergency disable MUST stay available when the throttler store, key registry or manifest store is unavailable (pre-admitted local policy).

Amendment 4 continuation for FR-004/FR-011/FR-012 (signature pending):
`backend/src/release-authority/boot-policy-v2.helper.ts` and its behavioural
spec validate the separate v2 shape, exact route/operation/purpose table and
bootstrap-baseline/contract digest pins under Amendment 4 points 6–8. They
do not install v2, exempt a route or enable the bootstrap baseline. The
production loader remains v1-only; runtime integration and the complete HTTP
journey remain open. Source-bound continuation evidence is in
`docs/evidence/release-control-runtime-20261208.md` (Finish-D). This note is
not graph completion or activation evidence.

P2 catalogue continuation (INV-AUTHZ-131): the existing catalogue gate checks
both directions against source-enumerated mounted control routes and validates
their literal purpose/extra-authority pairs. The five retained feature-39
bindings are explicitly deny-only. Provisioning invokes its lifecycle purpose
and re-reads its first-school/provisioning-grant condition before the handler.
Neither catalogue membership nor that additional refusal installs v2, enables
a profile, or proves the complete operation-bound first-school ceremony.
Point 7 continuation: provisioning revalidates the operation/intent/input-bound
lifecycle elevation in its aggregate transaction, atomically consumes/revokes
it, and serializes the first-school test. The general lifecycle verifier does
not honour a bound first-school proof. Unit HTTP and in-process storage proof
do not establish the owner-installed v2 journey or production activation.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0017-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-RELEASE-MANIFEST-001`, `BP-RELEASE-OPERATIONS-001`, `BP-RELEASE-TCB-001` | CONTROL_PREREQUISITE / PILOT_TEMPLATE_UNAPPROVED | 007, 010..013 | 001..006, 008..009 |

---

## Assumptions

- Three of the four bound requirements are ADR-007 release controls (parents BP-RELEASE-MANIFEST-001 / ACTIVATION); the catalogue binds them to this feature because the "typed" operation catalogue is what replaces generic offline sync. The binding is honoured as given; no requirement is moved.
- ADR-007 is Proposed and its amendments A1-A7 take effect at TRUST-R2; no manifest, key registry or enforcer exists. This feature specifies and proves the controls with isolated test identities only.
- FIRST_SCHOOL_PORTAL_V1 is online-only (LB-18) with no offline portion in any enabled journey; the offline controls here are the gate that keeps that true and the template for later native offline journeys.
- Anchor files for catalogue, manifest and TCB checks are scripts/Dart tests declared as new paths on the D3 task; D4 asserts enforcement at the existing sync/offline boundary because the write set of D4/D5 is backend only.
- Generic last-write-wins table upsert (`SyncUpsertService`) is legacy behavior being retired; conflict handling for typed operations is explicit (`conflict`/`indeterminate`), never silent LWW.

## Edge Cases

- Device returns online after the compatibility window: queued typed operations stay locked and are exported or purged per policy, not replayed.
- Same `intent_id` resubmitted with different effect-defining content: conflict, never a successful recovery (ADR-006 item 6 rule applied here).
- A route exists in the code but not in the catalogue: build fails; if somehow deployed, startup fails; if still reached, denied.
- Two catalogue aliases of one semantic operation: allowed only when authentication, scope, canonical input and effect semantics are identical; they share one `catalogue_operation_id`.
- Clock skew beyond the manifest effective window: activation fails closed; reconciliation of already-initiated effects continues.
- Key registry unreachable during an emergency disable: the disable path uses the pre-admitted local policy, not the registry.
- Retry of an accepted intent must not expand its declared effect graph (bounded per-item/effect set).
- A tombstone arrives for a record queued for replay: the replay conflicts; deleted or revoked data does not silently return.

## Success Criteria

- **SC-001**: Every AC row of the four requirements has a passing anchor in all four implementation tasks (D2-D5).
- **SC-002**: The catalogue is total over the bindings compiled into the release artifact: zero missing, duplicate, orphan, cyclic or unrecognized mappings (ADR-007-A2), other than the excluded-family case of feature 13 FR-003, proved by deleting one mapping per class and observing build failure.
- **SC-003**: Every legacy generic sync route either maps to a typed catalogue operation or is denied in the first profile; zero accepted generic-table writes.
- **SC-004**: Under TCB fault injection (each of 8 components removed, corrupted, denied, skewed, response-lost) zero product operations become reachable and the disable path succeeds every time.
- **SC-005**: A revoked entitlement stops 100 percent of delayed/queued operations before effect in the replay suite, and an initiated payment remains reconcilable.

---

## Data Ownership & Isolation

Catalogue and manifest records are control-plane data (closed catalogue class, no `tenant_id`, server-derived scope, independently reviewed authorization). Operation execution is tenant and leaf-school scoped.

| Rule | Requirement |
|------|-------------|
| **Operation identity** | Each operation has one immutable `catalogue_operation_id`; `intent_id`, `request_id`, `idempotency_key` and `effect_id` are distinct identifiers and none can substitute for it (ADR-007 section 1; PRODUCT_SPEC section 3). |
| **Selection** | The profile and cohort are derived deterministically from the authenticated principal, tenant/school and credential channel; a caller never supplies a selector. Ambiguity denies. |
| **Read scope** | Offline pull datasets are partitioned by principal, tenant, leaf school, dataset and schema/profile version; the server filters by the caller's scope and the partition. |
| **Write scope** | Every typed operation revalidates authority at effect time (not only at queue time) with explicit tenant plus school/resource predicates. |
| **Cross-tenant** | Foreign tenant/school ids return 404 and never reveal existence; the existing sync authorization (`sync-upsert-authz`, `sync-delete-authz`, `sync-tenant-scope.helper`) remains the floor. |
| **Implementation** | Verdict logic lives in the new file `backend/src/common/graph-typed-offline-policy-helper.ts` (created by D2 with its spec; non-activating); the sync/offline controllers call it. The D3 contract tests are new files declared in the anchor `new_paths`: `backend/src/common/release-operation-catalogue.spec.ts`, `backend/src/common/release-manifest-validation.spec.ts`, `backend/src/common/release-tcb.spec.ts`, `apps/flutter/test/offline/offline_envelope_contract_test.dart` and `apps/flutter/test/offline/revoked_entitlement_replay_test.dart` (the `apps/flutter/test/offline/` directory does not exist yet). |

---

## Key Entities

- **Offline envelope**: declared offline portion of one journey (authority, partition, versions, limits, stale state, custody, recovery).
- **Typed operation record**: generated, allowlisted outbound intent (`intent_id`, `catalogue_operation_id`, idempotency key, base/dependency versions, payload, lifecycle).
- **Catalogue operation**: immutable node with artifact member, authorization contract, effect class and recovery path.
- **Release manifest / profile manifest**: signed membership and enablement state with monotonic generation.
- **Trusted computing base**: the eight bootstrap components.
- **Reconciliation path**: explicit least-privilege operation allowed for already-initiated effects.

---

## API Requirements

Existing generic routes are inventoried and then mapped or denied; typed replacements are introduced per journey with the journey's own feature. This feature adds the closed-catalogue mechanics and the denial behavior.

| Method | Endpoint | Status in this feature |
|--------|----------|------------------------|
| `POST` | `/sync/:table` (legacy PWA) | Retired; denied unless a typed operation maps it; portal queue is retired (LB-18) |
| `POST/PATCH/DELETE` | `/sync/record/:table[/:id]` | Same: map to typed operations or deny |
| `POST` | `/sync/offline-pack` | Pull dataset operation; partition and freshness required |
| `GET` | `/offline/preload` | Preload operation; declares authority, partition, versions, limits |
| `GET` | `/sync/conflicts/:table/:id` | Reconciliation read; remains available under TCB fault |
| `GET/POST` | `/lms/offline/packs`, `/lms/pwa/install` | Inventory; mapped or denied |

Conventions: validated DTOs; lists <= 100; typed error envelope with registered codes (for example `RELEASE_AUTHORITY_UNAVAILABLE` 503, `SYNC_CONFLICT` 409, `RELEASE.OPERATION.DISABLED`); mutation effect class declared `NONE`, `ZERO_OR_ONE` or a finite bounded graph (OWNER-API-001); rate limits on public and authentication classes; authorization predicate = operation entry + principal capability + tenant/school/resource relationship + effect-time revalidation.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

No new screen. Behavior of existing screens:

- **Portal (MUI v7)**: offline state is an explicit full-width message ("You are offline. Nothing was saved. Unsaved input on this device will be lost"), no queued writes, no service worker other than the self-unregistering retirement worker (LB-18, J-C23).
- **Native (Flutter Material 3), when enabled**: per-journey offline banner stating what is queued ("2 attendance marks waiting to upload"), a pending/conflict/indeterminate list with a recovery action for each, and a locked state after revocation or window expiry.
- States: loading, empty, error (typed next step), offline (named portion only), denied (neutral, no existence hint).
- **Accessibility**: status changes are announced to screen readers; no colour-only state; targets 48 dp; text scale to 200 percent.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Control-plane via `supabase/migrations/` (RLS on, append-only, no tenant_id):
- `release_operation_catalogue` (catalogue_operation_id PK, artifact_member, requirement_id, acceptance_ids, scope_kind, data_class, effect_class, authn_class, dependencies, gates, audit_policy, recovery_path, digest).
- `release_profile_manifests` (id, generation, state, artifact_manifest_id, signer_set, effective_from, effective_to, supersedes) and `release_admission_receipts`.
- `release_tcb_components` (name, digest, admitted_at).

Tenant data: no new tenant table; offline datasets are filtered projections. Outbox/idempotency records follow the existing intent tables with `(tenant_id, intent_id)` unique and `effect_id` server-issued.

Client (Flutter): Drift/SQLite tables partitioned by principal, tenant, school, dataset and schema/profile version; `operation_outbox` rows with `intent_id`, `catalogue_operation_id`, state (`pending`, `sending`, `conflict`, `indeterminate`, `done`, `locked`). Never SharedPreferences for structured data.

---

## Security, Privacy & Offline

**Threats**: arbitrary-table write through generic sync; role/UI-flag authority; neighbouring-route permission inheritance; forged or replayed provider callbacks; manifest rollback/replay; self-chosen trust root; stale queued intent after revocation; key-registry or clock outage forcing an unsafe default; credentials in queued bodies.

**PII classes**: queued payloads carry the minimum validated data for their operation; no credentials, ever; local database encrypted per the approved custody policy.

**Audit events**: catalogue admission/refusal, manifest transitions with receipts, denied operation (id and reason, no payload), reconciliation actions, TCB faults.

**Offline-capable portion**: none in FIRST_SCHOOL_PORTAL_V1 (online-only). For later native journeys only allowlisted typed operations may be queued; preload authority, partition, limits, logout/revocation purge-or-export and device-loss RPO are declared per envelope. A provider ceremony, authoritative publication/settlement and uncached first load require connectivity.

---

## Non-Functional Requirements

| Area | Requirement |
|------|-------------|
| Latency | Operation gate lookup O(1) from an in-memory signed catalogue; p95 under 2 ms added per request; fence recheck before first response byte (ADR-007 section 7). |
| Scale | Roughly 1,800 operation nodes in the source inventory; the first release compiles only its release set and dependency closure (ADR-007-A2). |
| Device | Outbox replay measured on the named 2-3 GB Android phone over a 3G profile; foreground/manual recovery path always available. |
| Data budget | Per-journey item/byte limits are part of the envelope; sync pull uses incremental cursors with an overlap margin and tombstones. |
| Availability / RPO / RTO | Failing closed is the availability stance; RPO for unsynced device data is device-loss bounded and stated; platform RPO 24 h / RTO 4 h. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent. |
| Localisation | Typed error messages are keys with localisable text; English at launch. |
| Accessibility | Offline and conflict states announced and keyboard reachable. |
| Retention | Receipts and manifests are retained as release evidence; queued intents are purged or exported on logout per policy. |

---

## Observability & Operations

- **Metrics** (no tenant labels): `operation_gate_denied_total{class,reason}`, `catalogue_unmapped_binding_total`, `manifest_admission_total{result}`, `tcb_fault_total{component}`, `outbox_pending_age_seconds`, `outbox_conflict_total`, `revocation_denied_before_effect_total`.
- **Logs/traces**: redacted; operation id and reason, never payload.
- **Alerts / SLO** (owner and on-call per OWNER-OPS-001): block the build and page on any `catalogue_unmapped_binding_total` > 0 in a production-candidate build; page on any `tcb_fault_total` increment; page on any generic-sync write reaching the service (must be zero); when native offline journeys exist, warn when any `indeterminate` outbox item is older than 24 hours or `outbox_pending_age_seconds` p95 exceeds the journey envelope's declared freshness bound, and page when indeterminate items grow for 3 consecutive hours; `revocation_denied_before_effect_total` is reviewed weekly and any effect after revocation is an incident.
- **Audit**: transactional with the transition (BP-AUDIT-ATOMICITY-001).
- **Runbooks**: "emergency disable", "manifest rollback", "key registry unreachable", "indeterminate outbox", "queued intent after revocation".
- **Support tooling**: operator catalogue viewer and receipt verifier; no payload viewer.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Reconciliation / recovery |
|---------|-----------|------------------------|---------------------------|
| Network loss | request timeout / bounded probe | Explicit offline state; typed ops queued only on native | Replay by `intent_id` after revalidation |
| Lost response on a mutation | retry with same key | Success on retry | Idempotent replay returns the recorded outcome (`ZERO_OR_ONE`) |
| Duplicate or concurrent replay | unique `(tenant, intent_id)` | One outcome | Winner returned |
| Revoked access after queueing | effect-time recheck | "No longer allowed" with a recovery path | Operation denied before effect; initiated effects reconcile through the least-privilege path |
| Provider outage after initiation | provider status | "Outcome unknown, reconciling" | Reconcile by original `effect_id`; never a charge-again prompt |
| Partial activation | admission receipt check | Previous profile keeps serving | Reconcile to committed state; no reapplication |
| TCB dependency unavailable | readiness | Product operations unavailable | Disable and reconciliation paths stay; activation fails closed |
| Compatibility window expired | version check | Update required; queue locked | Export/purge per policy; update then resync |

---

## Rollout, Migration & Feature Flags

- **Gating**: the catalogue is first generated and compared report-only; unmapped bindings are listed; then blocking in the release artifact only. Generic sync routes are denied by default in the first profile.
- **Migration order (expand/contract)**: create control-plane tables; generate the catalogue from controllers; add typed operations journey by journey; switch clients; remove generic routes after the compatibility window.
- **Data import**: none; existing queued portal entries are purged by the retirement routine (LB-18).
- **Flag/kill switch**: per-operation catalogue state plus global emergency disable that does not depend on the key registry.
- **Rollback**: re-admit the previous compatible manifest; never route an incompatible client; forward recovery rehearsed beyond the point of no return.
- **Dependencies on owner**: TRUST-R1/R2 receipts and LB-10 decisions before any production admission.

---

## Dependencies, Risks & Open Questions

**Upstream**: ADR-007 acceptance; [Feature 35](feature-35-surface-contracts.md); LB-09 (release-authority lane), LB-11 (identifiers and errors), LB-12 (profile-driven discovery). **Downstream**: every native offline journey feature and every provider-effect feature.

| Risk | Mitigation |
|------|-----------|
| Catalogue effort (about 1,800 nodes) delays launch | ADR-007-A2: build totality only over the compiled release set |
| Generic sync used by an unreleased client | Deny by default; client compatibility window |
| TCB circularity | Independent boot policy; fault-injection tests |
| Single-signer quorum weakens the trust model | Time-boxed A5 rule with sunset 2027-06-30 and admission dwell (J-U03) |

**Open questions**
1. TRUST-R1/R2 owner receipts and signer identities (LB-10-D10-1). Owner: owner; due 2026-11-15 checkpoint.
2. Whether PRE_PRINCIPAL ceremonies are accepted as a baseline class (J-C11). Owner: LB-06 reviewer.
3. Native offline envelope values (limits, purge vs export). Owner: UX/legal; deferred until a native profile is scheduled.

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **OWNER-UX-001-BUDGETS** (DECIDED-PENDING-EVIDENCE). Numeric UX budgets: offline storage/queue/purge budgets (27), native retry/queue/age thresholds (25), native offline envelope values (39), TVET offline bounds (92 Q4), quiz size bounds (O-71-1), numeric performance budgets (40). **Decided value:** No numeric budget is approved now. Provisional targets to measure against: release 1 retains nothing offline, so no storage budget is needed (27); native, when a profile is drafted, at most 500 queued intents per principal per device with the 501st refused visibly, at most 8 automatic attempts with exponential backoff from 5 s capped at 15 min plus full jitter, 72 h to attention, 30 min indeterminate-provider alert (25); TVET at most one plan period of unsynced entries with a hard truthful refusal (92); quiz bounds as stated in feature 71 API Requirements (O-71-1). Values are frozen only from measurement on the named low-end Android phone over the constrained profile (no better than Slow 4G). Evidence that changes it: LB-24 measurements on the purchased device.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-39-2** (DECIDED). Are PRE_PRINCIPAL ceremonies accepted as a baseline class? **Decided value:** Yes: a PRE_PRINCIPAL class inside PUBLICATION scope for recovery request/complete, setup complete, invitation preview/accept, sign-in, refresh, revoke and version check, with no caller-supplied tenant/school/grant identifier selecting anything; the LB-06 reviewer classifies each operation, and ADR-007-A6 is the fallback only if rejected.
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
- Unit: envelope validator, catalogue builder (missing, duplicate, orphan, cyclic, alias), manifest validator (each defect), operation gate, effect-time revalidation, TCB fault matrix.
- Integration (real PostgreSQL): monotonic generation compare-and-swap, concurrent activation, durable fence across two instances, idempotent `(tenant_id, intent_id)` replay.
- Contract: catalogue digest in the artifact manifest; generated SDK lists only enabled operations; OpenAPI discovery excludes unreleased candidates.
- End-to-end (Playwright): portal registers no service worker on a fresh profile, an old registration is removed within one visit, no business data in IndexedDB/localStorage (LB-18).
- Device (Flutter `integration_test`): disconnect during a named portion, reconnect with revoked entitlement, logout purge, window-expired lock.
- Security: neighbouring-route inheritance, forged callbacks, replay/downgrade of manifests, cookie-plus-Bearer, queued-then-revoked.
- Mutation targets: catalogue totality check, signature check, monotonic compare, effect-time recheck, TCB self-authorization.

---

## DevSecOps & Supply Chain

**Baseline for every feature:** backend Prisma runs as `service_role` and bypasses RLS, so every tenant/school/resource-scoped query carries explicit predicates (RLS is the independent second layer). Semgrep rules live in `.claude/semgrep/brightpath-invariants.yml`; new invariant checks are added there, not as one-off scripts. No secret appears in code, fixtures, logs or receipts; keys rotate through the secret store. A new dependency needs a licence check (`scripts/check-production-licenses.mjs`), a frozen lockfile, an SBOM entry (once feature 80, BPB-SECURITY-KEYS-SUPPLY-CHAIN, delivers the SBOM generator; none exists in `scripts/` or `.github/workflows/` today, only `scripts/check-production-licenses.mjs`) and a CVE policy decision. No Edge Function is deployed in the first profile (J-C16). Service roles are least privilege.

**STRIDE:** Spoofing - signed manifests and provider authentication; Tampering - digests, monotonic generation, content-addressed TCB; Repudiation - transition receipts; Information disclosure - payload-free logs, partitioned local stores; Denial of service - fail closed with preserved disable path, bounded queues; Elevation - no self-chosen root, no wildcard authority.
**ASVS/API Top 10:** ASVS V1/V4 (architecture, access control), V13 (API); API1 (BOLA), API5 (function-level authz), API9 (improper inventory - the catalogue is the inventory), API10 (unsafe consumption of providers).
**SAST/semgrep:** rules for routes lacking catalogue metadata, `@Public` used as release authority, and arbitrary table names in sync code.
**Secrets/keys:** signing keys held per OPS-KEYS-001 custody; the TCB reads public material only. **Dependencies:** a signature library only if the platform crypto is insufficient (licence and CVE review first).

---

## Code Quality & Consistency

**Baseline for every feature:** controller -> service -> helper layering; class-validator DTOs on every endpoint; typed error envelope with registered error codes; god-file caps (backend `*.service.ts` <= 200 lines, `*.controller.ts` <= 150, portal src <= 300, Flutter lib <= 200; specs exempt) met by extracting `-helper.ts`/`-guard.ts` files; generated files (`apps/portal/src/integrations/supabase/types.ts`, `client.ts`, `supabase/config.toml`, OpenAPI clients) are never hand-edited; all schema changes through `supabase/migrations/YYYYMMDDHHMMSS_description.sql` with RLS enabled.

**Reuse (name them):** `ReleaseAdmissionGuard` and `release-authority-probe.decorator` (containment, extended not replaced), `sync-upsert-authz.ts`, `sync-delete-authz.service.ts`, `sync-offline-authz.ts`, `sync-tenant-scope.helper.ts`, `sync-conflict-read.service.ts`, `offline-preload-scope.helper.ts`, `common/guards/*`, `scripts/check-release-authority-readiness.mjs`. New logic is split into `*-helper.ts` files to respect the 200/150-line caps. Error codes added to the registry, not ad hoc strings. Consistent with Feature 35 (artifact identity) and Feature 34 (credential channel).

---

## UX Content, Design System & Accessibility

- **Copy:** portal (FIRST_SCHOOL_PORTAL_V1, online-only): "You are offline. Nothing was saved. Unsaved input on this device will be lost." Native only, when a profile admits that journey's envelope: "You are offline. This change is saved on this device and will upload when you are online." (the portal MUST NEVER show this native wording) / "This action is no longer allowed for your account. Your draft is kept; contact your administrator." / "We could not confirm the result. We are checking it; do not enter it again."
- **Components:** MUI v7 `Alert` with icon and text; Material 3 banners and list tiles on native; status never conveyed by colour alone.
- **Navigation:** only enabled operations appear; a deep link to a disabled operation lands on a neutral "not available" page.
- **Localisation/RTL:** error keys localisable; layouts mirror; English at launch.
- **Low-bandwidth:** incremental pulls, small payloads, no auto-download of large packs on mobile data without consent.
- **WCAG 2.2 AA:** live-region announcements for state changes, keyboard focus return after conflict dialogs, 4.5:1 contrast, 48 x 48 CSS px / 48 dp targets (24 px only as a recorded exception); tested with axe, keyboard-only runs and TalkBack.

---

## Compliance & Data Governance

- **Data classes:** queued payloads (per operation), device-local datasets (staff/learner data per profile), release evidence (non-personal).
- **Minimisation:** preload only the declared dataset slice for the principal's scope; no learner data in the first profile's offline path (there is none).
- **Lawful basis/consent:** per LB-08 matrix for later journeys; offline custody on shared devices requires the approved lock/purge/export policy.
- **Retention/deletion:** queued intents purged or exported on logout/revocation; tombstones propagate deletions so revoked data does not return.
- **Subject access/export:** unsynced local data is exportable only under the approved policy; none in the first profile.
- **Cross-border:** device-local data stays on the device; server hosting per LB-28.
- **Audit trail:** as in Security.

---

## Documentation & Support

**Baseline for every feature:** Swagger decorators on every endpoint and `backend/openapi.json` regenerated with `npm run swagger:export` (CI gate `openapi-freshness`); the living reference documents named under "Reference updates" are changed in the same pull request; the owner-facing runbook entries listed in Observability & Operations exist before the feature is marked done.

Swagger for the operation, preload and conflict routes; update `docs/architecture/OFFLINE_SYNC.md` to mark its PWA offline write table superseded for FIRST_SCHOOL_PORTAL_V1; `docs/architecture/specs/API_DESIGN_SPEC.md` sync protocol section; operator runbooks ("emergency disable", "manifest rollback"); release note "offline is not enabled in this release"; user help text for offline states when a native journey is enabled.

---

## Blueprint Reconciliation

Hosted build delivery: `INV-VERIFY-118` binds unsigned build evidence,
owner-signed public release-root files and the runtime allow-list through
`docs/deployment/HOSTED_BOOTSTRAP.md`;
`scripts/hosted-release-shipping.test.mjs` exercises the compiled production
loader and registered HTTP refusal. Unmapped cron/control-plane/provisioning
paths stay findings; delivery does not enable them.

BLUEPRINT.md spans: section 1.5 (offline surface contract, lines 238-254), section 2.11 (offline datasets and operation queue, lines 575-588), section 14.2 and the BP-RELEASE-* parents, with candidates BP-CAND-0017, 0020, 0129, 0137, 0141, 0247, 0321, 0334, 0336, 0356, 0360, 0384, 0385, 0386 (all `ACCEPTED`). Operation- and manifest-related ADR text: ADR-007 sections 1-10.

| # | BLUEPRINT.md says | PRODUCT_SPEC / decision / profile / code says | Resolution |
|---|-------------------|----------------------------------------------|------------|
| 1 | Only the named, profile-approved portion of a Flutter daily journey may be offline-first (1.5); generic table names cannot be synchronized (2.11) | `OFFLINE_SYNC.md` (Active, 2026-03-20) lists portal/PWA "Mark attendance / Enter grades: Queue + Sync"; `sync.controller.ts` implements a generic LWW `POST /sync/:table` used by the portal queue | **Resolved**: LB-18 (online-only portal; queue and service worker retired) and the profile section 6 govern the first release; OFFLINE_SYNC.md is updated as a reference change |
| 2 | Offline timetable examples are design proposals (BP-CAND-0321) | Same doc lists "View timetable: cached, Native + PWA" | **Resolved**: not a supported operation until profile admission; documentation does not enable |
| 3 | Operation catalogue is closed and total | ADR-007-A2: build totality only over the compiled release set; full metadata only for enabled operations | **Resolved**: totality is scoped; unclassified bindings in other artifacts are UNCLASSIFIED in the source inventory gate |
| 4 | Profile manifests bind signed bytes and membership | No signer identities or quorum; A5 time-boxed 1-of-1 with J-C03 sunset 2027-06-30 and J-U03 admission dwell | **OPEN**: LB-10-D10-1; TRUST-R1/R2 receipts |
| 5 | Pre-authentication ceremonies need release classes | J-C11: PRE_PRINCIPAL class inside the publication baseline; A6 fallback | **OPEN**: LB-06 reviewer decision |
| 6 | Credential channel per operation | ADR-007-A7: BFF_SESSION only for launch | **Resolved**: Bearer-class operations disabled in the first profile |
| 7 | Public callbacks keep provider authorization (0141) | Launch profile has no payment provider (manual cash/bank only) | **Resolved**: class stays denied; denial proof satisfies the AC (A1 N/A with proof) |
| 8 | Edge entry points are operations | J-C16: none deployed | **Resolved**: N/A receipt with empty inventory plus negative probe |

---

## Acceptance Criteria (Gherkin)

### US-39.1 — Every offline promise names its journey, custody and loss boundary

#### Scenario: BP-BLUEPRINT-0017-AC-001 — incomplete offline envelope is rejected; named portion works after disconnect
*Requirement BP-BLUEPRINT-0017-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0017-AC-001.*  
*   **Given** an offline journey envelope that omits one of: preload authority, partition, versions, item/byte limits or logout recovery
*   **When** admission validates the envelope
*   **And** a complete envelope is enabled and the device disconnects
*   **Then** each incomplete envelope is rejected with the missing part named
*   **And** only the named offline portion works after disconnect and everything else shows the explicit offline state

---

### US-39.2 — A release manifest is validated, bound and recoverable

#### Scenario: BP-RELEASE-AC-003 — manifest validation rejects every listed defect and reconciles a lost response
*Requirement BP-RELEASE-MANIFEST-001; PRODUCT_SPEC criterion BP-RELEASE-AC-003.*  
*   **Given** a fixture manifest set with one defect each: missing or duplicate requirement, unknown dependency, stale evidence, wrong artifact, environment or tenant, expired or revoked authority, bad or unknown signature, downgrade or replay, partial activation, unretainable audit receipt
*   **When** each manifest is validated
*   **And** an activation response is lost and the activation is retried
*   **Then** every defective manifest is refused with its own typed reason
*   **And** the retry reconciles to exactly the committed prior or new state and no transition is applied twice

#### Scenario: BP-BLUEPRINT-0020-R02-AC-001 — deleted catalogue mapping rejects admission; manifest cannot choose its root
*Requirement BP-RELEASE-MANIFEST-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0020-R02-AC-001.*  
*   **Given** a manifest that references a public, job, file or recovery operation
*   **When** one catalogue mapping is deleted or the manifest names its own trusted root or bootstrap exception
*   **Then** admission is rejected in both cases

#### Scenario: BP-BLUEPRINT-0334-R01-AC-001 — profile missing owner bindings cannot activate
*Requirement BP-RELEASE-MANIFEST-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0334-R01-AC-001.*  
*   **Given** a profile missing jurisdiction, institution, locale, device, identity, provider or journey/data-owner bindings
*   **When** activation is attempted
*   **Then** activation is refused and signed bytes plus exact operation and artifact membership remain required

---

### US-39.3 — Only individually declared operations can be executed

#### Scenario: BP-RELEASE-AC-005 — every operation class is catalogued; neighbouring routes grant nothing
*Requirement BP-RELEASE-OPERATIONS-001; PRODUCT_SPEC criterion BP-RELEASE-AC-005.*  
*   **Given** operations of every class: pre-auth/public, callback, job, export, reconciliation and release control
*   **When** the catalogue tests run with missing, duplicate, cyclic, family-only, wrong-artifact, wrong-profile and dependency-incomplete metadata
*   **And** an unlisted route is invoked directly next to a listed one
*   **Then** build, startup or admission fails in each defective case
*   **And** the unlisted invocation inherits no permission from the neighbour

#### Scenario: BP-BLUEPRINT-0020-R01-AC-001 — deleted catalogue mapping rejects admission (operations)
*Requirement BP-RELEASE-OPERATIONS-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0020-R01-AC-001.*  
*   **Given** a catalogue with public, job, file and recovery mappings
*   **When** one mapping is deleted, or a manifest chooses its own trusted root or bootstrap exceptions
*   **Then** admission is rejected

#### Scenario: BP-BLUEPRINT-0129-R01-AC-001 — entry missing purpose, scope, duty separation, projection or revalidation is refused
*Requirement BP-RELEASE-OPERATIONS-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0129-R01-AC-001.*  
*   **Given** a catalogue entry that omits purpose, resource scope, duty separation, projection or effect-time revalidation
*   **When** admission evaluates the entry
*   **Then** admission is refused and no controller wildcard is inherited

#### Scenario: BP-BLUEPRINT-0137-R01-AC-001 — tenant-disabled or metadata-missing published operation is denied
*Requirement BP-RELEASE-OPERATIONS-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0137-R01-AC-001.*  
*   **Given** an operation that is published but tenant-disabled, and another with missing metadata
*   **When** each is invoked
*   **Then** both are denied and no signed-profile ENABLED claim exists before the accepted authority and enforcer

#### Scenario: BP-BLUEPRINT-0141-R02-AC-001 — public webhook still needs provider authentication, tenant correlation and idempotency
*Requirement BP-RELEASE-OPERATIONS-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0141-R02-AC-001.*  
*   **Given** an operation classed public (a provider callback)
*   **When** a forged, replayed or wrong-merchant callback is submitted
*   **Then** provider authentication, tenant correlation and idempotency still deny it

#### Scenario: BP-BLUEPRINT-0247-R01-AC-001 — finance parent, route or SDK does not enable invoicing, settlement or a provider operation
*Requirement BP-RELEASE-OPERATIONS-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0247-R01-AC-001.*  
*   **Given** a declared finance parent, an installed route and a provider SDK
*   **When** an invoicing, manual-settlement, penalty or provider operation is invoked without its own profile evidence
*   **Then** it is denied; an approved atomic operation is admitted only with its own profile evidence

#### Scenario: BP-BLUEPRINT-0321-R01-AC-001 — documentation row for an offline timetable is not a supported operation
*Requirement BP-RELEASE-OPERATIONS-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0321-R01-AC-001.*  
*   **Given** a documentation row describing an offline timetable
*   **When** the SDK and app operation lists are generated
*   **Then** the timetable does not appear as a supported operation until exact profile admission exists

#### Scenario: BP-BLUEPRINT-0336-R02-AC-001 — missing, expired or invalidly signed profile and rollback expose nothing
*Requirement BP-RELEASE-OPERATIONS-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0336-R02-AC-001.*  
*   **Given** a missing profile, an expired profile, an invalidly signed profile and a rollback attempt
*   **When** each is presented for activation and a staged recovery is run
*   **Then** no executable operation is exposed in any of them
*   **And** the staged recovery restores only the intended compatible artifact and profile combination

#### Scenario: BP-BLUEPRINT-0356-R01-AC-001 — search, deep link or SDK cannot expose an unsupported country's operation
*Requirement BP-RELEASE-OPERATIONS-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0356-R01-AC-001.*  
*   **Given** an operation belonging to a country the profile does not support
*   **When** it is reached through search, a deep link or the generated SDK
*   **Then** it is unavailable on every path while its requirement stays in the full-scope graph with honest unmet-evidence tasks

#### Scenario: BP-BLUEPRINT-0360-R01-AC-001 — revoked entitlement removes the action and denies URL, deep link, server read and offline replay
*Requirement BP-RELEASE-OPERATIONS-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0360-R01-AC-001.*  
*   **Given** a principal whose entitlement or relationship is revoked
*   **When** the action is requested through navigation, a direct URL, a deep link, a server read and an offline replay
*   **Then** the action disappears and every one of those paths denies; hidden navigation alone does not satisfy the case

#### Scenario: BP-BLUEPRINT-0385-R01-AC-001 — revocation after queueing denies the delayed operation before its effect
*Requirement BP-RELEASE-OPERATIONS-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0385-R01-AC-001.*  
*   **Given** an operation queued while the entitlement and provider gate were valid
*   **When** the entitlement or provider gate is revoked and the delayed operation executes
*   **Then** it is denied before any effect despite its published route and previously valid profile

#### Scenario: BP-BLUEPRINT-0386-R01-AC-001 — metadata removal or profile revocation during an initiated payment: new effects denied, reconciliation allowed
*Requirement BP-RELEASE-OPERATIONS-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0386-R01-AC-001.*  
*   **Given** a payment already initiated
*   **When** operation metadata is removed or the profile is revoked
*   **Then** new business effects are denied
*   **And** a narrowly authorized reconciliation can still resolve the existing payment

---

### US-39.4 — A minimal trusted bootstrap that survives its dependencies failing

#### Scenario: BP-RELEASE-AC-007 — trusted base establishes from the root; corrupted dependencies expose nothing
*Requirement BP-RELEASE-TCB-001; PRODUCT_SPEC criterion BP-RELEASE-AC-007.*  
*   **Given** a fresh environment and the approved root/bootstrap procedure
*   **When** each TCB dependency is removed or corrupted, denied network or storage permission, clock-skewed or its response lost
*   **Then** the minimal TCB is established without trusting an unadmitted product manifest
*   **And** no product operation becomes available by default and the approved disable and reconciliation path remains usable

#### Scenario: BP-BLUEPRINT-0020-R03-AC-001 — deleted catalogue mapping rejects admission (TCB)
*Requirement BP-RELEASE-TCB-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0020-R03-AC-001.*  
*   **Given** bootstrap, health, version-policy, authentication, callback, reconciliation and emergency-disable routes with explicit classes
*   **When** one public, job, file or recovery mapping is deleted, or a manifest names its own root or bootstrap exception
*   **Then** admission is rejected and none of those routes is implicitly exempt

#### Scenario: BP-BLUEPRINT-0384-R01-AC-001 — bootstrap loads the key registry without a business profile; unknown key or old generation denies
*Requirement BP-RELEASE-TCB-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0384-R01-AC-001.*  
*   **Given** a bootstrap with no enabled business profile
*   **When** activation presents an unknown key, an insufficient quorum or an older monotonic manifest generation
*   **Then** the trusted key registry still loads and activation is denied in each case

---

## Test Coverage Map

Rows follow `features/anchors/BPA-TYPED-OFFLINE.json` exactly: one row per `ac_map` entry of each graph task. "existing" marks a case already present in the live repository whose full name is quoted verbatim and covers the criterion's core (extend it where the criterion adds sub-cases); "new" marks a case the owning task must add RED-first under the quoted full name (describe + test title).

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| US-39.1 BP-BLUEPRINT-0017-AC-001 — incomplete offline envelope is rejected; named portion works after disconnect (spec) | D1 | BP-BLUEPRINT-0017-001 | BP-BLUEPRINT-0017-AC-001 | `SPEC-CASE requirement-trace` |
| US-39.2 BP-RELEASE-AC-003 — manifest validation rejects every listed defect and reconciles a lost response (spec) | D1 | BP-RELEASE-MANIFEST-001 | BP-RELEASE-AC-003 | `SPEC-CASE requirement-trace` |
| US-39.2 BP-BLUEPRINT-0020-R02-AC-001 — deleted catalogue mapping rejects admission; manifest cannot choose its root (spec) | D1 | BP-RELEASE-MANIFEST-001 | BP-BLUEPRINT-0020-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-39.2 BP-BLUEPRINT-0334-R01-AC-001 — profile missing owner bindings cannot activate (spec) | D1 | BP-RELEASE-MANIFEST-001 | BP-BLUEPRINT-0334-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-39.3 BP-RELEASE-AC-005 — every operation class is catalogued; neighbouring routes grant nothing (spec) | D1 | BP-RELEASE-OPERATIONS-001 | BP-RELEASE-AC-005 | `SPEC-CASE requirement-trace` |
| US-39.3 BP-BLUEPRINT-0020-R01-AC-001 — deleted catalogue mapping rejects admission (operations) (spec) | D1 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0020-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-39.3 BP-BLUEPRINT-0129-R01-AC-001 — entry missing purpose, scope, duty separation, projection or revalidation is refused (spec) | D1 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0129-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-39.3 BP-BLUEPRINT-0137-R01-AC-001 — tenant-disabled or metadata-missing published operation is denied (spec) | D1 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0137-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-39.3 BP-BLUEPRINT-0141-R02-AC-001 — public webhook still needs provider authentication, tenant correlation and idempotency (spec) | D1 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0141-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-39.3 BP-BLUEPRINT-0247-R01-AC-001 — finance parent, route or SDK does not enable invoicing, settlement or a provider operation (spec) | D1 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0247-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-39.3 BP-BLUEPRINT-0321-R01-AC-001 — documentation row for an offline timetable is not a supported operation (spec) | D1 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0321-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-39.3 BP-BLUEPRINT-0336-R02-AC-001 — missing, expired or invalidly signed profile and rollback expose nothing (spec) | D1 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0336-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-39.3 BP-BLUEPRINT-0356-R01-AC-001 — search, deep link or SDK cannot expose an unsupported country's operation (spec) | D1 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0356-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-39.3 BP-BLUEPRINT-0360-R01-AC-001 — revoked entitlement removes the action and denies URL, deep link, server read and offline replay (spec) | D1 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0360-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-39.3 BP-BLUEPRINT-0385-R01-AC-001 — revocation after queueing denies the delayed operation before its effect (spec) | D1 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0385-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-39.3 BP-BLUEPRINT-0386-R01-AC-001 — metadata removal or profile revocation during an initiated payment: new effects denied, reconciliation allowed (spec) | D1 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0386-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-39.4 BP-RELEASE-AC-007 — trusted base establishes from the root; corrupted dependencies expose nothing (spec) | D1 | BP-RELEASE-TCB-001 | BP-RELEASE-AC-007 | `SPEC-CASE requirement-trace` |
| US-39.4 BP-BLUEPRINT-0020-R03-AC-001 — deleted catalogue mapping rejects admission (TCB) (spec) | D1 | BP-RELEASE-TCB-001 | BP-BLUEPRINT-0020-R03-AC-001 | `SPEC-CASE requirement-trace` |
| US-39.4 BP-BLUEPRINT-0384-R01-AC-001 — bootstrap loads the key registry without a business profile; unknown key or old generation denies (spec) | D1 | BP-RELEASE-TCB-001 | BP-BLUEPRINT-0384-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-39.1 BP-BLUEPRINT-0017-AC-001 — incomplete offline envelope is rejected; named portion works after disconnect (new) | D2 | BP-BLUEPRINT-0017-001 | BP-BLUEPRINT-0017-AC-001 | `JEST-CASE backend/src/common/graph-typed-offline-policy-helper.spec.ts::BPA-TYPED-OFFLINE D2 BP-BLUEPRINT-0017-AC-001: incomplete offline envelope is rejected; named portion works after disconnect` |
| US-39.2 BP-RELEASE-AC-003 — manifest validation rejects every listed defect and reconciles a lost response (new) | D2 | BP-RELEASE-MANIFEST-001 | BP-RELEASE-AC-003 | `JEST-CASE backend/src/common/graph-typed-offline-policy-helper.spec.ts::BPA-TYPED-OFFLINE D2 BP-RELEASE-AC-003: manifest validation rejects every listed defect and reconciles a lost response` |
| US-39.2 BP-BLUEPRINT-0020-R02-AC-001 — deleted catalogue mapping rejects admission; manifest cannot choose its root (new) | D2 | BP-RELEASE-MANIFEST-001 | BP-BLUEPRINT-0020-R02-AC-001 | `JEST-CASE backend/src/common/graph-typed-offline-policy-helper.spec.ts::BPA-TYPED-OFFLINE D2 BP-BLUEPRINT-0020-R02-AC-001: deleted catalogue mapping rejects admission; manifest cannot choose its root` |
| US-39.2 BP-BLUEPRINT-0334-R01-AC-001 — profile missing owner bindings cannot activate (new) | D2 | BP-RELEASE-MANIFEST-001 | BP-BLUEPRINT-0334-R01-AC-001 | `JEST-CASE backend/src/common/graph-typed-offline-policy-helper.spec.ts::BPA-TYPED-OFFLINE D2 BP-BLUEPRINT-0334-R01-AC-001: profile missing owner bindings cannot activate` |
| US-39.3 BP-RELEASE-AC-005 — every operation class is catalogued; neighbouring routes grant nothing (new) | D2 | BP-RELEASE-OPERATIONS-001 | BP-RELEASE-AC-005 | `JEST-CASE backend/src/common/graph-typed-offline-policy-helper.spec.ts::BPA-TYPED-OFFLINE D2 BP-RELEASE-AC-005: every operation class is catalogued; neighbouring routes grant nothing` |
| US-39.3 BP-BLUEPRINT-0020-R01-AC-001 — deleted catalogue mapping rejects admission (operations) (new) | D2 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0020-R01-AC-001 | `JEST-CASE backend/src/common/graph-typed-offline-policy-helper.spec.ts::BPA-TYPED-OFFLINE D2 BP-BLUEPRINT-0020-R01-AC-001: deleted catalogue mapping rejects admission (operations)` |
| US-39.3 BP-BLUEPRINT-0129-R01-AC-001 — entry missing purpose, scope, duty separation, projection or revalidation is refused (new) | D2 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0129-R01-AC-001 | `JEST-CASE backend/src/common/graph-typed-offline-policy-helper.spec.ts::BPA-TYPED-OFFLINE D2 BP-BLUEPRINT-0129-R01-AC-001: entry missing purpose, scope, duty separation, projection or revalidation is refused` |
| US-39.3 BP-BLUEPRINT-0137-R01-AC-001 — tenant-disabled or metadata-missing published operation is denied (new) | D2 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0137-R01-AC-001 | `JEST-CASE backend/src/common/graph-typed-offline-policy-helper.spec.ts::BPA-TYPED-OFFLINE D2 BP-BLUEPRINT-0137-R01-AC-001: tenant-disabled or metadata-missing published operation is denied` |
| US-39.3 BP-BLUEPRINT-0141-R02-AC-001 — public webhook still needs provider authentication, tenant correlation and idempotency (new) | D2 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0141-R02-AC-001 | `JEST-CASE backend/src/common/graph-typed-offline-policy-helper.spec.ts::BPA-TYPED-OFFLINE D2 BP-BLUEPRINT-0141-R02-AC-001: public webhook still needs provider authentication, tenant correlation and idempotency` |
| US-39.3 BP-BLUEPRINT-0247-R01-AC-001 — finance parent, route or SDK does not enable invoicing, settlement or a provider operation (new) | D2 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0247-R01-AC-001 | `JEST-CASE backend/src/common/graph-typed-offline-policy-helper.spec.ts::BPA-TYPED-OFFLINE D2 BP-BLUEPRINT-0247-R01-AC-001: finance parent, route or SDK does not enable invoicing, settlement or a provider operation` |
| US-39.3 BP-BLUEPRINT-0321-R01-AC-001 — documentation row for an offline timetable is not a supported operation (new) | D2 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0321-R01-AC-001 | `JEST-CASE backend/src/common/graph-typed-offline-policy-helper.spec.ts::BPA-TYPED-OFFLINE D2 BP-BLUEPRINT-0321-R01-AC-001: documentation row for an offline timetable is not a supported operation` |
| US-39.3 BP-BLUEPRINT-0336-R02-AC-001 — missing, expired or invalidly signed profile and rollback expose nothing (new) | D2 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0336-R02-AC-001 | `JEST-CASE backend/src/common/graph-typed-offline-policy-helper.spec.ts::BPA-TYPED-OFFLINE D2 BP-BLUEPRINT-0336-R02-AC-001: missing, expired or invalidly signed profile and rollback expose nothing` |
| US-39.3 BP-BLUEPRINT-0356-R01-AC-001 — search, deep link or SDK cannot expose an unsupported country's operation (new) | D2 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0356-R01-AC-001 | `JEST-CASE backend/src/common/graph-typed-offline-policy-helper.spec.ts::BPA-TYPED-OFFLINE D2 BP-BLUEPRINT-0356-R01-AC-001: search, deep link or SDK cannot expose an unsupported country's operation` |
| US-39.3 BP-BLUEPRINT-0360-R01-AC-001 — revoked entitlement removes the action and denies URL, deep link, server read and offline replay (new) | D2 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0360-R01-AC-001 | `JEST-CASE backend/src/common/graph-typed-offline-policy-helper.spec.ts::BPA-TYPED-OFFLINE D2 BP-BLUEPRINT-0360-R01-AC-001: revoked entitlement removes the action and denies URL, deep link, server read and offline replay` |
| US-39.3 BP-BLUEPRINT-0385-R01-AC-001 — revocation after queueing denies the delayed operation before its effect (new) | D2 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0385-R01-AC-001 | `JEST-CASE backend/src/common/graph-typed-offline-policy-helper.spec.ts::BPA-TYPED-OFFLINE D2 BP-BLUEPRINT-0385-R01-AC-001: revocation after queueing denies the delayed operation before its effect` |
| US-39.3 BP-BLUEPRINT-0386-R01-AC-001 — metadata removal or profile revocation during an initiated payment: new effects denied, reconciliation allowed (new) | D2 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0386-R01-AC-001 | `JEST-CASE backend/src/common/graph-typed-offline-policy-helper.spec.ts::BPA-TYPED-OFFLINE D2 BP-BLUEPRINT-0386-R01-AC-001: metadata removal or profile revocation during an initiated payment: new effects denied, reconciliation allowed` |
| US-39.4 BP-RELEASE-AC-007 — trusted base establishes from the root; corrupted dependencies expose nothing (new) | D2 | BP-RELEASE-TCB-001 | BP-RELEASE-AC-007 | `JEST-CASE backend/src/common/graph-typed-offline-policy-helper.spec.ts::BPA-TYPED-OFFLINE D2 BP-RELEASE-AC-007: trusted base establishes from the root; corrupted dependencies expose nothing` |
| US-39.4 BP-BLUEPRINT-0020-R03-AC-001 — deleted catalogue mapping rejects admission (TCB) (new) | D2 | BP-RELEASE-TCB-001 | BP-BLUEPRINT-0020-R03-AC-001 | `JEST-CASE backend/src/common/graph-typed-offline-policy-helper.spec.ts::BPA-TYPED-OFFLINE D2 BP-BLUEPRINT-0020-R03-AC-001: deleted catalogue mapping rejects admission (TCB)` |
| US-39.4 BP-BLUEPRINT-0384-R01-AC-001 — bootstrap loads the key registry without a business profile; unknown key or old generation denies (new) | D2 | BP-RELEASE-TCB-001 | BP-BLUEPRINT-0384-R01-AC-001 | `JEST-CASE backend/src/common/graph-typed-offline-policy-helper.spec.ts::BPA-TYPED-OFFLINE D2 BP-BLUEPRINT-0384-R01-AC-001: bootstrap loads the key registry without a business profile; unknown key or old generation denies` |
| US-39.1 BP-BLUEPRINT-0017-AC-001 — incomplete offline envelope is rejected; named portion works after disconnect (new) | D3 | BP-BLUEPRINT-0017-001 | BP-BLUEPRINT-0017-AC-001 | `DART-CASE apps/flutter/test/offline/offline_envelope_contract_test.dart::BPA-TYPED-OFFLINE D3 BP-BLUEPRINT-0017-AC-001: incomplete offline envelope is rejected; named portion works after disconnect` |
| US-39.2 BP-RELEASE-AC-003 — manifest validation rejects every listed defect and reconciles a lost response (new) | D3 | BP-RELEASE-MANIFEST-001 | BP-RELEASE-AC-003 | `JEST-CASE backend/src/common/release-manifest-validation.spec.ts::BPA-TYPED-OFFLINE D3 BP-RELEASE-AC-003: manifest validation rejects every listed defect and reconciles a lost response` |
| US-39.2 BP-BLUEPRINT-0020-R02-AC-001 — deleted catalogue mapping rejects admission; manifest cannot choose its root (new) | D3 | BP-RELEASE-MANIFEST-001 | BP-BLUEPRINT-0020-R02-AC-001 | `JEST-CASE backend/src/common/release-manifest-validation.spec.ts::BPA-TYPED-OFFLINE D3 BP-BLUEPRINT-0020-R02-AC-001: deleted catalogue mapping rejects admission; manifest cannot choose its root` |
| US-39.2 BP-BLUEPRINT-0334-R01-AC-001 — profile missing owner bindings cannot activate (new) | D3 | BP-RELEASE-MANIFEST-001 | BP-BLUEPRINT-0334-R01-AC-001 | `JEST-CASE backend/src/common/release-manifest-validation.spec.ts::BPA-TYPED-OFFLINE D3 BP-BLUEPRINT-0334-R01-AC-001: profile missing owner bindings cannot activate` |
| US-39.3 BP-RELEASE-AC-005 — every operation class is catalogued; neighbouring routes grant nothing (new) | D3 | BP-RELEASE-OPERATIONS-001 | BP-RELEASE-AC-005 | `JEST-CASE backend/src/common/release-operation-catalogue.spec.ts::BPA-TYPED-OFFLINE D3 BP-RELEASE-AC-005: every operation class is catalogued; neighbouring routes grant nothing` |
| US-39.3 BP-BLUEPRINT-0020-R01-AC-001 — deleted catalogue mapping rejects admission (operations) (new) | D3 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0020-R01-AC-001 | `JEST-CASE backend/src/common/release-operation-catalogue.spec.ts::BPA-TYPED-OFFLINE D3 BP-BLUEPRINT-0020-R01-AC-001: deleted catalogue mapping rejects admission (operations)` |
| US-39.3 BP-BLUEPRINT-0129-R01-AC-001 — entry missing purpose, scope, duty separation, projection or revalidation is refused (new) | D3 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0129-R01-AC-001 | `JEST-CASE backend/src/common/release-operation-catalogue.spec.ts::BPA-TYPED-OFFLINE D3 BP-BLUEPRINT-0129-R01-AC-001: entry missing purpose, scope, duty separation, projection or revalidation is refused` |
| US-39.3 BP-BLUEPRINT-0137-R01-AC-001 — tenant-disabled or metadata-missing published operation is denied (new) | D3 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0137-R01-AC-001 | `JEST-CASE backend/src/common/release-operation-catalogue.spec.ts::BPA-TYPED-OFFLINE D3 BP-BLUEPRINT-0137-R01-AC-001: tenant-disabled or metadata-missing published operation is denied` |
| US-39.3 BP-BLUEPRINT-0141-R02-AC-001 — public webhook still needs provider authentication, tenant correlation and idempotency (new) | D3 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0141-R02-AC-001 | `JEST-CASE backend/src/common/release-operation-catalogue.spec.ts::BPA-TYPED-OFFLINE D3 BP-BLUEPRINT-0141-R02-AC-001: public webhook still needs provider authentication, tenant correlation and idempotency` |
| US-39.3 BP-BLUEPRINT-0247-R01-AC-001 — finance parent, route or SDK does not enable invoicing, settlement or a provider operation (new) | D3 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0247-R01-AC-001 | `JEST-CASE backend/src/common/release-operation-catalogue.spec.ts::BPA-TYPED-OFFLINE D3 BP-BLUEPRINT-0247-R01-AC-001: finance parent, route or SDK does not enable invoicing, settlement or a provider operation` |
| US-39.3 BP-BLUEPRINT-0321-R01-AC-001 — documentation row for an offline timetable is not a supported operation (new) | D3 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0321-R01-AC-001 | `JEST-CASE backend/src/common/release-operation-catalogue.spec.ts::BPA-TYPED-OFFLINE D3 BP-BLUEPRINT-0321-R01-AC-001: documentation row for an offline timetable is not a supported operation` |
| US-39.3 BP-BLUEPRINT-0336-R02-AC-001 — missing, expired or invalidly signed profile and rollback expose nothing (new) | D3 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0336-R02-AC-001 | `JEST-CASE backend/src/common/release-operation-catalogue.spec.ts::BPA-TYPED-OFFLINE D3 BP-BLUEPRINT-0336-R02-AC-001: missing, expired or invalidly signed profile and rollback expose nothing` |
| US-39.3 BP-BLUEPRINT-0356-R01-AC-001 — search, deep link or SDK cannot expose an unsupported country's operation (new) | D3 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0356-R01-AC-001 | `JEST-CASE backend/src/common/release-operation-catalogue.spec.ts::BPA-TYPED-OFFLINE D3 BP-BLUEPRINT-0356-R01-AC-001: search, deep link or SDK cannot expose an unsupported country's operation` |
| US-39.3 BP-BLUEPRINT-0360-R01-AC-001 — revoked entitlement removes the action and denies URL, deep link, server read and offline replay (new) | D3 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0360-R01-AC-001 | `DART-CASE apps/flutter/test/offline/revoked_entitlement_replay_test.dart::BPA-TYPED-OFFLINE D3 BP-BLUEPRINT-0360-R01-AC-001: revoked entitlement removes the action and denies URL, deep link, server read and offline replay` |
| US-39.3 BP-BLUEPRINT-0385-R01-AC-001 — revocation after queueing denies the delayed operation before its effect (new) | D3 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0385-R01-AC-001 | `DART-CASE apps/flutter/test/offline/revoked_entitlement_replay_test.dart::BPA-TYPED-OFFLINE D3 BP-BLUEPRINT-0385-R01-AC-001: revocation after queueing denies the delayed operation before its effect` |
| US-39.3 BP-BLUEPRINT-0386-R01-AC-001 — metadata removal or profile revocation during an initiated payment: new effects denied, reconciliation allowed (new) | D3 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0386-R01-AC-001 | `JEST-CASE backend/src/common/release-operation-catalogue.spec.ts::BPA-TYPED-OFFLINE D3 BP-BLUEPRINT-0386-R01-AC-001: metadata removal or profile revocation during an initiated payment: new effects denied, reconciliation allowed` |
| US-39.4 BP-RELEASE-AC-007 — trusted base establishes from the root; corrupted dependencies expose nothing (new) | D3 | BP-RELEASE-TCB-001 | BP-RELEASE-AC-007 | `JEST-CASE backend/src/common/release-tcb.spec.ts::BPA-TYPED-OFFLINE D3 BP-RELEASE-AC-007: trusted base establishes from the root; corrupted dependencies expose nothing` |
| US-39.4 BP-BLUEPRINT-0020-R03-AC-001 — deleted catalogue mapping rejects admission (TCB) (new) | D3 | BP-RELEASE-TCB-001 | BP-BLUEPRINT-0020-R03-AC-001 | `JEST-CASE backend/src/common/release-tcb.spec.ts::BPA-TYPED-OFFLINE D3 BP-BLUEPRINT-0020-R03-AC-001: deleted catalogue mapping rejects admission (TCB)` |
| US-39.4 BP-BLUEPRINT-0384-R01-AC-001 — bootstrap loads the key registry without a business profile; unknown key or old generation denies (new) | D3 | BP-RELEASE-TCB-001 | BP-BLUEPRINT-0384-R01-AC-001 | `JEST-CASE backend/src/common/release-tcb.spec.ts::BPA-TYPED-OFFLINE D3 BP-BLUEPRINT-0384-R01-AC-001: bootstrap loads the key registry without a business profile; unknown key or old generation denies` |
| US-39.1 BP-BLUEPRINT-0017-AC-001 — incomplete offline envelope is rejected; named portion works after disconnect (new) | D4 | BP-BLUEPRINT-0017-001 | BP-BLUEPRINT-0017-AC-001 | `JEST-CASE backend/src/offline/offline-preload.service.spec.ts::BPA-TYPED-OFFLINE D4 BP-BLUEPRINT-0017-AC-001: incomplete offline envelope is rejected; named portion works after disconnect` |
| US-39.2 BP-RELEASE-AC-003 — manifest validation rejects every listed defect and reconciles a lost response (new) | D4 | BP-RELEASE-MANIFEST-001 | BP-RELEASE-AC-003 | `JEST-CASE backend/src/sync/sync-offline.controller.spec.ts::BPA-TYPED-OFFLINE D4 BP-RELEASE-AC-003: manifest validation rejects every listed defect and reconciles a lost response` |
| US-39.2 BP-BLUEPRINT-0020-R02-AC-001 — deleted catalogue mapping rejects admission; manifest cannot choose its root (new) | D4 | BP-RELEASE-MANIFEST-001 | BP-BLUEPRINT-0020-R02-AC-001 | `JEST-CASE backend/src/sync/sync-offline.controller.spec.ts::BPA-TYPED-OFFLINE D4 BP-BLUEPRINT-0020-R02-AC-001: deleted catalogue mapping rejects admission; manifest cannot choose its root` |
| US-39.2 BP-BLUEPRINT-0334-R01-AC-001 — profile missing owner bindings cannot activate (new) | D4 | BP-RELEASE-MANIFEST-001 | BP-BLUEPRINT-0334-R01-AC-001 | `JEST-CASE backend/src/offline/offline-packs.service.spec.ts::BPA-TYPED-OFFLINE D4 BP-BLUEPRINT-0334-R01-AC-001: profile missing owner bindings cannot activate` |
| US-39.3 BP-RELEASE-AC-005 — every operation class is catalogued; neighbouring routes grant nothing (new) | D4 | BP-RELEASE-OPERATIONS-001 | BP-RELEASE-AC-005 | `JEST-CASE backend/src/sync/sync.controller.spec.ts::BPA-TYPED-OFFLINE D4 BP-RELEASE-AC-005: every operation class is catalogued; neighbouring routes grant nothing` |
| US-39.3 BP-BLUEPRINT-0020-R01-AC-001 — deleted catalogue mapping rejects admission (operations) (new) | D4 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0020-R01-AC-001 | `JEST-CASE backend/src/sync/sync-record.controller.spec.ts::BPA-TYPED-OFFLINE D4 BP-BLUEPRINT-0020-R01-AC-001: deleted catalogue mapping rejects admission (operations)` |
| US-39.3 BP-BLUEPRINT-0129-R01-AC-001 — entry missing purpose, scope, duty separation, projection or revalidation is refused (new) | D4 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0129-R01-AC-001 | `JEST-CASE backend/src/sync/sync-upsert.service.spec.ts::BPA-TYPED-OFFLINE D4 BP-BLUEPRINT-0129-R01-AC-001: entry missing purpose, scope, duty separation, projection or revalidation is refused` |
| US-39.3 BP-BLUEPRINT-0137-R01-AC-001 — tenant-disabled or metadata-missing published operation is denied (new) | D4 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0137-R01-AC-001 | `JEST-CASE backend/src/offline/offline.controller.spec.ts::BPA-TYPED-OFFLINE D4 BP-BLUEPRINT-0137-R01-AC-001: tenant-disabled or metadata-missing published operation is denied` |
| US-39.3 BP-BLUEPRINT-0141-R02-AC-001 — public webhook still needs provider authentication, tenant correlation and idempotency (new) | D4 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0141-R02-AC-001 | `JEST-CASE backend/src/sync/sync-helper.service.spec.ts::BPA-TYPED-OFFLINE D4 BP-BLUEPRINT-0141-R02-AC-001: public webhook still needs provider authentication, tenant correlation and idempotency` |
| US-39.3 BP-BLUEPRINT-0247-R01-AC-001 — finance parent, route or SDK does not enable invoicing, settlement or a provider operation (new) | D4 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0247-R01-AC-001 | `JEST-CASE backend/src/sync/sync-upsert.service.spec.ts::BPA-TYPED-OFFLINE D4 BP-BLUEPRINT-0247-R01-AC-001: finance parent, route or SDK does not enable invoicing, settlement or a provider operation` |
| US-39.3 BP-BLUEPRINT-0321-R01-AC-001 — documentation row for an offline timetable is not a supported operation (new) | D4 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0321-R01-AC-001 | `JEST-CASE backend/src/sync/sync-generated-contract.integration.spec.ts::BPA-TYPED-OFFLINE D4 BP-BLUEPRINT-0321-R01-AC-001: documentation row for an offline timetable is not a supported operation` |
| US-39.3 BP-BLUEPRINT-0336-R02-AC-001 — missing, expired or invalidly signed profile and rollback expose nothing (new) | D4 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0336-R02-AC-001 | `JEST-CASE backend/src/offline/offline.controller.spec.ts::BPA-TYPED-OFFLINE D4 BP-BLUEPRINT-0336-R02-AC-001: missing, expired or invalidly signed profile and rollback expose nothing` |
| US-39.3 BP-BLUEPRINT-0356-R01-AC-001 — search, deep link or SDK cannot expose an unsupported country's operation (new) | D4 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0356-R01-AC-001 | `JEST-CASE backend/src/sync/sync-generated-contract.integration.spec.ts::BPA-TYPED-OFFLINE D4 BP-BLUEPRINT-0356-R01-AC-001: search, deep link or SDK cannot expose an unsupported country's operation` |
| US-39.3 BP-BLUEPRINT-0360-R01-AC-001 — revoked entitlement removes the action and denies URL, deep link, server read and offline replay (new) | D4 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0360-R01-AC-001 | `JEST-CASE backend/src/sync/sync-delete-authz.service.spec.ts::BPA-TYPED-OFFLINE D4 BP-BLUEPRINT-0360-R01-AC-001: revoked entitlement removes the action and denies URL, deep link, server read and offline replay` |
| US-39.3 BP-BLUEPRINT-0385-R01-AC-001 — revocation after queueing denies the delayed operation before its effect (new) | D4 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0385-R01-AC-001 | `JEST-CASE backend/src/sync/sync-upsert-authz.spec.ts::BPA-TYPED-OFFLINE D4 BP-BLUEPRINT-0385-R01-AC-001: revocation after queueing denies the delayed operation before its effect` |
| US-39.3 BP-BLUEPRINT-0386-R01-AC-001 — metadata removal or profile revocation during an initiated payment: new effects denied, reconciliation allowed (new) | D4 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0386-R01-AC-001 | `JEST-CASE backend/src/sync/sync-upsert.service.spec.ts::BPA-TYPED-OFFLINE D4 BP-BLUEPRINT-0386-R01-AC-001: metadata removal or profile revocation during an initiated payment: new effects denied, reconciliation allowed` |
| US-39.4 BP-RELEASE-AC-007 — trusted base establishes from the root; corrupted dependencies expose nothing (new) | D4 | BP-RELEASE-TCB-001 | BP-RELEASE-AC-007 | `JEST-CASE backend/src/sync/sync-conflict-read.service.spec.ts::BPA-TYPED-OFFLINE D4 BP-RELEASE-AC-007: trusted base establishes from the root; corrupted dependencies expose nothing` |
| US-39.4 BP-BLUEPRINT-0020-R03-AC-001 — deleted catalogue mapping rejects admission (TCB) (new) | D4 | BP-RELEASE-TCB-001 | BP-BLUEPRINT-0020-R03-AC-001 | `JEST-CASE backend/src/sync/sync.controller.spec.ts::BPA-TYPED-OFFLINE D4 BP-BLUEPRINT-0020-R03-AC-001: deleted catalogue mapping rejects admission (TCB)` |
| US-39.4 BP-BLUEPRINT-0384-R01-AC-001 — bootstrap loads the key registry without a business profile; unknown key or old generation denies (new) | D4 | BP-RELEASE-TCB-001 | BP-BLUEPRINT-0384-R01-AC-001 | `JEST-CASE backend/src/sync/sync-helper.service.spec.ts::BPA-TYPED-OFFLINE D4 BP-BLUEPRINT-0384-R01-AC-001: bootstrap loads the key registry without a business profile; unknown key or old generation denies` |
| US-39.1 BP-BLUEPRINT-0017-AC-001 — incomplete offline envelope is rejected; named portion works after disconnect (new) | D5 | BP-BLUEPRINT-0017-001 | BP-BLUEPRINT-0017-AC-001 | `JEST-CASE backend/src/common/graph-typed-offline-acceptance.spec.ts::BPA-TYPED-OFFLINE D5 BP-BLUEPRINT-0017-AC-001: incomplete offline envelope is rejected; named portion works after disconnect` |
| US-39.2 BP-RELEASE-AC-003 — manifest validation rejects every listed defect and reconciles a lost response (new) | D5 | BP-RELEASE-MANIFEST-001 | BP-RELEASE-AC-003 | `JEST-CASE backend/src/common/graph-typed-offline-acceptance.spec.ts::BPA-TYPED-OFFLINE D5 BP-RELEASE-AC-003: manifest validation rejects every listed defect and reconciles a lost response` |
| US-39.2 BP-BLUEPRINT-0020-R02-AC-001 — deleted catalogue mapping rejects admission; manifest cannot choose its root (new) | D5 | BP-RELEASE-MANIFEST-001 | BP-BLUEPRINT-0020-R02-AC-001 | `JEST-CASE backend/src/common/graph-typed-offline-acceptance.spec.ts::BPA-TYPED-OFFLINE D5 BP-BLUEPRINT-0020-R02-AC-001: deleted catalogue mapping rejects admission; manifest cannot choose its root` |
| US-39.2 BP-BLUEPRINT-0334-R01-AC-001 — profile missing owner bindings cannot activate (new) | D5 | BP-RELEASE-MANIFEST-001 | BP-BLUEPRINT-0334-R01-AC-001 | `JEST-CASE backend/src/common/graph-typed-offline-acceptance.spec.ts::BPA-TYPED-OFFLINE D5 BP-BLUEPRINT-0334-R01-AC-001: profile missing owner bindings cannot activate` |
| US-39.3 BP-RELEASE-AC-005 — every operation class is catalogued; neighbouring routes grant nothing (new) | D5 | BP-RELEASE-OPERATIONS-001 | BP-RELEASE-AC-005 | `JEST-CASE backend/src/common/graph-typed-offline-acceptance.spec.ts::BPA-TYPED-OFFLINE D5 BP-RELEASE-AC-005: every operation class is catalogued; neighbouring routes grant nothing` |
| US-39.3 BP-BLUEPRINT-0020-R01-AC-001 — deleted catalogue mapping rejects admission (operations) (new) | D5 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0020-R01-AC-001 | `JEST-CASE backend/src/common/graph-typed-offline-acceptance.spec.ts::BPA-TYPED-OFFLINE D5 BP-BLUEPRINT-0020-R01-AC-001: deleted catalogue mapping rejects admission (operations)` |
| US-39.3 BP-BLUEPRINT-0129-R01-AC-001 — entry missing purpose, scope, duty separation, projection or revalidation is refused (new) | D5 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0129-R01-AC-001 | `JEST-CASE backend/src/common/graph-typed-offline-acceptance.spec.ts::BPA-TYPED-OFFLINE D5 BP-BLUEPRINT-0129-R01-AC-001: entry missing purpose, scope, duty separation, projection or revalidation is refused` |
| US-39.3 BP-BLUEPRINT-0137-R01-AC-001 — tenant-disabled or metadata-missing published operation is denied (new) | D5 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0137-R01-AC-001 | `JEST-CASE backend/src/common/graph-typed-offline-acceptance.spec.ts::BPA-TYPED-OFFLINE D5 BP-BLUEPRINT-0137-R01-AC-001: tenant-disabled or metadata-missing published operation is denied` |
| US-39.3 BP-BLUEPRINT-0141-R02-AC-001 — public webhook still needs provider authentication, tenant correlation and idempotency (new) | D5 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0141-R02-AC-001 | `JEST-CASE backend/src/common/graph-typed-offline-acceptance.spec.ts::BPA-TYPED-OFFLINE D5 BP-BLUEPRINT-0141-R02-AC-001: public webhook still needs provider authentication, tenant correlation and idempotency` |
| US-39.3 BP-BLUEPRINT-0247-R01-AC-001 — finance parent, route or SDK does not enable invoicing, settlement or a provider operation (new) | D5 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0247-R01-AC-001 | `JEST-CASE backend/src/common/graph-typed-offline-acceptance.spec.ts::BPA-TYPED-OFFLINE D5 BP-BLUEPRINT-0247-R01-AC-001: finance parent, route or SDK does not enable invoicing, settlement or a provider operation` |
| US-39.3 BP-BLUEPRINT-0321-R01-AC-001 — documentation row for an offline timetable is not a supported operation (new) | D5 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0321-R01-AC-001 | `JEST-CASE backend/src/common/graph-typed-offline-acceptance.spec.ts::BPA-TYPED-OFFLINE D5 BP-BLUEPRINT-0321-R01-AC-001: documentation row for an offline timetable is not a supported operation` |
| US-39.3 BP-BLUEPRINT-0336-R02-AC-001 — missing, expired or invalidly signed profile and rollback expose nothing (new) | D5 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0336-R02-AC-001 | `JEST-CASE backend/src/common/graph-typed-offline-acceptance.spec.ts::BPA-TYPED-OFFLINE D5 BP-BLUEPRINT-0336-R02-AC-001: missing, expired or invalidly signed profile and rollback expose nothing` |
| US-39.3 BP-BLUEPRINT-0356-R01-AC-001 — search, deep link or SDK cannot expose an unsupported country's operation (new) | D5 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0356-R01-AC-001 | `JEST-CASE backend/src/common/graph-typed-offline-acceptance.spec.ts::BPA-TYPED-OFFLINE D5 BP-BLUEPRINT-0356-R01-AC-001: search, deep link or SDK cannot expose an unsupported country's operation` |
| US-39.3 BP-BLUEPRINT-0360-R01-AC-001 — revoked entitlement removes the action and denies URL, deep link, server read and offline replay (new) | D5 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0360-R01-AC-001 | `JEST-CASE backend/src/common/graph-typed-offline-acceptance.spec.ts::BPA-TYPED-OFFLINE D5 BP-BLUEPRINT-0360-R01-AC-001: revoked entitlement removes the action and denies URL, deep link, server read and offline replay` |
| US-39.3 BP-BLUEPRINT-0385-R01-AC-001 — revocation after queueing denies the delayed operation before its effect (new) | D5 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0385-R01-AC-001 | `JEST-CASE backend/src/common/graph-typed-offline-acceptance.spec.ts::BPA-TYPED-OFFLINE D5 BP-BLUEPRINT-0385-R01-AC-001: revocation after queueing denies the delayed operation before its effect` |
| US-39.3 BP-BLUEPRINT-0386-R01-AC-001 — metadata removal or profile revocation during an initiated payment: new effects denied, reconciliation allowed (new) | D5 | BP-RELEASE-OPERATIONS-001 | BP-BLUEPRINT-0386-R01-AC-001 | `JEST-CASE backend/src/common/graph-typed-offline-acceptance.spec.ts::BPA-TYPED-OFFLINE D5 BP-BLUEPRINT-0386-R01-AC-001: metadata removal or profile revocation during an initiated payment: new effects denied, reconciliation allowed` |
| US-39.4 BP-RELEASE-AC-007 — trusted base establishes from the root; corrupted dependencies expose nothing (new) | D5 | BP-RELEASE-TCB-001 | BP-RELEASE-AC-007 | `JEST-CASE backend/src/common/graph-typed-offline-acceptance.spec.ts::BPA-TYPED-OFFLINE D5 BP-RELEASE-AC-007: trusted base establishes from the root; corrupted dependencies expose nothing` |
| US-39.4 BP-BLUEPRINT-0020-R03-AC-001 — deleted catalogue mapping rejects admission (TCB) (new) | D5 | BP-RELEASE-TCB-001 | BP-BLUEPRINT-0020-R03-AC-001 | `JEST-CASE backend/src/common/graph-typed-offline-acceptance.spec.ts::BPA-TYPED-OFFLINE D5 BP-BLUEPRINT-0020-R03-AC-001: deleted catalogue mapping rejects admission (TCB)` |
| US-39.4 BP-BLUEPRINT-0384-R01-AC-001 — bootstrap loads the key registry without a business profile; unknown key or old generation denies (new) | D5 | BP-RELEASE-TCB-001 | BP-BLUEPRINT-0384-R01-AC-001 | `JEST-CASE backend/src/common/graph-typed-offline-acceptance.spec.ts::BPA-TYPED-OFFLINE D5 BP-BLUEPRINT-0384-R01-AC-001: bootstrap loads the key registry without a business profile; unknown key or old generation denies` |

**Anchor scope notes.** Rule for every feature in this batch: an anchor case proves the facet of its criterion that lives at the surface of its spec file, and is written RED first under its quoted full name with assertions on that facet only; the facets it cannot reach are carried by the D2 policy-helper case (pure verdict), a D3 script, Dart or Vitest case, or a Definition of Done item, never by a vacuous or renamed backend case. Here: the D3 `scripts/*.test.mjs` and Dart cases prove the catalogue, manifest, TCB and offline-envelope facets themselves (totality over the compiled release set, manifest defect matrix, TCB fault matrix, envelope rejection on the device, revoked-entitlement replay on the device). The D4 anchors live in the legacy `sync` and `offline` modules because the D4/D5 write set is backend only, and each proves the consumer-side facet at that entry point: `offline-preload.service.spec.ts` that preload refuses an incomplete envelope; `sync-offline.controller.spec.ts`, `sync.controller.spec.ts`, `sync-record.controller.spec.ts`, `offline.controller.spec.ts` and `offline-packs.service.spec.ts` that these routes are denied when the operation is not catalogued, the profile is missing, expired or invalidly signed, or the tenant gate is off; `sync-upsert.service.spec.ts`, `sync-upsert-authz.spec.ts` and `sync-delete-authz.service.spec.ts` that a delayed or generic write is denied before effect after revocation and that an initiated effect stays reconcilable; `sync-helper.service.spec.ts` that public or bootstrap classes still apply provider authentication, tenant correlation and idempotency and that an unknown key or older generation denies activation at the sync boundary; `sync-conflict-read.service.spec.ts` that the reconciliation read stays available under TCB fault; and `sync-generated-contract.integration.spec.ts` that generated contracts expose no unadmitted or unsupported-country operation.

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement Feature 39 (Typed Offline Envelope, Operation Catalogue and Release Manifest Controls) from @features/feature-39-typed-offline.md on branch `feature/39-typed-offline`.

Work the graph tasks in order: PRODUCT-D2-BPA-TYPED-OFFLINE (policy-input and target-contract boundary, non-activating), then D3 (the server or client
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

**Reference updates for this feature:** `docs/architecture/OFFLINE_SYNC.md` (to be marked superseded for the first profile), `docs/architecture/specs/API_DESIGN_SPEC.md` (sync protocol), `docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md` (only through TRUST-R2), `docs/architecture/NATIVE_APP_ARCHITECTURE.md`, `docs/product/PRODUCT_SPEC.md`

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPA-TYPED-OFFLINE.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPA-TYPED-OFFLINE`: `apps/flutter/lib/offline/offline_envelope_contract.dart`, `backend/src/common/release-manifest-validation.helper.ts`, `backend/src/common/release-operation-catalogue.helper.ts`, `apps/flutter/lib/offline/revoked_entitlement_replay.dart`, `backend/src/common/release-tcb.helper.ts`

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated
- [ ] isolation / authorization negative tests pass
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] catalogue totality proven by deleting one mapping per operation class (build fails) and restoring it
- [ ] generic sync routes mapped to typed operations or denied; portal queue and stale service worker retired with the LB-18 evidence test
- [ ] TCB fault matrix (8 components x remove, corrupt, deny, skew, lose response) run with the disable path verified
- [ ] all 15 functional requirements (FR-001..FR-015) and all Success Criteria (SC-001..SC-005) satisfied
- [ ] Test Coverage Map complete: 19 requirement/criterion rows x 5 graph tasks = 95 anchors, none renamed

---

## Out of Scope

- Individual offline journeys (attendance, grades, messaging, timetable) and their screens: each lives in its own feature with its own envelope.
- The native Drift schema and sync engine implementation beyond the envelope/outbox contract.
- Payment provider operations and reconciliation implementation (no provider in the first profile).
- Hosting, domain and key-custody provisioning (LB-28, LB-29, OPS-KEYS-001).
- Artifact and client-contract identity (see [Feature 35](feature-35-surface-contracts.md)); session custody (see [Feature 34](feature-34-session-custody.md)).
- Tenant restriction and entitlement lifecycle (see [Feature 36](feature-36-tenancy-lifecycle.md)).
- Offline boundaries per surface and the native offline journeys (see [Feature 27 — Offline Boundaries per Surface](feature-27-offline-boundaries.md) and [Feature 25 — Native Offline Journeys under One Error Contract](feature-25-native-offline-journeys.md)).
- Offline recovery bounded by country-profile evidence (see [Feature 28 — Offline Recovery Bounded by Country-Profile Evidence](feature-28-offline-recovery.md)).
- Durable idempotency and operation-specific replay (see [Feature 56 — Durable Idempotency and Operation-Specific Replay](feature-56-api-replay.md)).
- Durable jobs, CAS leases and versioned schedules (see [Feature 95 — Durable Jobs, CAS Leases and Versioned Schedules](feature-95-workflow-files-offline-jobs.md)).
- Provider webhook delivery (see [Feature 76 — Provider Webhook Delivery](feature-76-provider-webhook-delivery.md)).

---

## Release Status

| Row | FIRST_SCHOOL_PORTAL_V1 | Status |
|-----|------------------------|--------|
| BP-RELEASE-MANIFEST-001 (control) | Referenced control prerequisite (never enabled) | Required for activation; waiting on TRUST-R1/R2 |
| BP-RELEASE-OPERATIONS-001 (control) | Referenced control prerequisite | Catalogue for list A (46 rows) assigned by LB-09; waiting on ADR-007 acceptance |
| BP-RELEASE-TCB-001 (control) | Referenced control prerequisite | Waiting on LB-10 trust decisions |
| BP-BLUEPRINT-0017-001 (control) | Applies as a boundary: no enabled journey has an offline portion | Offline rows (BP-OFFLINE-PRELOAD/INTENT/PULL/SEND/CONFLICT/REPAIR-001) are Disabled (list C) |
| Native offline journeys | Post-launch | Separate features and a native profile |

**Activation blockers from the register (generated).** 4 of the 4 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer: only for the rows the release profile enables and only through the evidence below; everything else stays honestly disabled.

1. **Specification integrity.** Evidence: the four PRODUCT_SPEC requirements and 19 criteria, ADR-007 sections 1-10 and acceptance criteria RELEASE-AUTH-AC-001..012, BLUEPRINT.md 1.5/2.11, LB-18/J-C23 and the legacy sync controllers. The spec is correct while ADR-007 is accepted as amended and the catalogue stays scoped to the compiled release set.
   - *Falsifiers (evidence that would prove this spec wrong):*
     - A first-profile journey that genuinely needs an offline portion (LB-18 reverses; the envelope contract then applies to it).
     - The release-set dependency closure being larger than assumed, so catalogue effort moves the dates (A2 scoping would be revisited).
     - A boot policy that cannot avoid circular trust with the manifest (the TCB design would be wrong).
     - A client that cannot express its mutation as a generated allowlisted operation record.

2. **Implementation conformance.** The traced chain for every row is requirement -> acceptance criterion -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control:
   - Requirement and criterion: the 19 rows of the Test Coverage Map (D1 `SPEC-CASE requirement-trace` binds each to PRODUCT_SPEC).
   - Decision: the owner decisions and ADRs named in Related and in Blueprint Reconciliation; OPEN items name their owning packet.
   - Implementation boundary: `backend/src/sync/`, `backend/src/offline/`, `backend/src/common/graph-typed-offline-policy-helper.ts`, release-control verdict helpers and their specs in `backend/src/common/` (`release-manifest-validation`, `release-operation-catalogue`, `release-tcb`), control-plane migrations, `apps/flutter/test/offline/` and the Drift outbox (native, when enabled), portal retirement of the generic queue.
   - Independent evidence: the four implementation tasks' anchors (policy helper D2, primitive D3, journey D4, acceptance with mutation and mixed-version cases D5), the canonical backend battery and the mutation proof (revert, fail, restore, pass).
   - Production signal: `operation_gate_denied_total`, `catalogue_unmapped_binding_total`, `manifest_admission_total`, `tcb_fault_total`, `outbox_pending_age_seconds`, `revocation_denied_before_effect_total`.
   - Detect, contain, reverse: Per-operation catalogue state; global emergency disable independent of the key registry; deny-by-default for generic sync; reverse by re-admitting the previous compatible manifest; forward recovery rehearsed past the point of no return.

3. **Completion path.** Critical journeys: manifest admission, direct call to an unlisted route, revoked-then-delayed operation, TCB fault with disable, portal with no service worker or local business data. SLO signals: zero unmapped bindings in the release artifact, zero generic-table writes, 100 percent of revoked delayed operations denied before effect. Observation window: the 28-day controlled-release observation window from S3 (OWNER_DECISIONS_2026-10-07, OWNER-OPS-001), during which the three SLO signals above must hold at zero violations. Owned follow-ups: TRUST-R1/R2, D10 decisions, native envelope values.
   - IMPLEMENTED: every anchor exists and passes in its canonical check; VERIFIED: independent run of the canonical battery with mutation proofs; CODE-CONVERGED: the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H (MASTERPIECE_WORKFLOW); RELEASE-READY and PRODUCTION-COMPLETE: only through the profile receipts, the observation window and the named owner actions - never inferred from tests.
   - Nothing here may be reported FIXED-NOT-LIVE without a named owner action; the owner-action items are listed in Release Status and in Dependencies, Risks & Open Questions.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

## PROVISIONAL 2027-01-01: no writer for the release operation catalogue (J170)

- `release_operation_catalogue` is release authority. No product route or screen writes it until the product owner names who may create a row, the ceremony, retention and the release row. Until then the refusing behaviour stands: nothing writes it.
