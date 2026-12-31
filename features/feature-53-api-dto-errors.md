# Feature: API DTO Strictness and Operation-Only Responses

**Feature ID:** 53
**BrightPath feature:** BPB-API-DTO-ERRORS
**Branch pattern:** `feature/53-api-dto-errors`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Every NestJS operation rejects unknown, over-limit, mass-assigned and cross-field-invalid input before persistence and returns only its operation DTO, so no client can smuggle authority or read more than the operation promises
**Graph tasks:** PRODUCT-D1-BPB-API-DTO-ERRORS (spec) · PRODUCT-D2..D5-BPB-API-DTO-ERRORS (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-25](feature-25-native-offline-journeys.md) `PRODUCT-D3-BPA-NATIVE-OFFLINE-JOURNEYS` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): [Feature 51 — API Authority](feature-51-api-authority.md) (credential intake and principal derivation precede DTO validation); the D2 policy-input boundary of this feature ships first
**Related:** PRODUCT_SPEC `BP-BLUEPRINT-0387-001` / `BP-BLUEPRINT-0387-AC-001`; BLUEPRINT.md section 14.3 and 14.4; CLAUDE.md rules 8, 9 and 10; OWNER-API-001 (identifier, error and pagination contract); `API_DESIGN_SPEC.md`; ADR-005 and ADR-006 (authority fields are server derived); `BP-ERROR-CONTRACT-001` and `BP-IDENTIFIER-CONTRACT-001` (control prerequisites, owner-pending)

---

## User Stories

### US-53.1: Hostile input is rejected before any write
**As a** platform operator and school administrator whose data is protected by the API  
**I want to** every operation to reject unknown nested fields, oversized collections, caller-supplied authority fields and invalid field combinations at the NestJS boundary  
**So that** a crafted request cannot persist data the operation never offered, cannot self-grant authority and cannot exceed the bounds the profile was sized for

**Priority:** P1  
**Independent test:** Send one request containing an unknown nested field, a collection above its declared maximum, a caller-supplied `tenant_id`/`role`/`organization_id`/`created_by` and an invalid cross-field combination to an in-scope operation; observe a 4xx with a typed validation error and zero rows, audit rows or provider calls written  
**Acceptance scenarios:** see ### US-53.1 under Acceptance Criteria

### US-53.2: Responses carry only the operation DTO
**As a** client developer (portal, Flutter) and security reviewer  
**I want to** each operation to return exactly its generated response DTO and a typed, safe failure envelope  
**So that** generated TypeScript and Dart clients stay honest and no internal column, provider detail or existence signal leaks through an error

**Priority:** P1  
**Independent test:** Call one operation with a record that has extra internal columns and one with a failing validation; the success body equals the response DTO schema and the failure body carries a stable code, correlation id and safe details only  
**Acceptance scenarios:** see ### US-53.2 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-BLUEPRINT-0387-001): Every route in the profile-enabled operation set MUST bind a class-validator/class-transformer request DTO and an explicit Swagger request and response schema; a route without both MUST fail the controller-contract invariant test and MUST NOT be admitted to any release profile.
- **FR-002** (BP-BLUEPRINT-0387-001): The global `ValidationPipe` MUST keep `whitelist: true`, `forbidNonWhitelisted: true` and `transform: true`; unknown top-level and unknown nested fields MUST be rejected (nested DTOs declare `@ValidateNested` plus `@Type`), never stripped silently, and rejection MUST occur before any service, repository, audit or provider call.
- **FR-003** (BP-BLUEPRINT-0387-001): Every collection field MUST declare `@ArrayMaxSize`, every string `@MaxLength` (Unicode preserved, no lossy normalization except where the contract names it), every integer an explicit min/max within the int4 bound, and every enum an explicit allowed set; an over-limit value MUST be rejected, never truncated.
- **FR-004** (BP-BLUEPRINT-0387-001): Caller-supplied authority fields (`tenant_id`, `school_id`, `organization_id`, `role`, `roles`, `permissions`, `is_admin`, `user_id` of another principal, `created_by`, `status` transitions the operation does not own, and any `effect_id`) MUST NOT be accepted from the body, query or path unless the operation explicitly declares that exact field as an input; the server derives them from the authenticated principal (ADR-005, ADR-006).
- **FR-005** (BP-BLUEPRINT-0387-001): Cross-field invariants (for example start before end, mutually exclusive options, a currency with an amount, a page size with a cursor) MUST be enforced at runtime by DTO-level validators and rejected with a typed validation code before persistence.
- **FR-006** (BP-BLUEPRINT-0387-001): Each operation MUST return only its minimum operation-specific response DTO; the response is built by an explicit mapper, never by returning a Prisma row, and a test MUST fail when the response gains a field not in the DTO.
- **FR-007** (BP-BLUEPRINT-0387-001): A validation failure MUST be a distinct typed failure (stable namespaced code, correlation id, safe field paths) that is not conflated with unauthenticated, unauthorized, not-found, conflict, rate limit or internal failure, and MUST NOT echo rejected values, stack traces, provider internals or existence signals.
- **FR-008** (BP-BLUEPRINT-0387-001): `backend/openapi.json` and the generated TypeScript and Dart projections MUST be regenerated in the same change as any DTO change, using the pinned generation scripts, and the freshness gate MUST pass.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0387-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- Feature 51 (API authority) keeps credential intake and principal derivation in front of validation: an unauthenticated request is rejected before DTO validation reveals field-level detail (BLUEPRINT.md 14.1 and `BP-BLUEPRINT-0383-001`).
- The typed error envelope itself (`BP-ERROR-CONTRACT-001`, OWNER-API-001) is a control prerequisite owned by the release-authority lane (LB-11); this feature consumes it and adds the validation-specific codes. Until the registry exists the existing `HttpExceptionFilter` shape (`success:false`, `data:null`, `meta`) is the interim carrier and is NOT claimed as the final contract.
- Scope of "every route" for the first-school profile is the proposed-ENABLED list-A operation set of FIRST_SCHOOL_PORTAL_V1; disabled routes are denied at the server and are not made DTO-strict by this feature unless they are touched.
- The D3 write set is the `auth` and `common` backend modules; DTO classes for other modules are brought under the same invariant by their own features and are verified here only through the shared controller-contract invariant test.

## Edge Cases

