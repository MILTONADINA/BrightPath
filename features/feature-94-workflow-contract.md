# Feature: Workflow Transition Contract (atomic outcomes, versioned transitions, fail-closed unknowns)

**Feature ID:** 94
**BrightPath feature:** BPB-WORKFLOW-CONTRACT
**Branch pattern:** `feature/94-workflow-contract`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Every material aggregate publishes one versioned, machine-readable transition contract that the backend, the generated clients and the graph acceptance all derive from; diagrams and examples never become authority, and unknown states, transitions or versions are refused.
**Graph tasks:** PRODUCT-D1-BPB-WORKFLOW-CONTRACT (spec) · PRODUCT-D2..D5-BPB-WORKFLOW-CONTRACT (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): no cross-feature edge; always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): Platform baseline only (NestJS API, DomainException/ErrorCode registry, idempotency interceptor, `ReleaseAdmissionGuard`). This feature is the shared dependency of [feature-93](feature-93-workflow-account-release-recovery.md), [feature-95](feature-95-workflow-files-offline-jobs.md) and [feature-96](feature-96-workflow-identity-enrolment.md); features 89-92 consume its transition discipline.
**Related:** PRODUCT_SPEC `BP-BLUEPRINT-0464-001`, `BP-BLUEPRINT-0465-001`, `BP-BLUEPRINT-0466-001`, `BP-IDENTIFIER-CONTRACT-001`, `BP-ERROR-CONTRACT-001`, `BP-RELEASE-AC-001`; BLUEPRINT.md section 17.1 and 17.13; ADR-007 (proposed: catalogue_operation_id, build-time operation catalogue); ADR-006; OWNER-API-001 (decided: identifier, error and pagination contract for list A); FIRST_SCHOOL_PORTAL_V1 section 3 (control prerequisites referenced, never enabled); `INV-VERIFY-013`.

---

## User Stories

### US-94.1: Admit only atomic approved workflow outcomes
**As a** specification reviewer / engineering lead  
**I want to** have the graph specification admission refuse any workflow diagram or example that names an unapproved actor, threshold, provider, sanction or schedule as if it were an enabled atomic outcome  
**So that** an illustrative happy-path diagram can never smuggle a feature, threshold or actor into a release

**Priority:** P1  
**Independent test:** Feed the admission check a happy-path declaration containing an unapproved actor and an unapproved threshold; it is refused with both gaps named, and an atomic requirement/acceptance row with the same content is the only admitted form  
**Acceptance scenarios:** see ### US-94.1 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-BLUEPRINT-0464-AC-001`

### US-94.2: Publish and enforce a versioned transition contract
**As a** backend engineer and client engineer  
**I want to** a single authoritative transition contract (aggregate, states, transitions, authority, atomicity, effects, correction, recovery, signals) that NestJS enforces and the generated TypeScript and Dart clients and graph acceptance derive from  
**So that** a transition removed from the contract is refused identically at the server, in every generated client and in acceptance, with no second source of truth

**Priority:** P1  
**Independent test:** Delete one transition entry from the contract fixture; the handler returns the typed refusal, the generated client no longer exposes the call, and the acceptance case for it fails until the entry returns  
**Acceptance scenarios:** see ### US-94.2 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-BLUEPRINT-0465-AC-001`

### US-94.3: Reject unknown state, transition or version
**As a** platform security reviewer  
**I want to** unknown or stale state, transition and version values to fail closed on the server, and any client-only diagram or generated model to be incapable of creating authority  
**So that** a timestamp, boolean, status label or edited diagram never substitutes for a transition record

**Priority:** P1  
**Independent test:** Send an unknown transition id and a never-published version against a valid aggregate, then edit the client-side diagram; the server rejects both and the generated model still reflects only the published contract  
**Acceptance scenarios:** see ### US-94.3 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-BLUEPRINT-0466-AC-001`

---

## Requirements

### Functional Requirements

- **FR-001** (`BP-BLUEPRINT-0464-001`): The specification admission MUST treat a workflow only as an executable contract owned by an approved atomic Product Specification requirement/acceptance row; a happy-path diagram, candidate row or example MUST NOT create an enabled outcome, actor, threshold, provider, sanction or schedule.
- **FR-002** (`BP-BLUEPRINT-0464-001`): When a declaration contains an actor, threshold, provider, sanction or schedule that no approved row names, admission MUST refuse it, MUST name each unapproved element, and MUST NOT mark the outcome enabled in any profile (`BP-RELEASE-AC-001`: no reachable success path for a disabled row).
- **FR-003** (`BP-BLUEPRINT-0464-001`): Once ADR-007 is accepted and its manifest enforcer exists, the valid signed profile decision MUST be an additional admission condition; until then the signed decision is documented as absent and MUST NOT be simulated by a flag, plan string or role label.
- **FR-004** (`BP-BLUEPRINT-0465-001`): Every material aggregate and effect MUST publish, as one versioned machine-readable record, stable aggregate/operation/transition ids; explicit states (draft/local, pending, committed, rejected, conflicted, indeterminate, superseded/withdrawn, recovery where applicable); per-transition actor/capability, tenant/leaf-school/resource/purpose, profile/entitlement/elevation and separation-of-duty conditions; validated command and authoritative base/dependency/policy versions.
- **FR-005** (`BP-BLUEPRINT-0465-001`): Each contract entry MUST also state invariants, transaction boundary, durable audit/outbox behaviour, external side effects with `ZERO_OR_ONE`/`NONE`/bounded cardinality (OWNER-API-001), idempotency/replay/concurrency/timeout/partial-failure semantics, notice, correction/appeal, cancellation, rollback or forward recovery, retention, and production signals with owner and runbook.
- **FR-006** (`BP-BLUEPRINT-0465-001`): The transition contract MUST be the single input from which (a) the NestJS handler guard, (b) the OpenAPI document and generated TypeScript/Dart clients, and (c) the graph acceptance cases are derived; removing an entry MUST make all three refuse that transition and the openapi-freshness gate MUST fail on any divergence.
- **FR-007** (`BP-BLUEPRINT-0466-001`): The server MUST reject, fail closed, an unknown state, an unknown transition id, an unknown or never-published contract version, and a stale authoritative base version, using the typed error envelope; it MUST NOT infer a transition from a timestamp, boolean or status label.
- **FR-008** (`BP-BLUEPRINT-0466-001`): Implementation diagrams and generated client models MUST be derived artifacts; a mutated client-only diagram or edited generated model MUST NOT change what the server accepts, and the generated-client freshness/conformance checks MUST detect a hand-edited model.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0464-001`, `BP-BLUEPRINT-0465-001`, `BP-BLUEPRINT-0466-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- Platform-wide prerequisite for features 93, 95 and 96; no school-visible journey is added by this feature, so it is not on any FIRST_SCHOOL_PORTAL_V1 list A row. It is a control prerequisite (`CONTROL_PREREQUISITE`) whose evidence other rows cite.
- The contract format is TypeScript-first under `backend/src/common/` (the D3 declared write ceiling), exported as JSON for the graph and the OpenAPI extraction; exact file names are an implementation choice recorded in the PR and in the API reference.
- ADR-007 remains PROPOSED; its catalogue, manifest and signed-decision layers are referenced, not implemented here. `catalogue_operation_id` is used as already defined (immutable operation type) and is never accepted from a client.
- The existing `ErrorCode` registry (`DOMAIN.CATEGORY.SPECIFIC`) and the typed error envelope decided in OWNER-API-001 are extended, not replaced.
- Examples in BLUEPRINT.md (40/80-hour, 50/50, KES 500, 4.0, 3-6 months, daily/weekly clock times) are explicitly non-normative here and in every dependent feature.

## Edge Cases

- A diagram that names an approved actor but an unapproved threshold is still refused; partial approval does not admit the outcome.
- Two contract entries with the same transition id, or an entry whose `from_state` or `to_state` is not declared in the aggregate, fail the build and startup (no silent merge).
- A transition present in the contract but missing a declared handler binding (or a handler with no contract entry) is an orphan: the controller-contract invariant spec fails.
- A client sends a syntactically valid but never-published contract version, or a version from a different aggregate: reject with the same generic code, never echo the internal state graph.
- Same `idempotency_key` replayed with a different semantic-request digest after a contract revision: treat as a conflict, not a replay, and return the original result only for the original digest.
- Contract revision while a long-running aggregate is mid-flight: the aggregate pins the contract version it entered under; a new version applies only through an explicit migration transition.
- A generated client built from a stale contract calls a removed transition: the server answers the typed unknown-transition refusal, never a 404 that could be mistaken for a missing resource.

## Success Criteria

- **SC-001**: Every transition of every aggregate shipped in a release profile has exactly one contract entry, one handler binding and at least one acceptance anchor; the build fails otherwise.
- **SC-002**: Removing any single contract entry fails the backend guard test, the generated-client freshness/conformance check and the graph acceptance for that transition (mutation drill, recorded).
- **SC-003**: Zero endpoints accept a client-supplied `catalogue_operation_id`, transition id or contract version as authority; verified by the controller-contract invariant spec.
- **SC-004**: The three ACs of this feature have D2, D3, D4 and D5 anchors passing under the canonical backend verification with the 99/99/99/81 coverage gate unchanged.

---

## Data Ownership & Isolation

The contract itself is not tenant data, but every transition it describes is. The contract MUST carry the scope predicate so the guard cannot run a transition without the tenant plus leaf-school/resource predicate (CLAUDE.md rule 8; ADR-006). The contract grants no authority: role labels, rank and wildcards never create it (CLAUDE.md rule 10).

| Rule | Requirement |
|------|-------------|
| **Scope predicate per transition** | Each contract entry names the tenant, leaf-school and resource predicate and the capability; a transition with no predicate is invalid at build time (`BP-BLUEPRINT-0465-001`). |
| **No caller-selected authority** | Operation type, transition id, contract version and profile are server-derived from the handler binding; request fields and headers only carry `intent_id`, `idempotency_key` and the authoritative `base_version` (`BP-BLUEPRINT-0466-001`). |
| **Denial logging** | Unknown-transition and stale-version refusals are logged as authorization-class denials without protected identifiers or payloads (CLAUDE.md rule 8). |
| **Control-plane exception** | Cross-tenant control-plane transitions (tenant provision, restrict) are a closed catalogue class with server-derived scope and independent review; they are not a loophole for an omitted predicate. |
| **Prisma bypasses RLS** | The guard cannot rely on RLS; the contract-driven guard test includes a wrong-tenant and wrong-school case for each mutating transition class. |

## Key Entities

- **TransitionContract**: versioned document: `contract_version`, `aggregates[]`, content digest; published once per build and referenced by handlers, OpenAPI extraction and graph acceptance.
- **AggregateDefinition**: `aggregate_id`, states (closed enum), terminal states, invariants, retention class.
- **TransitionEntry**: `transition_id`, `catalogue_operation_id`, `from_state`, `to_state`, capability, scope predicate kind, separation-of-duty rule, command DTO name, base/dependency/policy version rule, transaction boundary, audit/outbox, effect cardinality, idempotency/concurrency/partial-failure policy, correction/appeal, recovery, signals.
- **AtomicOutcomeAdmission**: result of the admission check for one declaration: `admitted`, `refused`, with the list of unapproved elements (actor, threshold, provider, sanction, schedule) and the owning requirement/acceptance row.
- **TransitionRecord**: durable per-aggregate fact: aggregate id, transition id, contract version, base version, resulting version, `intent_id`, actor, reason; never a bare status column.

---

## API Requirements

No school-visible business endpoint is added. The contract is enforced on every existing and future mutating route through a shared guard/interceptor, and surfaced to clients only through the generated OpenAPI/SDK projection. Identifiers follow OWNER-API-001 / ADR-007 section 1: `catalogue_operation_id`, `intent_id`, `request_id`, `idempotency_key`, `effect_id`.

| Method | Endpoint | Auth / predicate | DTO and response | Errors, idempotency, limits |
|--------|----------|------------------|------------------|-----------------------------|
| `POST`/`PUT`/`PATCH`/`DELETE` | every catalogued mutating route (bound to one `TransitionEntry`) | Authenticated principal; tenant + leaf-school + resource predicate from the entry; capability from the entry | Request DTO (class-validator) carries `intent_id`, `idempotency_key` header and `base_version`; response carries the new aggregate version and server-issued `effect_id` | `WORKFLOW.TRANSITION.UNKNOWN`, `WORKFLOW.STATE.UNKNOWN`, `WORKFLOW.VERSION.UNKNOWN`, `WORKFLOW.VERSION.STALE`, `WORKFLOW.TRANSITION.NOT_ALLOWED` (status per the mapping below); idempotent by key + semantic digest; throttled by the route's own named throttle keyed on verified principal plus tenant (SECURITY_SPEC 1.2), counters in the shared `PostgresThrottlerStorage`, fail closed when the store is unavailable |
| `GET` | every catalogued read (effect cardinality `NONE`) | Same predicate; reads never advance an aggregate | Paged envelope, at most 100 rows; a total claiming completeness binds to one stable snapshot (OWNER-API-001) | Typed error envelope; no transition ids echoed on denial |
| `GET` | `/health` and readiness probes only | Marked with `RELEASE_AUTHORITY_PROBE_KEY` | Tenant-data-free | Only routes reachable under `ReleaseAdmissionGuard` in a production-like runtime |