- Unknown field nested three levels deep inside an array element: rejected with the field path, not stripped.
- Collection at exactly the maximum accepted; one above rejected; an empty collection where the contract requires at least one rejected.
- Body that is valid JSON but not an object (array, string, null) or carries `__proto__`/`constructor` keys: rejected; prototype pollution never reaches the service.
- Multi-byte, combining-mark and right-to-left names preserved byte-for-byte (BP-GLOBAL-AC-009); a name over its limit counted in code points the same way on the DTO and in OpenAPI.
- Integer above int4 or a decimal where an integer is declared: rejected before Prisma (`int4-write-bounds.spec.ts` family).
- Caller sends `tenant_id` equal to its own tenant: still rejected as an unknown/authority field (equal value is not an exemption).
- Validation failure while a Supabase or provider outage is active: still a validation failure, never a 5xx.
- Duplicate query keys and array-vs-scalar query confusion: rejected by the query DTO.
- `GET /communication/notifications` (US-53.2): the real role guard admits a caller who holds a stored role row for a listed role and refuses (403) a caller with no row in the tenant, before any notification is read; proved over HTTP by `backend/src/communication/communication-notification-list.http.spec.ts`.

## Success Criteria

- **SC-001**: A mutation test that deletes `forbidNonWhitelisted`, or an `@ArrayMaxSize`, or an authority-field rejection, fails at least one anchor in this feature (revert, watch fail, restore, watch pass).
- **SC-002**: For every in-scope operation, a hostile-payload suite (unknown nested field, oversized collection, authority field, invalid combination) produces 4xx with zero persisted rows, zero audit rows and zero provider calls.
- **SC-003**: For every in-scope operation the success response validates against the generated response schema and contains no field outside it.
- **SC-004**: The controller-contract invariant test scans 100% of controllers in the enabled set and none lacks a request DTO or response schema.
- **SC-005**: `backend/openapi.json`, the TypeScript projection and the Dart projection are fresh against the DTOs at merge (freshness gate green).
- **SC-006**: No validation error body contains the rejected value, a stack trace, a Prisma message or a tenant/user identifier of another principal.

---

## Data Ownership & Isolation

Validation is the first authority-adjacent control after credential intake; it never replaces tenant and school predicates (CLAUDE.md rule 8).

| Rule | Requirement |
|------|-------------|
| **Authority fields** | `tenant_id`, school/leaf scope, organization scope, role grants and acting-user identity come only from the authenticated principal and server-resolved relationships; a DTO that declares one as input for a non-platform operation is a defect. |
| **Platform exceptions** | A platform-operator control-plane operation may accept a target tenant id only if its closed catalogue class, server-derived scope and independent authorization contract are declared (CLAUDE.md rule 5); the DTO then names the field explicitly and the guard checks it. |
| **Rejection order** | Credential intake and principal binding, then DTO validation, then authorization and scope predicates, then the effect. Validation errors never reveal whether a resource in another tenant exists. |
| **Direct object references** | A path id is validated for format only by the DTO; ownership is decided by the scoped query, and a foreign id returns the same non-disclosing outcome as an absent id. |
| **Output scope** | Response mappers select explicit columns; they never spread a persistence row, so another school's or another actor's columns cannot ride along. |

---

## Key Entities

- **Operation DTO pair**: one request DTO and one response DTO per `catalogue_operation_id`, each with Swagger schema; the unit of OpenAPI inventory.
- **Validation failure**: typed failure with stable namespaced code, correlation id and safe field-path details (no values).
- **Authority-field denylist**: closed, versioned list of field names that are never accepted as input unless an operation declares them.
- **Collection and string bound**: declared maxima that also feed the OpenAPI schema and the generated clients.
- **Response mapper**: explicit projection from a persistence row to the response DTO.

---

## API Requirements

This feature adds no new business endpoint. It constrains the shape of every enabled operation and the shared pipe, filter and mappers.

| Concern | Requirement |
|---------|-------------|
| Method / path | Unchanged per operation; no new route. |
| Request DTO | class-validator + class-transformer, `whitelist`, `forbidNonWhitelisted`, `transform`; nested `@ValidateNested` + `@Type`; explicit `@MaxLength`, `@ArrayMaxSize`, `@Min`/`@Max`, `@IsIn`/enum; custom cross-field validators. |
| Response DTO | Explicit Swagger class; success body equals it; failure body is the typed failure envelope. |
| Error codes | A validation code namespace (for example `VALIDATION.FIELD.UNKNOWN`, `VALIDATION.FIELD.AUTHORITY_REJECTED`, `VALIDATION.COLLECTION.TOO_LARGE`, `VALIDATION.COMBINATION.INVALID`) registered with the LB-11 registry; HTTP 400 for malformed input, 413 where a body limit is exceeded, 422 only if the registry decides so (OPEN: status mapping, decision `OWNER-API-001`). |
| Pagination | List queries accept page size at most 100 and a cursor/offset per the API spec; larger values are rejected, not clamped silently. |
| Idempotency | Unchanged; validation runs before the idempotency reservation so a rejected request reserves nothing. |
| Rate limits | Validation failures count toward the existing abuse budget of the route (see Feature 55); they must not become a cheap oracle. |
| Authorization predicate | Not a DTO concern; see Feature 51 and the per-module features. |

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Primarily a contract feature. The portal (MUI) and Flutter (Material 3) surfaces only consume typed validation failures.

- **Form fields** (portal, MUI): inline field errors map from the typed field path; no raw server message is rendered; focus moves to the first invalid field; errors are announced to assistive technology (WCAG 2.2 AA).
- **States**: loading, empty, error (typed validation, unauthenticated, denied, conflict, unavailable), offline (online-only profile: explicit offline state, nothing saved locally) and denied are distinct, never one generic banner.
- **Flutter auth screens in the D4 write set** (`login_screen`, `login_recovery`, `mfa_required_screen`, `mfa_enrollment_details`, `password_change_required_screen`, `identity_unavailable_screen`) render typed failures by code, never by message text; this is a native-surface requirement and is not part of the portal-only first-school profile.
- **Accessibility**: 48dp targets on native, text scaling, no information carried by color alone.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

No new table is required by this feature.

- No persistence row may be written for a request that fails validation (no audit, idempotency, outbox or rate-limit row except the abuse counter for the route).
- Column length and precision limits in `backend/prisma/schema.prisma` and `supabase/migrations/` MUST be at least as strict as the DTO bounds; a mismatch (DTO looser than column) is a defect to be fixed by a migration named `YYYYMMDDHHMMSS_description.sql`, never by hand-editing generated Supabase types.
- Verify `@db.Date` vs `@db.Timestamptz` and `@db.Decimal` string serialization on the correct model before changing any date or money DTO (CLAUDE.md recurring invariants).

---

## Security, Privacy & Offline