**Error envelope additions** (extend `backend/src/common/errors/error-codes.ts` and its `ERROR_STATUS_MAP`, following the existing convention of 409 for conflicts and 422 for semantically invalid requests): `WORKFLOW.TRANSITION.UNKNOWN` 422, `WORKFLOW.STATE.UNKNOWN` 422, `WORKFLOW.VERSION.UNKNOWN` 422, `WORKFLOW.VERSION.STALE` 409, `WORKFLOW.TRANSITION.NOT_ALLOWED` 409 (the aggregate's current state does not permit the transition). A missing capability or scope stays the platform's existing 403/404 behaviour and is never reported as a `WORKFLOW.*` code. A test asserts every `WORKFLOW.*` code has exactly this status in the map. Each carries retry/reconcile instructions per OWNER-API-001; none leaks the state graph.
**Build-time rules:** missing, duplicate, unrecognised, cyclic, family-only or orphan contract metadata fails the production build and startup (ADR-007 section 3). A globally unreleased candidate is absent from deployable controllers and from OpenAPI/SDK discovery.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

**Portal / native:** this feature adds no screen. It constrains every screen of other features: a control for a transition absent from the profile-enabled contract MUST be absent from navigation and discovery, and a direct call MUST be denied at the server (`BP-RELEASE-AC-001`).
**Generated clients:** `packages/shared` (TypeScript) and `packages/dart-sdk` (Dart) expose only published transitions; their freshness gates (`openapi-freshness`, contract surface checks) are part of the Definition of Done. A client states for a refused transition: generic, retryable-or-not, with the typed code; states: loading, error, denied, conflict, stale-version (reload and retry).
**Documentation surface:** transition diagrams are generated from the contract (never hand-drawn as authority) and rendered in `docs/` from the same JSON export; the generator output carries the contract digest.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

`transition_records` (proposed, tenant-scoped transactional table): `id uuid pk`, `tenant_id uuid not null`, `organization_id uuid not null` (the ADR-006 leaf school), `aggregate_type text`, `aggregate_id uuid`, `transition_id text`, `contract_version text`, `base_version bigint`, `result_version bigint`, `intent_id uuid`, `actor_principal_id uuid`, `reason text null`, `created_at timestamptz`. Unique `(tenant_id, aggregate_type, aggregate_id, result_version)` and unique `(tenant_id, intent_id, transition_id)` so replay returns the same record; append-only (an UPDATE/DELETE trigger raises; correction is a new transition); RLS enabled with tenant- and school-scoped SELECT policies for non-bypass roles and no client INSERT/UPDATE/DELETE grant; migration `supabase/migrations/YYYYMMDDHHMMSS_transition_records.sql`; reversible.
No table stores the contract itself; the contract is code plus a content-addressed JSON export bound into the build artifact manifest (ADR-007 section 3).
Existing aggregates adopt `transition_records` incrementally; an aggregate without an entry stays unreleased (disabled) rather than falling back to a mutable `status` column.

---

## Security, Privacy & Offline

**Threats:** transition spoofing through request fields, client-edited diagrams, stale generated clients, replay with changed payload, unknown-version probing, and prototype modules reachable in production. **Controls:** server-derived operation binding, fail-closed unknowns, digest-bound idempotency, openapi-freshness gate, `ReleaseAdmissionGuard` blanket containment until per-operation authority exists (INV-AUTHZ-028).
**PII classes:** `transition_records` hold actor principal ids and optional reasons; reasons are bounded text, never copied into logs; audit events: `workflow.transition.committed`, `.refused`, `.conflicted` with ids only.
**Offline:** online-only for the contract itself. Native clients retain intent against a pinned contract version and replay only allowlisted generated operations (CLAUDE.md rule 6); an intent recorded under a superseded contract version is surfaced as conflicted, never silently replayed under new rules. FIRST_SCHOOL_PORTAL_V1 is online-only with no offline portion.
**Operational signals:** counters for refused-unknown-transition, stale-version, aggregate-state-age and indeterminate reconciliation (without identifiers) feed `BP-OPS-SIGNAL-001`; thresholds and runbook owner are named per transition in the contract entry.

---

## Non-Functional Requirements

Budgets and thresholds below are targets to be measured and versioned as profile evidence (CLAUDE.md rule 7); none is an invented guarantee. Reference device: a current, obtainable low-end Android phone (2-3 GB RAM) over a constrained 3G-class network for every phone-reachable journey; desktop budgets are measured on the portal in current Chrome/Edge.

- **Latency:** contract lookup is an in-memory map built at boot; guard overhead per mutating request is a measured target recorded as profile evidence (no invented p95 value); a refusal path (`WORKFLOW.*`) performs no database write.
- **Payload budget:** the contract JSON is a build/CI artifact and docs input; it is never shipped to the portal or to Flutter at runtime, so it adds zero bytes to the phone data budget. Generated clients carry only enabled operations.
- **Scale:** one `TransitionEntry` per catalogued mutating operation; `transition_records` grows with committed transitions per tenant, indexed by `(tenant_id, aggregate_type, aggregate_id)`; retention follows the aggregate's data class (immutable money/academic/audit history is never truncated).
- **Availability / RPO-RTO:** no new runtime dependency (no external service). A contract failure at boot fails closed (service refuses to start), which is a deployment-time failure caught by the canonical backend verification, not a runtime outage; RPO is that of the primary database (Supabase) as set by OWNER-OPS-001. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent.
- **Localisation:** machine codes (`WORKFLOW.*`) are locale-free; user-facing text is mapped client-side per locale (release profile: English only for FIRST_SCHOOL_PORTAL_V1); the contract defines no calendar, currency or clock value.
- **Accessibility:** n/a for the contract; error states rendered by clients must meet WCAG 2.2 AA (programmatic error text, no colour-only state).

---

## Observability & Operations

- **Logs:** structured, redacted: `aggregate_type`, `transition_id`, `contract_version`, `outcome` (`committed|refused|conflicted|indeterminate`), `request_id`; never payload bodies, names or contact data (CLAUDE.md rule 8; `pii-mask.util`).
- **Metrics:** `workflow_transition_total{aggregate,transition,outcome}`, `workflow_refusal_unknown_total`, `workflow_aggregate_state_age_seconds`, `workflow_indeterminate_open`; traces carry the transition id as a span attribute.
- **Alerts / SLO:** a sustained unknown-transition refusal rate after a release indicates stale clients or a contract/client divergence and pages the on-call owner named in the entry; thresholds come from measurement, not this spec (OWNER-OPS-001 targets).
- **Audit events:** `workflow.transition.committed|refused|conflicted|indeterminate` written in the same transaction as the transition (`BP-AUDIT-ATOMICITY-001`).
- **Runbook:** "contract/client divergence" (regenerate clients, run freshness gate), "unknown-transition spike" (check client versions, force-update policy is disabled until an accepted app-support policy exists) and "indeterminate transition" (reconcile by `intent_id`).
- **Support tooling:** an operator can look up a `transition_records` row by `intent_id` within their authorized scope; no cross-tenant search for school staff (control-plane facts only for the operator, LB-06-F09).

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Idempotency / reconciliation and recovery |
|---------|-----------|------------------------|--------------------------------------------|
| Network loss mid-request | Client timeout; no response | Request shows "not confirmed"; the user can retry | Retry with the same `intent_id` and `idempotency_key` returns the original `TransitionRecord` or reconciles to the one effect; never a second transition |
| Lost response after commit | Server committed; client has no ack | Client queries by `intent_id` and shows the committed state | Replay returns the same version and `effect_id` (`BP-BLUEPRINT-0465-001`); duplicate sync/out-of-order returns same version or explicit conflict |
| Concurrent edit / stale base | Authoritative `base_version` mismatch | Reload-and-retry message with the typed `WORKFLOW.VERSION.STALE` | No write; the caller re-reads and re-submits against the new version; no "server wins" silent overwrite |
| Unknown or removed transition from a stale client | Guard finds no contract entry | Generic "this action is no longer available" (`WORKFLOW.TRANSITION.UNKNOWN`) | No state change; spike metric alerts; client regeneration through the pinned scripts |
| Crash after business commit, before outbox/job insert | Reconciler finds committed transition without outbox row | None for the user; ops signal | Transition and outbox/job rows commit in one transaction, so this state cannot exist; if observed, treated as a defect and contained by disabling the operation |
| Revoked authority mid-flow | Guard re-checks capability, scope and entitlement at commit | Denied with generic message; draft retained if the profile allows | Authority is re-evaluated at the effect, not at page load; audit denial without identifiers |
| Provider outage on an external-effect transition | Effect worker timeout | State shows `indeterminate` with next-check time | Reconcile via effect id; never claim success from a timeout; manual recovery path named in the entry |

---

## Rollout, Migration & Feature Flags

- **Release-profile gating:** the contract is part of the build, not a runtime feature. No operation becomes reachable because a contract entry exists; reachability still requires an approved profile and (after ADR-007) a signed decision. Until then `ReleaseAdmissionGuard` returns `503 RELEASE_AUTHORITY_UNAVAILABLE` in production-like runtimes.
- **Migration order (expand/contract):** (1) add `WORKFLOW.*` codes and the contract type; (2) create `transition_records` (expand, additive, RLS on); (3) adopt aggregate by aggregate behind the contract guard in report-only mode; (4) switch to enforcing per aggregate once its anchors pass; (5) contract (drop mutable status writers) only after a release with no regression. Each migration is reversible.
- **Data import:** none. Existing rows keep their current columns; the first transition on an existing aggregate writes a baseline `TransitionRecord` that references the legacy state explicitly.
- **Flag / kill-switch:** per-aggregate enforcement can fall back to report-only through server configuration only (never a client flag or plan string, `BP-BLUEPRINT-0488-001`); the fallback is itself audited and expires.
- **Rollback:** application rollback is safe because `transition_records` is additive; forward recovery covers a bad contract revision by re-publishing the previous contract version, which aggregates pinned to it continue to honour.

---

## Dependencies, Risks & Open Questions

- **Upstream:** NestJS `ErrorCode` registry, idempotency interceptor, `ReleaseAdmissionGuard`, OpenAPI export and the pinned client generators. **Downstream:** features 93, 95, 96 and every domain feature that adopts transitions.
- **Risk: contract drift from code** - mitigated by orphan/duplicate detection at build and by deriving OpenAPI and clients from the contract. **Risk: over-broad contract blocks delivery** - mitigated by adopting aggregate by aggregate in report-only mode first. **Risk: contract mistaken for authority** - mitigated by FR-001/002 and the admission anchors.
- **Risk: god-file caps** (service <= 200 lines, controller <= 150) - the guard, registry and exporter are separate helper files.
- **OPEN question 1:** contract serialization format and location (TypeScript const vs generated JSON) - owner: engineering lead, due before D3 starts; decision recorded in the PR and ADR addendum.
- **OPEN question 2:** whether `WORKFLOW.*` codes join the LB-11 error registry skeleton or ship earlier - owner: LB-11 lane; decision id OWNER-API-001 (DECIDED for list A; extension to non-list-A operations is not decided).

- **Write boundary (DECIDED 2026-10-09: STRUCT-CATALOGUE-REBIND for the shared paths; the module and test paths named here are not yet enumerated in STRUCT-MODULE-PATH-WIDEN and need the same per-feature GRAPH-TASKS edit before the owning task starts; executed as governed GRAPH-TASKS edits, not yet landed):** the declared D3-D5 write ceilings of this feature cover only `backend/src/common` (114 files for D3/D4, 47 for D5), plus the D2/D5 spec files named in `new_paths`. No task in `PRODUCT_DEVELOPMENT_TASKS.json` or `PRODUCT_TASK_BOUNDARIES.json` lists `supabase/migrations/**` or `backend/prisma/schema.prisma`, and generated contract files are tracked separately (`GENERATED_CONTRACT_PATHS.json`). The tables, columns and routes proposed in this spec (`transition_records`, the contract registry and exporter, `WORKFLOW.*` codes) therefore cannot be delivered inside the current boundary. Before D3 starts the engineering lead must either widen the ceiling or add a migration task for this feature, or reduce the data model to what the ceiling permits. Owner: engineering lead (graph lane); no owner-decision id exists (this is a boundary revision, not a queue item).

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-11** (DECIDED). Error/identifier registry freeze and final typed code names (25 Q1, 41 c, 51 Q1, 54 Q2, 55 Q3, 56 Q2, 94 Q2). **Decided value:** Freeze the LB-11 registry skeleton at TRUST-R1 (2026-10-30) for list A operations: one registry in backend/src/common/errors/error-codes.ts, DOMAIN.CATEGORY.SPECIFIC names, statuses only from ERROR_STATUS_MAP, VALIDATION.FIELD_REQUIRED and VALIDATION.FIELD_INVALID reused, each entry with retryability and a reconcile instruction. Every SCREAMING_SNAKE or two-part code in a feature spec is a working label that feature 53 registers in that form when the operation is admitted; WORKFLOW.* codes (94) join the same registry, not a second one. Envelope field names follow API_DESIGN_SPEC identifiers (catalogue_operation_id, intent_id, request_id, idempotency_key, effect_id). Generated TypeScript and Dart projections are the only client source.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **O-94-1** (DECIDED). Workflow contract serialization format and location. **Decided value:** A TypeScript const in backend/src/common is the single source; a generated JSON export (freshness-gated like openapi.json) feeds OpenAPI and the client generators; decision recorded in the PR and ADR addendum.
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

| Layer | Scope for this feature | Where | Gate |
|-------|------------------------|-------|------|
| Unit (pure policy) | decision functions for every AC, no I/O | `backend/src/common/graph-workflow-contract-policy-helper.spec.ts` | JEST via canonical backend battery |
| Service / integration | domain behaviour, concurrency, scope predicates; real PostgreSQL for compare-and-set, uniqueness and Serializable cases (existing `*.integration.spec.ts` pattern) | D3 spec files named in the Test Coverage Map | canonical backend battery (Docker), coverage 99/99/99/81 (lines/stmts/funcs/branches) |
| Contract | DTO bounds, OpenAPI document, generated TypeScript (`packages/shared`) and Dart (`packages/dart-sdk`) clients | DTO specs, `backend/openapi.json`, SDK contract checks | CI `openapi-freshness` (`cd backend && npm run swagger:export`), `scripts/check-openapi-freshness.mjs` |
| Surface (portal / native) | screens and states, denied/empty/error/offline, accessibility | D4 anchors (Vitest `pnpm --filter @brightpath/portal test`; Playwright where named; Flutter `cd apps/flutter && FLUTTER_SUPPRESS_ANALYTICS=true flutter test`) | portal and Flutter suites |
| Acceptance | every PRODUCT_SPEC acceptance criterion as one scenario | `backend/src/common/graph-workflow-contract-acceptance.spec.ts` | graph D5 completion |
| Load / performance | list and batch endpoints at the profile limits on a constrained network profile | `k6/` and `load-tests/` scripts | calibrated by LB-33 / LB-34, not invented here |
| Security | wrong tenant / school / resource, stale or revoked authority, role-label-only claims, replay with changed payload, PII-in-logs scan | negative cases inside the D3/D4/D5 specs | `INV-AUTHZ-*` and `INV-VERIFY-*` clauses; semgrep ratchet |

**Mandatory gates before any "fixed" claim:** `docker info` first (a dead daemon gives a false green), then `node scripts/canonical-backend-verification.mjs run` and, immediately before reporting, `node scripts/canonical-backend-verification.mjs check`; `bash scripts/ci-local-gates.sh` (includes the `tsc` gate, which matters because ts-jest is transpile-only); lint with zero warnings; god-file caps (service <= 200, controller <= 150, portal src <= 300, flutter lib <= 200 lines); `bash scripts/semgrep-invariants-ratchet.sh` (count may not exceed `.semgrep-baseline`); `node scripts/check-migration-only-ddl.mjs` for migrations; the mutation proof (revert, watch fail, restore, watch pass) is the conformance proof for each controlling guard.

---

## DevSecOps & Supply Chain

**STRIDE (per operation family):**

| Threat | Scenario | Control |
|--------|----------|---------|
| Spoofing | client supplies a transition id, contract version or operation type to impersonate another operation | server derives operation from handler binding; request fields never select it; unknown values fail closed |
| Tampering | edited generated client or diagram adds a transition; changed contract file in a PR | contract digest in the artifact manifest, openapi-freshness gate, orphan/duplicate detection at build |
| Repudiation | a transition cannot be attributed | `TransitionRecord` with actor, intent, contract version written in the same transaction as audit |
| Information disclosure | refusal reveals the state graph or another tenant's ids | generic `WORKFLOW.*` codes; denial logging without identifiers |
| Denial of service | floods of unknown-transition calls | throttling per tenant/IP; cheap in-memory lookup; refusal path performs no DB write |
| Elevation of privilege | role label or flag substitutes for a transition record | authority is capability + scope per entry; role rank never grants (CLAUDE.md rule 10) |

**OWASP mapping:** OWASP API Top 10 2023: API1 BOLA (scope predicate per entry), API3 property-level authorization (DTO whitelist), API5 function-level authorization (operation binding), API6 sensitive business flows (idempotency), API9 improper inventory (catalogue completeness, orphan detection). ASVS V4 access control, V5 validation, V8 data protection (log redaction), V13 API security.

- **SAST/DAST:** new invariants go into `.claude/semgrep/brightpath-invariants.yml` (never a one-off script) and are held by the ratchet; the PreToolUse guards (`god-files-guard`, `guard-invariants`, `guard-dangerous-bash`) are not bypassed; any DAST pass uses the authorized pentest profile against a local/non-production target only.
- **Secrets:** none in code, tests or fixtures; keys, cron secret, mail and provider credentials live in environment/secret stores with rotation per OPS-KEYS-001; test fixtures use synthetic values; logs and audit rows carry ids, never secrets.
- **Dependencies:** no new runtime dependency is expected; if one is proposed it needs licence review, maintenance status, CVE check, exact pinned version and lockfile update (pnpm / backend lockfile) before merge.
- **SBOM / signed release:** no change to the SBOM shape expected; any new package, migration or generated artifact enters the artifact manifest (ADR-007) and the build provenance; hand-edited generated files fail the freshness gates.
- **Least privilege:** workers and controllers use the narrowest service role and explicit tenant/school predicates; browser roles have no table grants on the new tables; control-plane operations are operator-only with no school-content capability.

---

## Code Quality & Consistency

- **Layering:** controller (thin, DTO-validated, Swagger-decorated) -> service (<= 200 lines) -> helper/guard (uncapped, single responsibility); errors only through `DomainException` / the registered `ErrorCode` set and the typed envelope; no ad-hoc `HttpException` strings.
- **Reuse (named):** `DomainException` and `ErrorCode`/`ERROR_STATUS_MAP` (`backend/src/common/errors`), `IdempotencyInterceptor` and `idempotency-fingerprint.helper`, `ReleaseAdmissionGuard`, `HttpExceptionFilter`, `controller-contract-invariants.spec.ts`, `organization-scope.helper`, `natural-key-lock.helper`; the contract registry and exporter are new helper files, not additions to existing god files.
- **Naming:** snake_case tables/columns (Prisma/PostgreSQL), kebab-case files, `*.helper.ts` / `*-guard.ts` for extracted logic, spec files beside the unit; operation ids follow the catalogue convention assigned by LB-09.
- **Generated code:** `apps/portal/src/integrations/supabase/types.ts`, `client.ts`, `supabase/config.toml` and generated OpenAPI clients are never hand-edited; regenerate through the pinned scripts and review the whole diff.
- **Consistency with siblings:** same idempotency, pagination (<= 100), error-envelope and audit-in-transaction patterns as the neighbouring features listed under Depends on; any intentional divergence is recorded in the PR.

---

## UX Content, Design System & Accessibility

- **Design system:** MUI v7 with `sx`/`styled()` on web (no Tailwind, no other UI kit); Material 3 / Cupertino on native; shared tokens (spacing, colour, typography) from the existing theme; no new colour used as the only carrier of meaning.
- **Information architecture:** no new navigation; clients derive visible controls from the enabled-operation projection of the contract, so a removed transition removes the control (and its deep link) rather than showing a disabled one.
- **Copy for refusals:** "This action is no longer available." (unknown transition), "This record changed. Reload and try again." (stale version), "You do not have permission for this action." (not allowed); none names the internal state or id.
- **Microcopy rules:** plain language, say what happened and what to do next, no internal ids or stack text, no blame; error text maps from the registered error code; destructive actions state their consequence before confirm.
- **Localisation / RTL:** strings externalised; English only in FIRST_SCHOOL_PORTAL_V1; layout uses logical properties so right-to-left scripts and long, multi-part names do not break; dates, numbers and currency formatted per locale from exact values.
- **Responsive / low bandwidth:** works at phone width with a 16px gutter and no horizontal page scroll; lists paged (<= 100); no large images; skeletons instead of spinners that block; data cost per screen measured on the reference constrained network.
- **WCAG 2.2 AA checks and how tested:** keyboard-only path through every action (Playwright/Vitest user-event), visible focus, focus return after dialogs, programmatic names and roles for icon buttons, status/error announced via live regions, contrast >= 4.5:1 text and 3:1 UI, touch targets >= 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception), no motion-only cues; automated axe pass in the component tests plus a manual screen-reader pass recorded in the PR.

---

## Compliance & Data Governance

- **Data classes:** `transition_records` hold principal ids and bounded reasons only (internal operational data, not special-category); no learner content is copied into them.
- **Minimisation / retention:** reasons are bounded text; records follow the retention class of the aggregate they belong to; immutable money/academic/audit history is never truncated.
- **Subject access / erasure:** records are keyed by principal id and aggregate id so a rights case can inventory them; erasure follows the LB-08 matrix and legal holds, never "delete all".
- **Cross-border / processors:** no new processor; the contract JSON contains no personal data.
- **Cross-links:** legal matrix, minimum fields, lawful basis, DPO duties and retention are decided in LB-08 (OWNER-LEGAL-001) and are not invented here; telemetry limits follow LB-26; exports and data return follow OWNER-EXPORT-001 and the LB-06-F12 increment. Nothing in this feature claims legal compliance in any country (CLAUDE.md rule 7); the release profile names the one country and jurisdiction it supports.

---

## Documentation & Support

- **API documentation:** Swagger decorators on every endpoint, regenerated `backend/openapi.json`, request/response examples with exact-money strings and error codes; living reference files listed under Agent implementation request.
- **Developer docs:** `docs/architecture/` section describing the contract format, how to add a transition, how clients are generated, and the mutation drill procedure; the transition diagram is generated from the contract.
- **Runbooks:** contract/client divergence, unknown-transition spike, indeterminate transition (see Observability & Operations).
- **Release notes / training / support:** a release-note entry per profile enablement; a one-page staff guide per enabled screen; support routes follow the OWNER-OPS-001 on-call decision (solo, school hours); runbook links are added to `docs/LAUNCH_RUNBOOK.md` when a runbook above is new.