| Threat | Control |
|--------|---------|
| Mass assignment of authority (`role`, `tenant_id`, `is_admin`) | Forbid-non-whitelisted plus explicit authority denylist test per operation |
| Unknown nested field smuggling | Nested validation with rejection, not stripping |
| Resource exhaustion via oversized collections or strings | Declared maxima, body-size limit, 413 before parsing work |
| Prototype pollution / JSON bomb | Parser limits; reject `__proto__` keys; depth bound |
| Information disclosure through errors | Typed failure with field paths only; no values, no stack, no Prisma text, no existence signal |
| Validation as a user-enumeration oracle | Same failure shape for foreign and absent ids; credential intake before validation |

- **PII classes**: validation errors must not log request bodies; the request log keeps route template, status, duration, opaque ids (LB-26). Rejected values are never copied to Sentry extras.
- **Audit**: a rejected request writes no business audit fact; the abuse counter and a redacted operational signal (`validation_rejected` by operation class and code, no values) are the only trace.
- **Offline**: online-only for the first-school profile (FIRST_SCHOOL_PORTAL_V1 section 6). For any future offline operation, the same DTO rules apply at replay and a queued payload that fails validation becomes an explicit `rejected` state, never a silent drop.

---

## Non-Functional Requirements

| Dimension | Requirement |
|-----------|-------------|
| Latency | Validation adds at most 5 ms p95 per request at the 100-item collection bound on the CI runner and must not perform I/O; a rejected request is cheaper than an accepted one. Provisional until LB-33 measurement. |
| Body and data budget | Request body limit is declared per route class and enforced before parsing work; responses carry only DTO fields, which is also the data-cost budget on the constrained mobile profile (3G, 2-3 GB RAM Android): no unbounded arrays, page size at most 100. |
| Scale | First-school profile: up to 1,500 active enrolments and 150 staff accounts (FIRST_SCHOOL_PORTAL_V1 section 9); every collection bound is sized to those figures, not to unbounded input. |
| Availability, RPO, RTO | No state. Validation must keep working when Supabase, Redis or a provider is down; a validation failure is never converted into a 5xx by a dependency outage. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent. |
| Localisation | Messages are keys plus safe text; field paths are ASCII identifiers; user content is preserved in any script and counted in code points consistently (BP-GLOBAL-AC-009). |
| Accessibility | Typed field errors map to inline, announced errors (WCAG 2.2 AA, BP-GLOBAL-AC-008). |
| Data retention | Rejected payloads are not retained anywhere (not in logs, Sentry extras, audit or idempotency tables). |

---

## Observability & Operations

| Concern | Requirement |
|---------|-------------|
| Logs | One redacted line per rejection: request id, method, route template, status, stable validation code, field path count; never values, never bodies (LB-26 field list). |
| Metrics | `validation_rejected_total` labelled by operation class and code only (bounded cardinality; no tenant or user label). |
| Alerts | A sustained rise of one code for one route class pages the owner as a probable client regression or probing; threshold set from measurement in staging (LB-33) with owner per OPS-ALERTING-001; recommended default until measured: ticket when one code on one route class exceeds 3x its trailing 7-day hourly median and at least 50 rejections in an hour, page when `VALIDATION.FIELD.AUTHORITY_REJECTED` exceeds 20 in 10 minutes from one principal (probing). |
| Audit | No business audit fact for a rejection; the operational signal is the trace. Authorization denials elsewhere log without protected identifiers (CLAUDE.md rule 8). |
| Runbook | Entry "validation failures spike": check release SHA, regenerate-client freshness, recent DTO change; rollback is a revert of the DTO change plus regenerated projections. |
| Verification evidence | Mutation proof (revert, watch fail, restore, watch pass) retained per anchor; the canonical backend verification receipt bound to the exact tree, not a green CI run alone. |

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Idempotency / reconciliation | Recovery |
|---------|-----------|------------------------|------------------------------|----------|
| Network loss | Client transport error | Explicit offline/unavailable state; nothing saved locally (online-only profile) | A rejected request reserved no idempotency key, so a retry is a fresh attempt | User retries online |
| Provider outage | Not on the validation path | Validation still answers with 4xx; effect operations report provider-degraded separately | Not applicable | None for validation |
| Partial write | Impossible by design: validation precedes every write | Not applicable | Not applicable | Defect if observed; covered by the zero-write assertions |
| Duplicate request | Same body twice | Same typed failure both times | Deterministic; no state | None |
| Concurrent edit | Not a validation concern | Conflict failure from the operation, distinct code | Per operation | Per operation |
| Lost response | Client timeout | Retry yields the same failure or, if valid, the idempotent result (Feature 56) | A failed validation left nothing to reconcile | Retry |
| Revoked access mid-flow | Credential intake rejects first | Unauthenticated/denied, not a validation message | Not applicable | Re-authenticate |
| Client sends an old DTO shape after a deploy | Unknown-field rejection | Typed failure naming the field; update-required signal | A server never reinterprets an old payload under new semantics (BLUEPRINT.md 14.3) | Mixed-client coexistence window or forced-update policy (OPEN, not activated) |
| DTO looser than the database column | Column-limit test | Typed 4xx instead of a 500 | None | Tighten DTO or migrate the column |

---

## Rollout, Migration & Feature Flags

| Topic | Requirement |
|-------|-------------|
| Release-profile gating | Control prerequisite; no catalogue operation of its own. It gates every list-A row. `FIRST_SCHOOL_PORTAL_V1` stays DRAFT; nothing is enabled by landing this feature. |
| Migration order | D2 policy input, D3 shared pipe/filter/mapper and invariant tests, D4 operation-by-operation adoption, D5 acceptance. DTO tightening ships expand-first: accept the old shape with a typed deprecation signal where a mixed-client window is required, then contract. |
| Data import | None. Existing rows that violate a newly tightened bound are reported, not mutated, by a read-only check before the contract step. |
| Flags and kill switch | No flag may relax validation. The only switch is the release-admission boundary that keeps a route disabled. |
| Rollback | Revert the DTO change and regenerate the projections in the same revert; no data migration to undo. |
| Generated files | `backend/openapi.json` and the Dart/TypeScript projections change only through the pinned scripts; never hand-edited (CLAUDE.md rule 4). |

---

## Dependencies, Risks & Open Questions

**Upstream.** [Feature 51](feature-51-api-authority.md) (credential intake, principal), LB-11 error/identifier registry, the generation lane for OpenAPI and client projections, `GRAPH-SETUP` and `BLUEPRINT-SEMANTICS`.

**Downstream.** Every module feature that adds an operation consumes the shared pipe, invariants and mapper pattern; [Feature 52](feature-52-api-cohort-export.md) (query DTOs), [Feature 54](feature-54-api-file-issuance.md) (reservation DTOs), [Feature 56](feature-56-api-replay.md) (idempotency header DTO).

**Owner decisions.** OWNER-API-001 (DECIDED 2026-10-07, Option A for list A; not yet owner-signed), LB-11, LB-06 (independent subset review).

| # | Risk | Mitigation |
|---|------|------------|
| R-1 | Handlers keep returning Prisma rows, so a new column leaks | Response-schema test that fails when a field outside the DTO appears |
| R-2 | A DTO is looser than its column or looser than OpenAPI | Column-limit test and freshness gate |
| R-3 | Whitelist silently strips in some controllers that override the pipe | Invariant test scans for local pipes that disable forbid-non-whitelisted |
| R-4 | Validation codes diverge before the registry exists | Codes are declared in one module and re-exported; registry migration is mechanical |

**Open questions.** (Each is now answered in "Decisions applied 2026-10-09" at the end of this section, which governs over any older open label or recommended default here; owner-only items stay open.) (1) DECIDED O-53-1 (2026-10-09; value below): 400 vs 422 vs 413 mapping; owner: product/technical owner, decision OWNER-API-001 follow-up; due before the LB-11 registry is frozen (TRUST-R1). Recommended default: 400 for every DTO/cross-field validation failure, 413 only when the body-size limit is exceeded before parsing, no 422 for validation. (2) DECIDED O-53-2 (2026-10-09; value below): whether non-list-A routes get a deprecation date for strictness; owner: product owner; due at the LB-06 review. Recommended default: a non-list-A route becomes DTO-strict in the same change that admits it to any profile, never later. (3) DECIDED STRUCT-MODULE-PATH-WIDEN (2026-10-09; value below): PATH-GAP for UI test files; owner: graph catalogue reconciliation (engineering lead); due before D4 starts. Recommended default: add `apps/portal/src/**/*.test.tsx` for the touched form and one Flutter widget test path to the D4 write set. (4) DECIDED O-53-4 (2026-10-09; value below): the one registered response for a profile-disabled or unadmitted operation. Today `ReleaseAdmissionGuard` answers a blanket `503` with the unregistered code `RELEASE_AUTHORITY_UNAVAILABLE`, and sibling specs used `403`, `404`, `403/404` and `503 OPERATION_NOT_ENABLED`; 503 is shared with provider degradation, so clients MUST discriminate by the registered `code`, never by HTTP status. The cross-spec sweep of 2026-10-09 normalised every spec to the working code `RELEASE.OPERATION.DISABLED` (DOMAIN.CATEGORY.SPECIFIC, registered once in `backend/src/common/errors/error-codes.ts` by this feature) and to `RELEASE.AUTHORITY.UNAVAILABLE` for an authority outage. Owner: BPB-API-DTO-ERRORS (this feature) with the ADR-007 lane and the product/technical owner (OWNER-API-001 follow-up); due before TRUST-R2 (2026-11-16), carried over from feature 41's former O-41-1. Recommended default: 404-class non-disclosing `RELEASE.OPERATION.DISABLED` for an operation the signed profile does not admit (knowing a URL reveals nothing, BP-RELEASE-AC-001), and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority itself is unavailable (the current blanket containment).

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-MODULE-PATH-WIDEN** (DECIDED). Per-feature module and test paths outside the declared write sets (PATH-GAP items and 'amend graph write paths' questions): audit, academic, gdpr, hr, mentorship, platform, security/maintenance, attendance pages, sync, scripts/, .github/workflows, vercel.json, portal and Flutter test files. How are they admitted? **Decided value:** Same mechanism as STRUCT-CATALOGUE-REBIND but a separate, per-feature GRAPH-TASKS edit; it is NOT covered by the four-glob rebind and must not be reported as done. Each exact path is added to the owning D2-D5 task before that task starts. Defaults per feature where the spec offers an in-boundary alternative: 02 delivers assessment persistence under feature 01's footprint; 35 keeps manifests and bindings as signed content-addressed files (no table); 37 keeps principal/ anchors as shared-contract proof and records BP-BLUEPRINT-0249-R03, 0274-R04 and 0511-REPORT as unverified at module level; 45 hosts mentorship under backend/src/alumni/** until widened; 75 and 85 deliver pure policy and observe-only admission first; 77 wraps the academic/research-projects prototype through the university facade instead of widening into academic/. Paths to add: 01 backend/src/attendance/** and portal attendance pages; 04 lead route and reviewer screens; 07 clinical-* files and backend/src/sync/* (removal of clinic_visits from ALLOWED_SYNC_TABLES stays a feature 57 obligation); 15 backend/src/audit/** and storage modules; 17 backend/src/hr/** and pages/staff; 24 backend/src/academic/** and backend/src/gdpr/**; 33 backend/src/security/** and backend/src/maintenance/**; 36 platform slug/domain/deletion modules; 46 apps/portal/src/pages/alumni/ operator page; 49, 50, 51, 52, 53, 54, 55, 56 the named portal *.test.tsx and one Flutter widget test path per touched screen; 73 portal OAuth/Bearer files; 76 webhook processor, integrations-webhooks controller/service/DTO and the platform probe/SSRF guard; 78 settings/security/platform audit-read code; 80 scripts/, .github/workflows/, vercel.json and Flutter tests (workflow edits keep the protected-path rules).
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-11** (DECIDED). Error/identifier registry freeze and final typed code names (25 Q1, 41 c, 51 Q1, 54 Q2, 55 Q3, 56 Q2, 94 Q2). **Decided value:** Freeze the LB-11 registry skeleton at TRUST-R1 (2026-10-30) for list A operations: one registry in backend/src/common/errors/error-codes.ts, DOMAIN.CATEGORY.SPECIFIC names, statuses only from ERROR_STATUS_MAP, VALIDATION.FIELD_REQUIRED and VALIDATION.FIELD_INVALID reused, each entry with retryability and a reconcile instruction. Every SCREAMING_SNAKE or two-part code in a feature spec is a working label that feature 53 registers in that form when the operation is admitted; WORKFLOW.* codes (94) join the same registry, not a second one. Envelope field names follow API_DESIGN_SPEC identifiers (catalogue_operation_id, intent_id, request_id, idempotency_key, effect_id). Generated TypeScript and Dart projections are the only client source.
- **O-53-1** (DECIDED). 400 vs 422 vs 413 mapping for validation failures. **Decided value:** 400 for every DTO shape, type and cross-field validation failure (VALIDATION.*); 413 only when the body-size limit is exceeded before parsing; 422 is reserved for semantic refusals of a well-formed request (for example the existing minor-consent and guardian-required codes; a closed state is 409). No validation failure answers 422.
- **O-53-2** (DECIDED). Do non-list-A routes get a deprecation date for DTO strictness? **Decided value:** A non-list-A route becomes DTO-strict (whitelist plus forbidNonWhitelisted) in the same change that admits it to any profile, never later; non-admitted routes are absent from the release artifact, so they need no separate date.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