---

## Blueprint Reconciliation

BLUEPRINT.md chapter 17 ("Workflow & State-Machine Contract") is the source. Its spans are NORMATIVE inputs reconciled through `BLUEPRINT_RECONCILIATION` candidates BP-CAND-0464/0465/0466; the requirement rows are `APPROVED_REQUIREMENT` in the full-scope proposal but the profile is `FULL_SCOPE_PROPOSAL_UNAPPROVED` and every `BP_GLOBAL_AC_001..012` cell is still unresolved, so nothing here activates in FIRST_SCHOOL_PORTAL_V1.

### Blueprint spans behind this feature

| Requirement | Register profile / source class | Candidate | Span | BLUEPRINT.md lines | Class |
|-------------|-------------------------------|-----------|------|--------------------|-------|
| `BP-BLUEPRINT-0464-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0464` | `BP-SPAN-0731` | 3749-3757 | NORMATIVE |
| `BP-BLUEPRINT-0465-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0465` | `BP-SPAN-0733` | 3759-3775 | NORMATIVE |
| `BP-BLUEPRINT-0466-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0466` | `BP-SPAN-0734` | 3775-3780 | NORMATIVE |

### Contradictions and resolutions

| # | BLUEPRINT.md says | Conflicts with | Resolution |
|---|-------------------|----------------|------------|
| BR-01 | 3749-3757: "Once proposed ADR-007 is accepted and its manifest enforcer exists, its valid signed decision is an additional condition." | ADR-007 status PROPOSED; no manifest enforcer; `ReleaseAdmissionGuard` is blanket containment only | Resolved as sequencing: admission here does not depend on ADR-007 acceptance; the signed-decision condition is recorded as a documented future gate. OPEN item: ADR-007 acceptance and trust decisions LB-10 (owner decisions LB-10-D10-1..9, ADR-007-A1..A7, status per OWNER_DECISIONS_2026-10-07.md). |
| BR-02 | 3759-3775: contract must include "production signals, thresholds, owner and runbook" per transition | FIRST_SCHOOL_PORTAL_V1 section 3 keeps `BP-OPS-TELEMETRY-001` and `BP-OPS-SIGNAL-001` as referenced controls with thresholds from measurement (LB-26, OWNER-OPS-001) | Resolved: the contract entry carries the field but thresholds stay `PENDING_MEASUREMENT` until OWNER-OPS-001 targets exist; the field being present and non-empty owner/runbook is enforced, the numeric value is not invented. |
| BR-03 | 3775-3780: "An implementation diagram and generated clients derive from the same contract" | CLAUDE.md rule 10 and rule 4: generated clients are replaced only by pinned generation scripts; hand-edits forbidden | Consistent: this feature adds the contract as the generation input; no contradiction. Freshness gate `openapi-freshness` is the enforcement. |
| BR-04 | 3749-3757: "the current rows are candidates, not authority" | PRODUCT_REQUIREMENT_REGISTER lists these rows as `APPROVED_REQUIREMENT` but `PILOT_TEMPLATE_UNAPPROVED`/`FULL_SCOPE_PROPOSAL_UNAPPROVED` | Consistent: `APPROVED_REQUIREMENT` is a preparer label; D6/OWNER-DOC-001 receipts (PROFILE-R1, PROFILE-R2) are what make a subset authoritative. OPEN decision id: OWNER-DOC-001 (receipts R1/R2 unsigned). |