| Layer | What this feature requires |
|-------|----------------------------|
| Unit | DTO decorators per operation (`class-validator` + `class-transformer`): unknown nested field, collection maximum and maximum plus one, authority field denylist, cross-field validator, enum, int4 bound; response mapper emits exactly the DTO keys. |
| Integration (real PostgreSQL) | A rejected request leaves zero rows in business, audit, idempotency and outbox tables (row-count before/after); a valid request persists once. |
| Contract (OpenAPI / generated clients) | `backend/openapi.json` request and response schemas match the DTOs; the TypeScript and Dart projections are regenerated and fresh (`openapi-freshness` gate, `check-openapi-response-schemas.mjs`); a schema without `additionalProperties: false` semantics for a request body fails review. |
| End-to-end (Playwright) | Portal form shows the typed field error for one in-scope operation. Not anchorable today (PATH-GAP: no portal test path in the D4 write set); verified manually until the catalogue is reconciled. |
| Device (Flutter integration) | Typed failure rendering on the auth screens. Not anchorable (PATH-GAP); native profile is disabled. |
| Load / performance | Validation cost at the 100-item collection bound under 5 ms p95 (provisional until LB-33); an oversized body is rejected before parsing work. |
| Security | Mass-assignment, prototype-pollution and oversized-input negative cases; cross-tenant id returns the same outcome as an absent id. |
| Mutation proof | Remove `forbidNonWhitelisted`, an `@ArrayMaxSize` or an authority rejection; watch the anchor fail; restore; watch it pass. Keep the logs. |

**Gates that must pass:** `pnpm --filter backend test` with the coverage gate 99/99/99/81 (lines/statements/functions/branches), `tsc --noEmit` (ts-jest is transpile-only, so type errors are caught only here), lint 0/0, god-file caps (backend `*.service.ts` at most 200 lines, `*.controller.ts` at most 150; specs exempt; extract to `-helper.ts` or `-guard.ts`), `bash scripts/ci-local-gates.sh`, the semgrep ratchet (`scripts/semgrep-invariants-ratchet.sh`, count never above `.semgrep-baseline`). Canonical battery: check `docker info` first (a dead daemon gives a false green), then `node scripts/canonical-backend-verification.mjs run` and, immediately before reporting, `... check`.

---

## DevSecOps & Supply Chain

| STRIDE | Threat and control |
|--------|--------------------|
| Spoofing | Authority fields cannot be supplied; principal comes from intake (Feature 51). |
| Tampering | Unknown/extra fields rejected, not stripped; types coerced only where the DTO defines it. |
| Repudiation | A rejected request leaves a redacted operational signal with request id; no business audit fact. |
| Information disclosure | Typed failure carries field paths only; no values, stack, Prisma text or existence signal. |
| Denial of service | Body, depth and collection bounds; oversized input rejected before parsing work; per-route abuse budget. |
| Elevation of privilege | Mass-assignment of `role`, `tenant_id`, `is_admin` rejected; tested per operation. |

**OWASP mapping.** API Top 10: API3 Broken Object Property Level Authorization (mass assignment, excessive data exposure), API4 Unrestricted Resource Consumption, API8 Security Misconfiguration (pipe settings), API9 Improper Inventory (DTO/OpenAPI freshness). ASVS V5 (validation, sanitization), V13 (API).

**SAST/DAST/semgrep.** Add or confirm a rule in `.claude/semgrep/brightpath-invariants.yml` flagging a controller `@Body()` typed as `any`/inline object and any `ValidationPipe` override that disables `whitelist` or `forbidNonWhitelisted`; findings may never exceed `.semgrep-baseline`. DAST: staging fuzz of the proposed-ENABLED list-A routes (LB-34).

**Secrets.** No secrets in DTO examples or Swagger examples; examples use synthetic data. **Dependencies.** No new runtime dependency; `class-validator` and `class-transformer` already pinned in `backend/package.json`; any version change goes through the Dependabot policy (monthly, at most 2). **SBOM / signed release.** No change to the SBOM; the DTO set is part of the tested artifact bound by the release decision (ADR-007, proposed). **Least privilege.** Validation runs before any database role is used; service_role is not touched by a rejected request.

---

## Code Quality & Consistency

- **Layering.** controller (thin, DTO-bound) -> service -> helper; validation in DTO classes and shared validators under `backend/src/common/`; no inline validation in services.
- **Error envelope.** Validation failures use the shared filter and registered codes (LB-11 registry); no ad hoc `BadRequestException('...')` strings in new code.
- **Reuse.** Existing: `app-setup.ts` global `ValidationPipe`, `common/dto/pagination.dto.ts`, `common/filters/http-exception.filter.ts`, `common/errors/`, `common/exact-money.decorator.ts`, `common/canonical-currency.decorator.ts`, `common/dto/int4-write-bounds.spec.ts` pattern. New validators go beside them.
- **Naming.** DTO classes `<Verb><Noun>Dto` and `<Noun>ResponseDto`; spec files `*.spec.ts` beside the unit; helper files `-helper.ts`.
- **File-size caps.** Backend `*.service.ts` at most 200 lines, `*.controller.ts` at most 150, spec files exempt; over-limit work is extracted to a new `-helper.ts`/`-guard.ts`.
- **Generated code.** `backend/openapi.json`, `packages/shared` and `packages/dart-sdk` projections, `apps/portal/src/integrations/supabase/types.ts`, `client.ts` and `supabase/config.toml` are never hand-edited.
- **Consistency with siblings.** Same error-code style as [Feature 51](feature-51-api-authority.md) and [Feature 56](feature-56-api-replay.md); same pagination bound as [Feature 52](feature-52-api-cohort-export.md).

---

## UX Content, Design System & Accessibility

- **Components.** Portal (MUI v7 only, `sx`/`styled()`, no Tailwind): `TextField` with `error`/`helperText`, `Alert` for non-field failures; native: Material 3 text fields with error text.
- **Information architecture.** Errors appear next to the field; a summary at the top lists invalid fields with links that move focus.
- **Copy.** Plain language that says what to do: "Name must be 100 characters or fewer." not "Validation failed". Never echo the rejected value; never say "unknown field" to end users (the developer-facing code carries that).
- **Localisation and RTL.** Messages keyed for translation; English only in V1 (OWNER-UX-001); layout uses logical properties so RTL needs no rework.
- **Responsive and low bandwidth.** Field errors rendered from the first failure response, no extra round trip; no layout shift on error.
- **WCAG 2.2 AA checks.** Keyboard: Tab order reaches the first invalid field; screen reader: error text associated via `aria-describedby`, summary announced with `role="alert"`; contrast at least 4.5:1 for error text; targets at least 24 CSS px (web) and 48dp (native); error not conveyed by color alone. Tested with axe in the portal suite once a portal test path is declared (PATH-GAP) and by manual screen-reader pass until then.

---

## Compliance & Data Governance

| Topic | Position |
|-------|----------|
| Data classes and minimisation | Rejected payloads are not retained or logged; only the field path and code are recorded. Validation reduces collection to what the operation declares. |
| Lawful basis and consent | Not applicable to validation itself; each operation's basis is owned by its module and LB-08. |
| Retention and deletion | No retained artifact. Tightening a bound never mutates stored data without a migration and a read-only impact report first. |
| Subject access / export | Not applicable. |
| Cross-border transfer | None; no data leaves for validation. Sentry (if enabled) receives no request body (LB-26 scrubbing). |
| Processor obligations | None new. |
| Audit trail | Operational signal only; no business audit fact for rejected requests. |
| Links | LB-08 (legal and privacy matrix, OPEN pending counsel), LB-26 (telemetry), OWNER-API-001. |

---

## Documentation & Support

- **API documentation.** Swagger decorators on every request/response DTO; examples synthetic; error responses documented with the registered codes. `docs/architecture/specs/API_DESIGN_SPEC.md` updated if the status mapping decision changes.
- **Guides.** A short developer guide "Adding an operation DTO" (decorators, bounds, authority-field denylist, response mapper) in `docs/`.
- **Runbook.** "Validation failures spike" entry (see Observability).
- **Release notes.** Note any tightened bound and the mixed-client window.
- **Training and support.** Support script: how to read a correlation id and which codes are client defects vs data problems; no end-user manual change in V1.

---

## Blueprint Reconciliation

BLUEPRINT.md spans behind this feature: 14.3 "Input, output and evolution" (`BP-CAND-0387`, span `BP-SPAN-0610`, line 3092 onward) and 14.4 "Response and error contract" (typed failure, generated TypeScript and Dart targets). Disposition of candidate 0387: `ACCEPTED`; requirement `BP-BLUEPRINT-0387-001` is `APPROVED_REQUIREMENT` in `PRODUCT_REQUIREMENT_REGISTER.csv` under `FULL_SCOPE_PROPOSAL_UNAPPROVED`, with all twelve profile cells `PENDING` (the registered label is a preparer label, not approval).

| # | Blueprint statement | Counter-evidence or conflicting source | Resolution |
|---|---------------------|----------------------------------------|------------|
| 1 | "The target requires every route to use class-validator/class-transformer DTOs" | No test proves that every route binds a request DTO and a response schema: `controller-contract-invariants.spec.ts` currently inspects query and route-registration shapes only | RESOLVED by FR-001: the invariant is extended in D3 (`backend/src/common/controller-contract-invariants.spec.ts`); until then "every route" is a target, not a current-state claim (BP-TRUTH-AC-001) |
| 2 | "whitelist and reject unknown input by default" | `app-setup.ts` already sets `whitelist` and `forbidNonWhitelisted`; `auth.dto.spec.ts` proves it for `UpdateSessionSettingsDto` only | RESOLVED: current global pipe conforms; per-operation proof is the D3/D5 anchors |
| 3 | "return only the minimum operation-specific response DTO" | Many services return Prisma rows; `ResponseInterceptor` wraps but does not project | OPEN, decision `OWNER-API-001` (scope of the response-DTO migration for list A) and registry LB-11; list-A operations are mandatory, others follow their module features |
| 4 | Blueprint 14.4 requires typed failure codes preserved by generated TS and Dart | Existing `HttpExceptionFilter` emits `success:false` with free-text message; `ErrorCode` enum has domain codes but no validation namespace | OPEN, decision `OWNER-API-001`: envelope owned by LB-11; this feature registers the validation codes only |
| 5 | Blueprint says OpenAPI-generated TypeScript projection and its pinned gate "remain an activation blocker" | CLAUDE.md rule 4 allows regeneration only through pinned scripts | OPEN, owner: generation lane; recorded as a precondition for D5 and not asserted done here |
| 6 | HTTP status vocabulary (400 vs 422 vs 413) | `API_DESIGN_SPEC.md` baseline vs current filter | OPEN, decision `OWNER-API-001`; interim: 400 and 413 as today |
| 7 | PATH-GAP: D4 write set lists Flutter auth screens and portal pages but declares no Dart or portal test file | `check_specs.py` and the graph grammar allow an anchor only in a declared write path | OPEN, owner: graph catalogue reconciliation (a reviewed catalogue change; D1 cannot rewrite the catalogue). Until then D4 anchors are backend journey cases and the UI rendering of typed failures is verified manually in D5 evidence |

No contradiction with owner decisions of 2026-10-07 or with FIRST_SCHOOL_PORTAL_V1: OWNER-API-001 (Option A, list A only) is consistent with scoping the mandatory response-DTO migration to list-A operations. Neighbouring existing cases that cover part of the behavior (not reused as full proof): `backend/src/auth/dto/auth.dto.spec.ts` ("still rejects a truly unknown field (forbidNonWhitelisted)"), `backend/src/common/dto/int4-write-bounds.spec.ts`, `backend/src/common/filters/http-exception.filter.spec.ts` ("Validation errors ...").

---

## Acceptance Criteria (Gherkin)

### US-53.1 — Hostile input is rejected before any write

#### Scenario: Hostile payload is rejected before persistence and only the operation DTO is returned (BP-BLUEPRINT-0387-AC-001; requirement BP-BLUEPRINT-0387-001)
*   **Given** I am an authenticated principal with a role that is allowed to call an in-scope operation
*   **And** the operation has a request DTO with a declared collection maximum and an authority-field denylist
*   **When** I send a body with an unknown field nested inside an array element
*   **And** a collection one element above its declared maximum
*   **And** a caller-supplied `tenant_id`, `role` and `created_by`
*   **And** an invalid cross-field combination (end before start)
*   **Then** the API rejects each variant with a typed validation failure naming the field path and not the value (HTTP status per OWNER-API-001; interim 400, or 413 when a body limit is hit, as today)
*   **And** no service, repository, audit, idempotency, outbox or provider call runs and no row is written
*   **And** a valid request to the same operation succeeds and its body contains exactly the fields of the response DTO and no persistence column outside it
*   **And** the failure body contains no stack trace, Prisma text or identifier of another principal