**Code-vs-spec delta (verified in the live repo):** `backend/src/common/controller-contract-invariants.spec.ts` already checks controller-level invariants and `backend/src/common/interceptors/idempotency.interceptor.ts` already fingerprints request and principal; there is no machine-readable transition contract, no `transition_records` table and no `WORKFLOW.*` error codes yet. Existing aggregates (for example `attachment_placements.status`, `competency_assessments.overall_result`) still use mutable status columns; adopting the contract on them is owned by the dependent features, not here.

---

## Acceptance Criteria (Gherkin)

### US-94.1 — Admit only atomic approved workflow outcomes

#### Scenario: Happy-path diagram with an unapproved actor or threshold is refused (`BP-BLUEPRINT-0464-AC-001`, requirement `BP-BLUEPRINT-0464-001`)
*   **Given** a workflow declaration drawn as a happy-path diagram that names an actor and a threshold no approved atomic requirement/acceptance row contains
*   **When** graph specification admission evaluates the declaration
*   **Then** admission refuses to treat it as an enabled atomic outcome
*   **And** the refusal lists each unapproved element (actor, threshold) and the missing owning row
*   **And** no operation, route, job or navigation entry for the outcome is created in any profile

#### Scenario: The same content as an approved atomic row is admitted only through that row (`BP-BLUEPRINT-0464-AC-001`, requirement `BP-BLUEPRINT-0464-001`)
*   **Given** an `APPROVED_REQUIREMENT` atomic row with its acceptance criterion names the same actor and threshold
*   **When** admission evaluates the declaration bound to that row
*   **Then** the outcome is admitted as specification only
*   **And** it remains disabled until a profile enables it and, once ADR-007 is accepted, a valid signed decision exists

---

### US-94.2 — Publish and enforce a versioned transition contract

#### Scenario: Removing a transition entry makes backend, generated client and acceptance refuse it (`BP-BLUEPRINT-0465-AC-001`, requirement `BP-BLUEPRINT-0465-001`)
*   **Given** the authoritative transition contract lists transition `T1` for an aggregate
*   **When** the entry for `T1` is removed from the contract and the build artifacts are regenerated
*   **Then** the NestJS handler refuses `T1` with `WORKFLOW.TRANSITION.UNKNOWN`
*   **And** the regenerated TypeScript and Dart clients no longer expose `T1`
*   **And** the graph acceptance case for `T1` fails until the entry is restored

#### Scenario: Handler binding without a contract entry fails the build (`BP-BLUEPRINT-0465-AC-001`, requirement `BP-BLUEPRINT-0465-001`)
*   **Given** a mutating controller route with no matching `TransitionEntry`
*   **When** the controller-contract invariant check runs
*   **Then** the check fails naming the orphan route and the build/startup refuses to publish it

---

### US-94.3 — Reject unknown state, transition or version

#### Scenario: Unknown transition or version against a valid aggregate is rejected (`BP-BLUEPRINT-0466-AC-001`, requirement `BP-BLUEPRINT-0466-001`)
*   **Given** a valid aggregate in a known state under contract version `V`
*   **When** a caller sends an unknown state value, an unknown transition id, a never-published contract version, or a stale `base_version`
*   **Then** the server rejects with the matching `WORKFLOW.*` code and changes nothing
*   **And** the response does not reveal the state graph or other tenants' identifiers

#### Scenario: A mutated client-only diagram creates no authority (`BP-BLUEPRINT-0466-AC-001`, requirement `BP-BLUEPRINT-0466-001`)
*   **Given** a generated client model and a rendered diagram derived from contract digest `D`
*   **When** the diagram or model is edited locally to add a transition
*   **Then** the server still rejects the added transition
*   **And** the freshness/conformance check reports the digest mismatch and the generated model cannot create a second authority

---

## Test Coverage Map

Every row below is one `ac_map` entry of one graph task, in `ac_map` order; the same anchors are machine-readable in `features/anchors/BPB-WORKFLOW-CONTRACT.json`. D1 is the specification trace; D2 is the pure policy helper; D3 is backend domain behaviour; D4 is the surface (controller contract, portal, native) behaviour; D5 is the cross-cutting acceptance proof.

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| US-94.1 Happy-path diagram with an unapproved actor or threshold is refused | `PRODUCT-D1-BPB-WORKFLOW-CONTRACT` | `BP-BLUEPRINT-0464-001` | `BP-BLUEPRINT-0464-AC-001` | `SPEC-CASE requirement-trace` |
| US-94.2 Removing a transition entry makes backend, generated client and acceptance refuse it | `PRODUCT-D1-BPB-WORKFLOW-CONTRACT` | `BP-BLUEPRINT-0465-001` | `BP-BLUEPRINT-0465-AC-001` | `SPEC-CASE requirement-trace` |
| US-94.3 Unknown transition or version against a valid aggregate is rejected | `PRODUCT-D1-BPB-WORKFLOW-CONTRACT` | `BP-BLUEPRINT-0466-001` | `BP-BLUEPRINT-0466-AC-001` | `SPEC-CASE requirement-trace` |
| US-94.1 Happy-path diagram with an unapproved actor or threshold is refused | `PRODUCT-D2-BPB-WORKFLOW-CONTRACT` | `BP-BLUEPRINT-0464-001` | `BP-BLUEPRINT-0464-AC-001` | `JEST-CASE backend/src/common/graph-workflow-contract-policy-helper.spec.ts::Graph workflow-contract policy helper BP-BLUEPRINT-0464-AC-001 refuses a happy-path declaration containing an unapproved actor or threshold and names each gap` |
| US-94.2 Removing a transition entry makes backend, generated client and acceptance refuse it | `PRODUCT-D2-BPB-WORKFLOW-CONTRACT` | `BP-BLUEPRINT-0465-001` | `BP-BLUEPRINT-0465-AC-001` | `JEST-CASE backend/src/common/graph-workflow-contract-policy-helper.spec.ts::Graph workflow-contract policy helper BP-BLUEPRINT-0465-AC-001 refuses a transition removed from the contract in backend, generated client and acceptance` |
| US-94.3 Unknown transition or version against a valid aggregate is rejected | `PRODUCT-D2-BPB-WORKFLOW-CONTRACT` | `BP-BLUEPRINT-0466-001` | `BP-BLUEPRINT-0466-AC-001` | `JEST-CASE backend/src/common/graph-workflow-contract-policy-helper.spec.ts::Graph workflow-contract policy helper BP-BLUEPRINT-0466-AC-001 rejects unknown transition or version and ignores a mutated client-only diagram` |
| US-94.1 Happy-path diagram with an unapproved actor or threshold is refused | `PRODUCT-D3-BPB-WORKFLOW-CONTRACT` | `BP-BLUEPRINT-0464-001` | `BP-BLUEPRINT-0464-AC-001` | `JEST-CASE backend/src/common/controller-contract-invariants.spec.ts::controller contract invariants BP-BLUEPRINT-0464-AC-001 admits a mutating route only when an approved atomic row names its actor and thresholds` |
| US-94.2 Removing a transition entry makes backend, generated client and acceptance refuse it | `PRODUCT-D3-BPB-WORKFLOW-CONTRACT` | `BP-BLUEPRINT-0465-001` | `BP-BLUEPRINT-0465-AC-001` | `JEST-CASE backend/src/common/controller-contract-invariants.spec.ts::controller contract invariants BP-BLUEPRINT-0465-AC-001 refuses a transition removed from the contract in backend, generated client and acceptance` |
| US-94.3 Unknown transition or version against a valid aggregate is rejected | `PRODUCT-D3-BPB-WORKFLOW-CONTRACT` | `BP-BLUEPRINT-0466-001` | `BP-BLUEPRINT-0466-AC-001` | `JEST-CASE backend/src/common/filters/http-exception.filter.spec.ts::HttpExceptionFilter BP-BLUEPRINT-0466-AC-001 renders unknown state, transition and version refusals as the typed envelope without revealing the state graph` |
| US-94.1 Happy-path diagram with an unapproved actor or threshold is refused | `PRODUCT-D4-BPB-WORKFLOW-CONTRACT` | `BP-BLUEPRINT-0464-001` | `BP-BLUEPRINT-0464-AC-001` | `JEST-CASE backend/src/common/guards/release-admission.guard.spec.ts::ReleaseAdmissionGuard BP-BLUEPRINT-0464-AC-001 keeps an operation known only from a happy-path declaration unreachable` |
| US-94.2 Removing a transition entry makes backend, generated client and acceptance refuse it | `PRODUCT-D4-BPB-WORKFLOW-CONTRACT` | `BP-BLUEPRINT-0465-001` | `BP-BLUEPRINT-0465-AC-001` | `JEST-CASE backend/src/common/errors/index.spec.ts::error code registry BP-BLUEPRINT-0465-AC-001 answers a transition removed from the contract with WORKFLOW.TRANSITION.UNKNOWN` |
| US-94.3 Unknown transition or version against a valid aggregate is rejected | `PRODUCT-D4-BPB-WORKFLOW-CONTRACT` | `BP-BLUEPRINT-0466-001` | `BP-BLUEPRINT-0466-AC-001` | `JEST-CASE backend/src/common/interceptors/idempotency.interceptor.spec.ts::IdempotencyInterceptor BP-BLUEPRINT-0466-AC-001 treats a replayed key under a stale base version or changed contract digest as a conflict, not a replay` |
| US-94.1 Happy-path diagram with an unapproved actor or threshold is refused | `PRODUCT-D5-BPB-WORKFLOW-CONTRACT` | `BP-BLUEPRINT-0464-001` | `BP-BLUEPRINT-0464-AC-001` | `JEST-CASE backend/src/common/graph-workflow-contract-acceptance.spec.ts::Graph workflow-contract acceptance BP-BLUEPRINT-0464-AC-001 refuses a happy-path declaration containing an unapproved actor or threshold and names each gap` |
| US-94.2 Removing a transition entry makes backend, generated client and acceptance refuse it | `PRODUCT-D5-BPB-WORKFLOW-CONTRACT` | `BP-BLUEPRINT-0465-001` | `BP-BLUEPRINT-0465-AC-001` | `JEST-CASE backend/src/common/graph-workflow-contract-acceptance.spec.ts::Graph workflow-contract acceptance BP-BLUEPRINT-0465-AC-001 refuses a transition removed from the contract in backend, generated client and acceptance` |
| US-94.3 Unknown transition or version against a valid aggregate is rejected | `PRODUCT-D5-BPB-WORKFLOW-CONTRACT` | `BP-BLUEPRINT-0466-001` | `BP-BLUEPRINT-0466-AC-001` | `JEST-CASE backend/src/common/graph-workflow-contract-acceptance.spec.ts::Graph workflow-contract acceptance BP-BLUEPRINT-0466-AC-001 rejects unknown transition or version and ignores a mutated client-only diagram` |

---

## Agent implementation request

Copy when asking an implementation agent to build this feature (`@` this file):

```text
Implement Feature 94 from @features/feature-94-workflow-contract.md on branch `feature/94-workflow-contract` (branch from current `dev`; PR to `dev` only).

Work graph tasks PRODUCT-D2..D5-BPB-WORKFLOW-CONTRACT in order. For each, make every anchor in the Test Coverage Map and in features/anchors/BPB-WORKFLOW-CONTRACT.json real: write the failing test first at the named path and full name, watch it fail, then implement, then watch it pass. Never edit a generated file by hand (Supabase types/client, supabase/config.toml, generated OpenAPI clients); regenerate through the pinned scripts (`cd backend && npm run swagger:export`) and review the whole diff.
Respect CLAUDE.md: tenant plus school/resource predicates in every backend query (Prisma bypasses RLS), validated class-validator DTOs on every endpoint, pages of at most 100, MUI v7 only on web, Flutter Material 3/Cupertino native only, no direct Supabase business-data calls from any client, no queued arbitrary HTTP mutations, god-file caps (service <= 200 lines, controller <= 150, portal src <= 300; extract helpers).
Run the canonical backend verification (`docker info` first, then `node scripts/canonical-backend-verification.mjs run` and `check`) and the relevant portal/Flutter suites before claiming anything is fixed. Record the round in scripts/masterpiece/state.json with spec_clauses.
Do not implement behaviour not in this spec. A choice marked OPEN in Blueprint Reconciliation stays unimplemented (the operation stays absent or denied at the server) until its decision id is DECIDED.
```

**Reference updates for this feature** (existing reference homes only; there is no `features/reference/` directory and the series does not create one, cross-spec convention in `features/README.md`): `backend/openapi.json` and the generated TypeScript/Dart projections (regenerated through the pinned scripts, never hand-edited) (error codes, identifier contract), `docs/database-schema.md` (`transition_records`), the behaviour rules kept in this file (transition discipline); `docs/architecture/specs/API_DESIGN_SPEC.md` if the envelope changes.

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-WORKFLOW-CONTRACT.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- None: every file this feature edits is already a declared write path, and its new tests are listed under `new_paths`.

---

## Definition of Done

- [ ] every anchor in the Test Coverage Map and `features/anchors/BPB-WORKFLOW-CONTRACT.json` implemented and passing in its canonical check (JEST via the canonical backend verification; VITEST/PLAYWRIGHT/DART as named)
- [ ] Backend, portal and native work implemented per this spec (every **FR-00N** satisfied); success criteria **SC-00N** met
- [ ] migrations applied and reversible (`supabase/migrations/YYYYMMDDHHMMSS_description.sql`, RLS enabled, `tenant_id` on tenant-scoped tables); OpenAPI (`backend/openapi.json`) and generated TypeScript/Dart clients regenerated and freshness-checked
- [ ] isolation / authorization negative tests pass (wrong tenant, wrong school, wrong resource, stale or revoked authority, role-label-only claim)
- [ ] UX states (loading, empty, error, offline or online-only, denied, conflict, stale) and accessibility (WCAG 2.2 AA) verified for every enabled screen; list pages capped at 100 rows
- [ ] each mutation of the listed transitions proven by the mutation drill: remove one controlling guard, watch the named anchor fail, restore, watch it pass
- [ ] docs and living reference updated (API, data model, behaviour) in the same PR
- [ ] graph product completion recorded for D2..D5; release-profile status updated (see Release Status); no release claim made beyond that status
- [ ] mutation drill recorded for the contract guard: drop one entry, watch D3/D4/D5 anchors for `BP-BLUEPRINT-0465-AC-001` fail, restore, watch pass
- [ ] ADR-007 and OWNER-DOC-001 receipts are referenced as open dependencies in the PR; no code path pretends they are accepted

---

## Out of Scope

- The signed release manifest, boot policy, key custody and operation catalogue implementation (ADR-007; owned by the release-authority lane and graph features under BPB-API-AUTHORITY / CANONICAL-CONTROLS).
- Concrete state machines for admissions, attendance, grades, finance and files (their own features; this feature only defines the discipline they must satisfy). File/job/offline transitions: [feature-95](feature-95-workflow-files-offline-jobs.md). Identity/enrolment: [feature-96](feature-96-workflow-identity-enrolment.md). SaaS/account/release: [feature-93](feature-93-workflow-account-release-recovery.md).
- Offline intent persistence on native (BPA-NATIVE-OFFLINE-JOURNEYS, BPA-TYPED-OFFLINE).
- Any numeric threshold, SLA or schedule; examples remain non-normative.

---

## Release Status

- FIRST_SCHOOL_PORTAL_V1: not an enabled row. The contract is a control prerequisite referenced by list A rows (`BP-IDENTIFIER-CONTRACT-001`, `BP-ERROR-CONTRACT-001`); it ships as part of the backend build and its evidence is cited by the profile subset review (LB-11).
- Waiting on owner decisions: OWNER-DOC-001 receipts (PROFILE-R1/R2), ADR-007 acceptance and LB-10 trust decisions, LB-11 identifier/error registry skeleton.
- Post-launch / full-scope: all three `BP-BLUEPRINT-046x` rows stay `FULL_SCOPE_PROPOSAL_UNAPPROVED` until a later profile names them.