---

## Test Coverage Map

One row per ac_map entry of every graph task. Anchors are the graph grammar; the same list is in `features/anchors/BPB-API-DTO-ERRORS.json`. D1 is a specification task and uses only `SPEC-CASE requirement-trace`. D2 and D5 use the new files `backend/src/common/graph-api-dto-errors-policy-helper.spec.ts` and `backend/src/common/graph-api-dto-errors-acceptance.spec.ts`; D3 and D4 use files declared in their write paths. Portal and Flutter UI files in the D4 write paths declare no test file, so no UI-level anchor can be assigned (see Out of Scope and Blueprint Reconciliation, item PATH-GAP).

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| Hostile payload is rejected before persistence and only the operation DTO is returned | D1 | `BP-BLUEPRINT-0387-001` | `BP-BLUEPRINT-0387-AC-001` | `SPEC-CASE requirement-trace` |
| Hostile payload is rejected before persistence and only the operation DTO is returned | D2 | `BP-BLUEPRINT-0387-001` | `BP-BLUEPRINT-0387-AC-001` | `JEST-CASE backend/src/common/graph-api-dto-errors-policy-helper.spec.ts::BPB-API-DTO-ERRORS policy input BP-BLUEPRINT-0387-AC-001 rejects an input policy that omits a request DTO, a response schema or the authority-field denylist` |
| Hostile payload is rejected before persistence and only the operation DTO is returned | D3 | `BP-BLUEPRINT-0387-001` | `BP-BLUEPRINT-0387-AC-001` | `JEST-CASE backend/src/auth/dto/auth.dto.spec.ts::BPB-API-DTO-ERRORS primitive BP-BLUEPRINT-0387-AC-001 rejects unknown nested fields, oversized collections, authority fields and invalid cross-field combinations before persistence` |
| Hostile payload is rejected before persistence and only the operation DTO is returned | D4 | `BP-BLUEPRINT-0387-001` | `BP-BLUEPRINT-0387-AC-001` | `JEST-CASE backend/src/auth/auth.controller.spec.ts::BPB-API-DTO-ERRORS journey BP-BLUEPRINT-0387-AC-001 rejects a hostile payload over HTTP with a typed failure, writes nothing and returns only the response DTO` |
| Hostile payload is rejected before persistence and only the operation DTO is returned | D5 | `BP-BLUEPRINT-0387-001` | `BP-BLUEPRINT-0387-AC-001` | `JEST-CASE backend/src/common/graph-api-dto-errors-acceptance.spec.ts::BPB-API-DTO-ERRORS acceptance BP-BLUEPRINT-0387-AC-001 mutating forbidNonWhitelisted, an ArrayMaxSize or an authority-field rejection fails this case` |

**Existing cases reused (verified present in the live repository when this spec was written):**

- none; every D3/D4 anchor names a new case to be added to a declared spec file

All other anchors are new cases to be written; the existing neighbours that cover part of the behavior are cited in the Blueprint Reconciliation section.

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement feature 53 from @features/feature-53-api-dto-errors.md on branch `feature/53-api-dto-errors`.

Work layer by layer in graph order: D2 policy-input boundary (nonactivating), D3 server primitives, D4 joined journey, D5 acceptance. Do not start a phase before its predecessor evidence exists.
Map every Gherkin scenario to its anchors in the Test Coverage Map and in features/anchors/BPB-API-DTO-ERRORS.json; every anchor must exist and pass in its canonical check. Reuse the existing cases listed there.
Respect CLAUDE.md: tenant plus school/resource predicates inside the query, DTO validation, OpenAPI regeneration, MUI on web, Flutter native, no direct Supabase calls from clients, no new feature activation without a signed release profile.

Do not implement behavior not in this spec. Anything marked OPEN stays denied or disabled until its decision id is answered.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-API-DTO-ERRORS.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- None: every file this feature edits is already a declared write path, and its new tests are listed under `new_paths`.

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated
- [ ] isolation / authorization negative tests pass
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] every FR (FR-001 to FR-008) is satisfied and every Success Criterion (SC-001 to SC-006) is met, with retained evidence
- [ ] mutation proof (revert, watch fail, restore, watch pass) is retained for each control named in the Success Criteria
- [ ] every OPEN item has a recorded decision id or stays denied/disabled; nothing here is claimed ENABLED or released
- [ ] `backend/openapi.json` and the generated TypeScript and Dart projections are regenerated through the pinned scripts and the freshness gate passes

---

## Out of Scope

- The typed error envelope, error-code registry and identifier contract themselves (`BP-ERROR-CONTRACT-001`, `BP-IDENTIFIER-CONTRACT-001`, LB-11) — owned by the release-authority lane; this feature only registers validation codes.
- Credential intake, CSRF and Origin policy — [Feature 51](feature-51-api-authority.md).
- Replay and idempotency semantics — [Feature 56](feature-56-api-replay.md).
- Pagination completeness and export cohorts — [Feature 52](feature-52-api-cohort-export.md).
- File reservation and issuance DTOs — [Feature 54](feature-54-api-file-issuance.md).
- Making disabled (non-list-A) routes DTO-strict — owned by each module feature.
- Portal and Flutter UI test files (PATH-GAP): UI rendering of typed failures is specified under Screen Requirements but cannot be anchored until the catalogue declares test paths.
- Any activation, profile enablement or release claim; this feature is non-activating.
- The effective client contract, generated projections and release artifacts — [Feature 35 — Surface Contracts](feature-35-surface-contracts.md); the typed offline envelope that carries rejected states — [Feature 39](feature-39-typed-offline.md).

---

## Release Status

| Row / control | Status |
|---------------|--------|
| `BP-BLUEPRINT-0387-001` (DTO strictness, control prerequisite) | Referenced control for every proposed-ENABLED list-A row; not itself an enabled row. All twelve profile cells `PENDING`; waits on the independent subset review (LB-06) and owner approval of FIRST_SCHOOL_PORTAL_V1. |
| `BP-ERROR-CONTRACT-001` | Waiting on OWNER-API-001 receipt and LB-11 registry. |
| OpenAPI-generated TypeScript projection gate | Waiting on the generation lane; activation blocker per BLUEPRINT.md 14.3. |
| Native (Flutter) rendering of typed failures | Post-launch: the first-school profile is portal-only. |