**Activation blockers from the register (generated).** 3 of the 3 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer: only together with the evidence, owner actions and observation window below; repository work alone ends at VERIFIED / CODE-CONVERGED and is reported as FIXED-NOT-LIVE where an owner action remains. This section claims nothing is implemented, enabled, lawful or healthy today.

### 1. Specification integrity

**Objective evidence that this spec is the correct, current, complete-enough expression of the intended outcome:**

- FRs cite `BP-BLUEPRINT-0464-001`, `0465-001`, `0466-001`; scenarios cite their acceptance ids; BLUEPRINT.md 3749-3780 and candidates BP-CAND-0464/0465/0466 are listed with classes.
- Current-state statements (controller invariants spec, idempotency fingerprinting, no transition contract, no `WORKFLOW.*` codes) were read from the live repo on 2026-10-09.
- ADR-007 (PROPOSED) section 1 and 3 supply the identifier and catalogue vocabulary; OWNER-API-001 (DECIDED) fixes the contract for list A.

**Evidence that would prove the specification wrong (falsifiers):**

- A transition that cannot be expressed in the contract schema (for example a multi-aggregate saga) is needed by a shipped feature - the schema would be incomplete.
- The guard overhead or contract maintenance burden makes adoption stall (aggregates remain on mutable status columns) - adoption plan would have to change.
- A generated client can call a transition that is not in the contract, or the server accepts an unknown transition in a test that the suite does not cover.
- Independent review finds a second source of truth (hand-written diagram or client model that the server honours).

### 2. Implementation conformance

Trace per requirement (approved outcome -> reviewed requirement -> acceptance criterion -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control):

| Requirement | Acceptance criterion | Decision record | Implementation boundary | Independent evidence (D5 anchor) | Production signal | Recovery / containment |
|-------------|----------------------|-----------------|-------------------------|----------------------------------|-------------------|------------------------|
| `BP-BLUEPRINT-0464-001` | `BP-BLUEPRINT-0464-AC-001` | `DECISION::BP-BLUEPRINT-0464-001` | `PRODUCT-D3-BPB-WORKFLOW-CONTRACT` / `PRODUCT-D4-BPB-WORKFLOW-CONTRACT` | `JEST-CASE backend/src/common/graph-workflow-contract-acceptance.spec.ts::Graph workflow-contract acceptance BP-BLUEPRINT-0464-AC-001 refuses a happy-path declaration containing an unapproved actor or threshold and names each gap` | `workflow_transition_total`, `workflow_refusal_unknown_total`, `workflow_aggregate_state_age_seconds` | re-publish previous contract version; regenerate clients; report-only fallback (audited, expiring) |
| `BP-BLUEPRINT-0465-001` | `BP-BLUEPRINT-0465-AC-001` | `DECISION::BP-BLUEPRINT-0465-001` | `PRODUCT-D3-BPB-WORKFLOW-CONTRACT` / `PRODUCT-D4-BPB-WORKFLOW-CONTRACT` | `JEST-CASE backend/src/common/graph-workflow-contract-acceptance.spec.ts::Graph workflow-contract acceptance BP-BLUEPRINT-0465-AC-001 refuses a transition removed from the contract in backend, generated client and acceptance` | `workflow_transition_total`, `workflow_refusal_unknown_total`, `workflow_aggregate_state_age_seconds` | re-publish previous contract version; regenerate clients; report-only fallback (audited, expiring) |
| `BP-BLUEPRINT-0466-001` | `BP-BLUEPRINT-0466-AC-001` | `DECISION::BP-BLUEPRINT-0466-001` | `PRODUCT-D3-BPB-WORKFLOW-CONTRACT` / `PRODUCT-D4-BPB-WORKFLOW-CONTRACT` | `JEST-CASE backend/src/common/graph-workflow-contract-acceptance.spec.ts::Graph workflow-contract acceptance BP-BLUEPRINT-0466-AC-001 rejects unknown transition or version and ignores a mutated client-only diagram` | `workflow_transition_total`, `workflow_refusal_unknown_total`, `workflow_aggregate_state_age_seconds` | re-publish previous contract version; regenerate clients; report-only fallback (audited, expiring) |

**Detect, contain, reverse:** detect through the refusal/divergence metrics and the freshness gates; contain with the per-aggregate report-only fallback (server configuration, audited) or by disabling an operation in the profile; reverse by re-publishing the prior contract version, which pinned aggregates continue to honour.

### 3. Completion path

| State | What makes it true for this feature |
|-------|--------------------------------------|
| IMPLEMENTED | D2-D5 code and migrations written on `feature/94-workflow-contract`; every anchor exists at its named path and full name |
| VERIFIED | all anchors green on the exact tree under the canonical backend battery (and portal/Flutter suites where named); mutation drills recorded; coverage gate unchanged |
| CODE-CONVERGED | the content-addressed zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H (`MASTERPIECE_WORKFLOW.md`); learning may change the contract only before the zero anchor |
| RELEASE-READY | the contract, guard and `transition_records` migration are in the exact artifact; OpenAPI and clients regenerated and fresh; mutation drill recorded; recovery (contract rollback) rehearsed on staging |
| PRODUCTION-COMPLETE | the contract guard runs in enforcing mode for every aggregate in the active profile through the observation window with zero unexplained unknown-transition spikes and all follow-ups owned |

**FIXED-NOT-LIVE rule:** any item below that needs an owner or provider action is listed with its owner and is never reported as deployed or closed until that action is evidenced:

- Accept ADR-007 and the LB-10 trust decisions that sit above the contract - owner: accountable owner.
- Sign PROFILE-R1/R2 so the control prerequisites are citable by the profile - owner: accountable owner.
- Extend the LB-11 identifier/error registry beyond list A if non-list-A operations adopt the contract - owner: engineering lead with OWNER-API-001 follow-up.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

## PROVISIONAL 2027-01-01: the workflow duties are platform duties, with operator screens

Pending the owner. It names no new invariant clause and replaces, for the three `workflow.*` capabilities, the sentence "this feature adds no screen". The operations are deny-only, on pending ids, on no release list, and refused in a release-restricted runtime: `BP-WORKFLOW-ADMISSION-EVALUATE-001`, `BP-WORKFLOW-ADMISSION-ENTRY-001`, `BP-WORKFLOW-ADMISSION-LIST-001`, `BP-WORKFLOW-SCHOOL-LIST-001`, `BP-WORKFLOW-SUBJECT-LIST-001`, `BP-WORKFLOW-TRANSITION-LIST-001`.

- **WF-P1 (who).** `workflow.outcome_admission.evaluate`, `workflow.outcome_admission.read` and `workflow.transition_record.read` are each a platform duty: a signed operator roster entry naming exactly that duty, a live `platform_operator` grant (feature 30 FR-091, FR-094) and a proven second factor. A role label, a tenant owner, a support session, an entry naming another duty and an ended grant are refused. No tenant role holds them.
- **WF-P2 (which school).** The operator has no tenant of their own. The request names a school picked from the paged school list; the server reads the tenant from that school row. No tenant field is accepted.
- **WF-P3 (writing).** An evaluation takes a lock on its intent, reads the duty, the grant and the second factor again in the writing transaction, and stores the outcome with person, school and content. The same intent with another person, school or content answers 409. A refusal before the first write is marked proven-no-effect.
- **WF-P4 (records).** `GET /workflow-contract/transition-records` pages one picked school's records, newest first, at most 100. It answers no actor and no reason.
- **WF-P5 (screens).** The portal offers "Workflow evaluation" and "Workflow records" only to a rostered holder. Every reference is picked from a list. The declaration evaluation (`POST /workflow-contract/admissions`) has no screen, because its input is names that would have to be typed. Lookup of a record by a typed `intent_id` is not built. A holder of the evaluate duty without the read duty gets no menu entry, because the school list needs the read duty.