**Global-criterion applicability (BP-GLOBAL-AC-013).** Register cells read on 2026-10-09 from `PRODUCT_REQUIREMENT_REGISTER.csv`: `BP-BLUEPRINT-0387-001` (FULL_SCOPE_PROPOSAL_UNAPPROVED): PENDING cells BP-GLOBAL-AC-001, 002, 003, 004, 005, 006, 007, 008, 009, 010, 011, 012. A `PENDING` cell blocks activation of its row in any profile. Before a profile may enable a row of this feature, every PENDING cell of that row MUST be resolved to `APPLIES` with the evidence named in this spec or to `N/A:<decision-receipt-ref>` (for example an RG-* receipt group of OWNER_DECISIONS_2026-10-07, effective only once TRUST-R2 has landed); a bare `N/A`, a family-level inheritance or an omitted cell is not acceptable. This spec does not resolve any cell; the register changes only through the governed rebind.

**Activation blockers from the register (generated).** 1 of the 1 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer: only when all three parts below hold on the exact artifact; this document alone produces none of them.

### 1. Specification integrity

Objective evidence that this spec is the correct, current, complete-enough expression of the intended outcome:

- The requirement text is `BP-BLUEPRINT-0387-001` (APPROVED_REQUIREMENT, control prerequisite) and BLUEPRINT.md 14.3 span `BP-SPAN-0610`; every FR cites it, and the Blueprint Reconciliation table records each counter-fact found in the live repository (global pipe already conforms; response-DTO projection and typed envelope do not).
- It agrees with OWNER-API-001 (DECIDED 2026-10-07, Option A, list A only) and FIRST_SCHOOL_PORTAL_V1 (control prerequisite, never enabled by itself); no owner decision is contradicted.
- The assumed starting point was checked against code: `app-setup.ts` sets `whitelist`, `forbidNonWhitelisted` and `transform`; `auth.dto.spec.ts` proves unknown-field rejection for one DTO; `http-exception.filter.spec.ts` shows the interim envelope.

Evidence that would prove it wrong (falsifiers):

- A hostile-payload test against an in-scope operation that persists a row, an audit fact or a provider call falsifies the zero-write claim.
- An operation that returns a field outside its response DTO, or accepts `tenant_id`/`role` from the body, falsifies FR-004 and FR-006.
- Discovery that LB-11 chooses a different status mapping or envelope falsifies the interim 400/413 choice (recorded OPEN, not hidden).
- A DTO looser than its column that surfaces as a 500 falsifies the data-model alignment rule.

### 2. Implementation conformance

Chain per requirement (requirement, acceptance criterion, decision, implementation boundary, independent evidence, production signal, recovery control). Signal, recovery and verification wording is taken from the graph plan for `PRODUCT-D1-BPB-API-DTO-ERRORS`:

- **Production signal (plan):** safe validation/error-code distribution and client contract decode failures
- **Recovery control (plan):** Reject incompatible payloads without effects and surface typed correction/reconciliation; restore the last compatible generated contract or roll forward both clients.
- **Verification recipe (plan):** Send unknown nested fields, over-limit arrays, semantically invalid combinations, authorization probes and indeterminate effects; assert exact generated error code/status/recovery identities with no secret or existence leak.

| Requirement | Acceptance criteria | Decision | Implementation boundary | Independent evidence |
|-------------|---------------------|----------|-------------------------|----------------------|
| `BP-BLUEPRINT-0387-001` | `BP-BLUEPRINT-0387-AC-001` | `DECISION::BP-BLUEPRINT-0387-001` | `backend/src/auth/**` and `backend/src/common/**` (pipe, filters, DTO helpers, mappers); `apps/flutter/lib/features/auth/screens/**` for typed-failure rendering | `backend/src/common/graph-api-dto-errors-acceptance.spec.ts`; D2 `backend/src/common/graph-api-dto-errors-policy-helper.spec.ts`; D3/D4 cases above |

**Detect, contain, reverse.**

- **Detect.** `validation_rejected_total` by operation class and code; a spike alert; the controller-contract invariant test in CI; the OpenAPI freshness gate.
- **Contain.** No flag may relax validation. Containment is the release-admission boundary (deny the operation) or reverting the DTO change; the profile gate keeps disabled routes unreachable.
- **Reverse.** Revert the DTO and regenerate the projections in the same revert; no data migration to undo. A tightened bound that breaks a legacy client is reversed through the documented mixed-client window, never by silently loosening.

### 3. Completion path

| State | What makes it true for this feature |
|-------|-------------------------------------|
| IMPLEMENTED | Every D2 to D5 anchor in `features/anchors/BPB-API-DTO-ERRORS.json` is written and the code has landed through short-lived `feature/53-*` branches into `dev` by pull request; D2 first, then D3, D4 and D5, each from current `dev`. |
| VERIFIED | Every anchor passes in its canonical check on the exact tree: backend battery run then check (Docker daemon verified first), coverage gate 99/99/99/81, `tsc --noEmit`, lint, OpenAPI freshness, the semgrep ratchet, and the retained revert-fail-restore-pass mutation log for each guard named in the Success Criteria. |
| CODE-CONVERGED | The frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H are valid (MASTERPIECE_WORKFLOW); the sweep counter proves this state only. |
| RELEASE-READY | The exact artifact (tree hash plus catalogue digest) carries regenerated `backend/openapi.json` and projections that pass freshness; the staging smoke test (LB-30) exercises the list-A hostile-payload suite; the runbook entry "validation failures spike" is present; the signed profile decision (ADR-007) admits the operations. |
| PRODUCTION-COMPLETE | Reached only together with the list-A rows once they are actually enabled (today proposed ENABLED in a draft, unapproved profile): the artifact is deployed, hostile-payload probes in the observation window return typed 4xx with zero writes, `validation_rejected_total` is stable, and every follow-up has an owner. This feature has no row of its own to enable. |

**Owned follow-ups and FIXED-NOT-LIVE.** Nothing here may be called FIXED-NOT-LIVE without a named owner action:

- LB-11 registry and envelope (release-authority lane): owner Milton Adina (owner), receipt TRUST-R1; status mapping 400/422/413 (OWNER-API-001 follow-up).
- OpenAPI-generated TypeScript projection gate (generation lane) before D5 can close: until then D5 evidence is limited to the Dart-covered freshness check, so closure is FIXED-NOT-LIVE.
- PATH-GAP catalogue reconciliation for UI test paths: owner, graph lane.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
