# Feature: Surface Contracts: Effective Blueprint, Surfaces, Client Contract and Release Artifacts

**Feature ID:** 35  
**BrightPath feature:** BPA-SURFACE-CONTRACTS
**Branch pattern:** `feature/35-surface-contracts`  
**Status:** Draft  
**Created:** 2026-10-09  
**Input:** Make it mechanically provable which Blueprint bytes are effective, that each delivery surface (marketing, portal, PWA, native) stays on its own technology and credential path, that both client languages observe one versioned NestJS wire contract, and that a release is a complete immutable artifact set whose old and new clients coexist and can be recovered  
**Graph tasks:** PRODUCT-D1-BPA-SURFACE-CONTRACTS (spec) · PRODUCT-D2..D5-BPA-SURFACE-CONTRACTS (implementation)  
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-26](feature-26-native-session-custody.md) `PRODUCT-D3-BPA-NATIVE-SESSION-CUSTODY` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Co-delivered cluster (mutual D3 prerequisites, delivered together): 26. Functional context (informative, not graph edges): none within this batch; consumed by [Feature 34 — Session Custody](feature-34-session-custody.md) and [Feature 39 — Typed Offline](feature-39-typed-offline.md); ADR-007 acceptance (TRUST-R2) gates activation
**Related:** PRODUCT_SPEC BP-BLUEPRINT-0001-001, 0002-001, 0003-001, 0006-001, 0008-001, BP-CLIENT-CONTRACT-SYMMETRY-001, BP-RELEASE-ARTIFACT-001, BP-RELEASE-COEXISTENCE-001 (parent BP-RELEASE-MANIFEST-001); ADR-001, ADR-005, ADR-007 (A1, A2, A4, A7); owner decisions OWNER-ARTIFACT-001, OWNER-API-001, J-C16, J-C18; CLAUDE.md rules 1-4 and 10; release profile FIRST_SCHOOL_PORTAL_V1 sections 4, 8 and 10

---

## User Stories

### US-35.1: Know exactly which Blueprint and ledger are effective
**As an** engineering reviewer  
**I want** a Blueprint replacement, a stale manifest span or an unsupported completion claim to be ineffective until it is bound to exact bytes, a Git blob/commit and an authorized signer  
**So that** no mutable version string or prose can silently supersede the approved authority and dependent work returns to the earliest affected phase when a conflict appears

**Priority:** P1  
**Independent test:** Change one byte of BLUEPRINT.md while keeping its approval reference; the verifier reports the replacement ineffective and keeps the previous document effective  
**Acceptance scenarios:** see ### US-35.1 under Acceptance Criteria

### US-35.2: Each surface stays on its assigned technology and custody boundary
**As a** platform owner  
**I want** marketing to render SSR/static public pages, the portal to render MUI v7 admin flows, Flutter to ship phone-native widgets only, and the PWA to claim only its profile-approved subset  
**So that** a WebView, a desktop Flutter target, Tailwind in a new web screen or portal UI embedded in Flutter fails structural review before it can ship

**Priority:** P1  
**Independent test:** Add a Tailwind class to a new portal screen in a scratch branch and a desktop target to the Flutter project; both structural checks fail  
**Acceptance scenarios:** see ### US-35.2 under Acceptance Criteria

### US-35.3: Every surface reaches one backend through its approved credential path
**As a** security reviewer  
**I want** browser requests to use the same-origin /api BFF with the opaque session cookie and Flutter to use its native Bearer, with no direct client business-provider traffic and no mixed credentials  
**So that** the canonical NestJS principal and authorization model is the only route to business data on every surface

**Priority:** P1  
**Independent test:** Send one request with cookie plus Bearer and one browser call to a provider data API; both are rejected, and a clean same-origin request succeeds  
**Acceptance scenarios:** see ### US-35.3 under Acceptance Criteria

### US-35.4: One versioned wire contract for both client languages
**As a** client developer  
**I want** TypeScript and Dart projections to be reproducible from the one NestJS OpenAPI source and CI to fail when a DTO changes without regeneration  
**So that** web and native never drift and old and new clients keep their semantics across a change

**Priority:** P1  
**Independent test:** Alter one DTO without regenerating; the freshness gate fails. Regenerate both projections; it passes and old-client fixtures still decode  
**Acceptance scenarios:** see ### US-35.4 under Acceptance Criteria

### US-35.5: A release is one complete, immutable artifact set
**As a** release owner  
**I want** one manifest to bind every deployable member (backend build and config, portal assets, marketing assets, migrations, OpenAPI and client projections, locks and SBOM, provenance) with digests, compatibility bounds and target environment  
**So that** substituting, omitting or adding any member, or serving a mutable tag, fails admission before exposure while the previous admitted set stays intact

**Priority:** P1  
**Independent test:** Replace one member digest, omit one required member and add one unlisted binary in a rehearsal; each is refused and the previous set still serves  
**Acceptance scenarios:** see ### US-35.5 under Acceptance Criteria

### US-35.6: Old and new clients coexist and recovery is rehearsed
**As a** release owner  
**I want** compatibility evidence for exact old and new web and native clients against every supported server, API, schema and profile state, including a device returning offline after the window  
**So that** migrations run in expand/backfill/contract order, destructive cleanup never precedes old-client retirement and recovery selects a compatible last-known-good set or a rehearsed forward fix

**Priority:** P1  
**Independent test:** Run the old and new client fixtures against expand, backfill and contract schema states; contract before old-client retirement is refused  
**Acceptance scenarios:** see ### US-35.6 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-BLUEPRINT-0001-001): A Blueprint is effective only when its exact bytes, bound Git blob/commit and an authorized approving signer all match the recorded approval; changing one byte, the bound blob/commit or the signer MUST leave the replacement ineffective and preserve the previously effective document.
- **FR-002** (BP-BLUEPRINT-0001-001): A mutable version string, header or date MUST NOT supersede prior authority and MUST NOT be accepted as evidence of effectiveness.
- **FR-003** (BP-BLUEPRINT-0002-001): A manifest with a stale span, a missing trace target or an unresolved review objection MUST be rejected, the objection MUST be preserved and anchor admission MUST be prevented; a receipt for the wrong effective profile or date MUST NOT authorize the document.
- **FR-004** (BP-BLUEPRINT-0002-001): A material conflict MUST return dependent work to the earliest affected phase, and an engineer decision outside delegated competence MUST NOT override applicable owner, legal, privacy or safety authority.
- **FR-005** (BP-BLUEPRINT-0003-001): Each built surface MUST be inspected: marketing renders public SSR/SSG pages, the portal renders administrative MUI v7 flows, Flutter packages phone-native widgets, and the PWA claims only its selected supplemental journey subset.
- **FR-006** (BP-BLUEPRINT-0003-001): A WebView-based native shell or a desktop (Windows/macOS) Flutter target MUST fail structural review; desktop users are served by the portal/PWA.
- **FR-007** (BP-BLUEPRINT-0006-001): New web screens MUST use MUI v7 (`sx`/`styled()`) and MUST NOT add Tailwind; portal or MUI UI MUST NOT be embedded in Flutter; Flutter MUST NOT gain a desktop target; each violation MUST fail a structural check.
- **FR-008** (BP-BLUEPRINT-0006-001): Native and web accessibility MUST be tested separately; passing one does not satisfy the other.
- **FR-009** (BP-BLUEPRINT-0008-001): Portal and PWA requests MUST use the same-origin `/api` route with the opaque HttpOnly session cookie; Flutter MUST use its native Bearer to NestJS only; a client MUST NOT call provider database, RPC, Edge Function, Realtime or general Storage APIs for business data.
- **FR-010** (BP-BLUEPRINT-0008-001): A request carrying both the portal cookie and a Bearer credential, or a Bearer request to an operation whose catalogue entry names only BFF_SESSION, MUST be rejected before any business effect (ADR-005 item 6; ADR-007-A7).
- **FR-011** (BP-CLIENT-CONTRACT-SYMMETRY-001): The checked-in TypeScript projection (`packages/shared`) and Dart projection (`packages/dart-sdk`) MUST be reproducible from the pinned generation of `backend/openapi.json`; a DTO change without regeneration MUST fail CI (`openapi-freshness`).
- **FR-012** (BP-CLIENT-CONTRACT-SYMMETRY-001): After regeneration, old and new clients MUST be shown to preserve wire semantics for unchanged operations; generated client code MUST NOT be hand-edited.
- **FR-013** (BP-RELEASE-ARTIFACT-001): One manifest MUST bind the complete artifact set: backend build and runtime configuration, portal/PWA and marketing assets with routing and headers, each admitted Android/iOS binary and channel, OpenAPI and TypeScript/Dart projections, ordered migrations, Edge/cron/queue/storage-policy artifacts when used, lockfiles/SBOM, provenance receipts and the versioned subprofiles; an absent surface MUST be explicit `N/A:<decision-receipt-ref>`.
- **FR-014** (BP-RELEASE-ARTIFACT-001): Each member MUST carry media type, digest, build source/provenance, compatibility bounds and target environment; a mutable tag, branch name, deployment URL or repository hash alone MUST NOT suffice, and evidence identity is the git tree hash plus the catalogue digest (J-C18).
- **FR-015** (BP-RELEASE-ARTIFACT-001): Substituting, omitting or adding a member, or serving a mutable tag under the same name, MUST fail admission before exposure and leave the previous admitted set and its recovery evidence intact.
- **FR-016** (BP-RELEASE-COEXISTENCE-001): The ADR/schema MUST define minimum and maximum compatible server, web, native, API, SDK, database and manifest versions and the measured old-client deprecation window; activation MUST prove old/new clients against old/new server and schema states, including offline return after the window and store rollout lag.
- **FR-017** (BP-RELEASE-COEXISTENCE-001): Migrations MUST follow expand, backfill, contract order; destructive cleanup before old-client retirement MUST fail admission; a tenant-bounded backfill that meets ambiguous currency, timezone or identity rows MUST leave them classified-unresolved and MUST NOT activate strict constraints early.
- **FR-018** (BP-RELEASE-COEXISTENCE-001): Recovery MUST select a content-addressed last-known-good compatible set or perform a rehearsed forward recovery, never routing an incompatible client or lowering a security/version floor; rollback and forward recovery are rehearsed on both sides of the declared point of no return.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0001-001`, `BP-BLUEPRINT-0002-001`, `BP-BLUEPRINT-0003-001`, `BP-BLUEPRINT-0006-001`, `BP-BLUEPRINT-0008-001`, `BP-CLIENT-CONTRACT-SYMMETRY-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-RELEASE-ARTIFACT-001`, `BP-RELEASE-COEXISTENCE-001` | CONTROL_PREREQUISITE / PILOT_TEMPLATE_UNAPPROVED | 007, 010..013 | 001..006, 008..009 |

---

## Assumptions

- The catalogue binds 8 requirements to this feature (6 Blueprint-derived controls and 2 release controls whose parent is BP-RELEASE-MANIFEST-001); the manifest, operation-catalogue and TCB controls are owned by [Feature 39](feature-39-typed-offline.md) and are not re-specified here.
- FIRST_SCHOOL_PORTAL_V1 is portal-only; native artifacts are `N/A:<decision-receipt-ref>` in its artifact manifest and Edge functions are none deployed (J-C16). The controls still apply as the structural guards that keep that statement true.
- ADR-007 is Proposed; its amendments A1-A7 are decided but take effect in the ADR text at TRUST-R2. No signed manifest, key registry or enforcer exists, so artifact admission here is specified and proved in test identities only.
- Evidence identity for a release is the git tree hash plus the catalogue digest (J-C18); staging and production record their own commits.
- Generated clients are never hand-edited (CLAUDE.md rule 4); only the pinned generation scripts replace them, followed by a whole-diff review.

## Edge Cases

- Approval receipt present but for a different effective date: treated as no receipt.
- Lockfile unchanged but toolchain version bumped: evidence invalidated.
- Artifact member present twice with different digests: admission refused (duplicate).
- Surface intentionally absent (for example native): requires an explicit N/A receipt; silence is a failure.
- Generated client regenerated on a machine with a different generator version: the freshness check pins the version (openapitools 7.20.0) and fails on drift.
- Old client returns after the deprecation window: server answers the typed upgrade-required response; offline queues stay locked, not replayed.
- Backfill interrupted halfway for one tenant: other tenants are unaffected; the resumed run is idempotent.
- Preview deployment URL used as an origin: refused; only declared hosts count.

## Success Criteria

- **SC-001**: Every AC row of the eight requirements has a passing anchor in all four implementation tasks (D2-D5).
- **SC-002**: Mutating each of: Blueprint byte, approval blob binding, a manifest span, a surface technology marker, a credential-path rule, a DTO without regeneration, an artifact digest, a lock file and a migration order makes its focused check fail; restoring makes it pass.
- **SC-003**: A rehearsal substitutes each artifact member in turn and every substitution is refused before exposure (zero accepted substitutions).
- **SC-004**: The old/new client matrix runs for every supported combination with zero unexplained failures, and recovery is rehearsed on both sides of the point of no return.

---

## Data Ownership & Isolation

These controls act on repository and release artifacts, not on tenant business data; tenant and school isolation is unaffected and must not be weakened by any check here.

| Rule | Requirement |
|------|-------------|
| **Authority scope** | Manifest, catalogue and artifact records are platform control-plane data with a closed catalogue class and server-derived scope; no caller-selected tenant. |
| **Who may change** | Only the release owner through the signed-manifest path (ADR-007); engineers propose, never self-approve (BP-BLUEPRINT-0002). |
| **Tenant data** | No check reads tenant data; fixtures use synthetic tenants only. |
| **Credential channel** | The credential channel (`BFF_SESSION` or `BEARER`) is derived by the authentication layer after authentication, never from a header, query, claim or payload (ADR-007-A7). |
| **Implementation** | Verification logic lives in `backend/src/common/graph-surface-contracts-policy-helper.ts` (non-activating) and in the backend verdict helpers declared under Agent implementation request (the structural and release checks are `JEST-CASE` specs in `backend/src/common/`, because no product recipe surface admits `scripts/`); existing `scripts/` CI gates may call the same logic; controllers and tests call the helper, they do not duplicate comparisons. |

---

## Key Entities

- **Effective Blueprint binding**: exact bytes digest + Git blob/commit + approving signer + effective date.
- **Reconciliation manifest**: spans, traces, objections and receipts for the Blueprint.
- **Surface descriptor**: surface kind (marketing, portal, PWA, native), technology markers and credential channel.
- **Client contract projection**: OpenAPI source, TypeScript projection, Dart projection, generator versions.
- **Artifact manifest member**: type, digest, provenance, compatibility bounds, environment (or `N/A:<receipt>`).
- **Compatibility matrix**: supported client x server x schema x profile combinations with a deprecation window.
- **Recovery set**: content-addressed last-known-good compatible artifact/profile combination.

---

## API Requirements

No tenant-facing business endpoint is added. Contract verification runs in CI and readiness.

| Surface | Mechanism | Purpose |
|---------|-----------|---------|
| `GET /platform/system/health` (operator only, `PLATFORM_ADMIN`; the public `GET /health` and `GET /health/detailed` probes in `backend/src/common/health.controller.ts` are tenant-data-free `@ReleaseAuthorityProbe` routes and MUST NOT carry operator readiness data; there is no `GET /health/ready`) | existing | Reports artifact identity, catalogue digest, release authority state (currently "down"), never a secret |
| `ReleaseAdmissionGuard` (first global guard) | existing containment | Denies all product operations in a production-class runtime except two marked probes; this feature extends its tests, not its allow list |
| `scripts/check-openapi-freshness.mjs` + `backend/openapi.json` | CI gate `openapi-freshness` | Fails when controllers/DTOs change without `npm run swagger:export` |
| `packages/dart-sdk/tool/regenerate_contract_apis.sh`, `packages/shared` generation | pinned scripts | Only sanctioned way to refresh client projections |

**Upgrade-required and deprecation contract (independent audit addition).** No upgrade-required code exists in the repository today. When a client outside the declared compatibility window calls the API, the server MUST answer one registered typed error (proposed `CLIENT.VERSION.UNSUPPORTED` in the `DOMAIN.CATEGORY.SPECIFIC` registry of `backend/src/common/errors/error-codes.ts`; the HTTP status is fixed once in the registry, OPEN item 4) before any business effect, and every response to a client inside a declared deprecation period MUST carry the standards-compatible machine-readable deprecation headers required by API_DESIGN_SPEC section 5 (`Deprecation` and `Sunset`, plus a `Link` to the migration guide). For Flutter, the upgrade-required outcome is a forced-update behaviour and stays disabled until the signed app-support policy ADR is accepted (API_DESIGN_SPEC section 6; CLAUDE.md: forced-update activation stays disabled and never fails open); until then the native build only logs the compatibility verdict. The portal answers it with a reload of the same-origin bundle, never by discarding unsent work.

Conventions enforced for all APIs referenced by the contract: validated class-validator DTOs, Swagger decorators, bounded lists (<=100), typed error envelope, `intent_id`/`request_id`/`idempotency_key`/`effect_id` per OWNER-API-001 for list A operations, rate limits on public/auth endpoints.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

No end-user screen. Operator surfaces are text/JSON:

- **Release readiness page output** (operator): artifact member table with digest, status and N/A receipts; states loading, empty ("no admitted set"), error (typed reason), denied (403 for non-operators).
- **Portal (MUI v7)**: no new route; structural checks keep new portal screens on MUI.
- **Native (Flutter Material 3)**: no new screen; the structural check keeps the Flutter project phone-only and WebView-free.
- **Accessibility**: operator text readable by screen readers; surface checks report native and web accessibility results separately (BP-BLUEPRINT-0006).

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Control-plane only (closed catalogue class, RLS enabled, no `tenant_id`, server-derived scope, append-only), via `supabase/migrations/`:

- `release_artifact_manifests` (id, environment, tree_hash, catalogue_digest, state, created_at, supersedes) with `release_artifact_members` (manifest_id, type, digest, provenance, compat_min, compat_max, environment, na_receipt).
- `blueprint_effective_bindings` (id, blob_sha, commit_sha, bytes_digest, signer_id, effective_from, superseded_by).
- `client_compat_matrix` (client_kind, client_version, server_min, server_max, schema_min, schema_max, window_ends_at).

Migration discipline (BP-RELEASE-COEXISTENCE-001): expand (additive, nullable or defaulted), backfill (tenant-bounded, resumable, ambiguity classified), contract (strict constraints and removal only after old-client retirement). Reversible until the contract step; the contract step is the declared point of no return and is rehearsed on both sides. Owner decision OWNER-ARTIFACT-001 describes the controlled-release set as "ordered forward-only migrations applied before deploy"; this feature reconciles the two as: reversible expand/backfill, forward-recovery after contract.

---

## Security, Privacy & Offline

**Threats**: Blueprint or ledger tampering; artifact substitution; mutable tag/URL confusion; preview-origin misuse; credential confusion across surfaces; direct client calls to provider business APIs; stale generated clients hiding a breaking change; destructive migration before client retirement.

**PII**: none by design; fixtures are synthetic. **Audit**: manifest admitted/refused with member digests; Blueprint binding changes; contract regeneration with generator version; admission denial reasons (no payloads).

**Offline**: online-only for the controls themselves. They constrain the offline story elsewhere: an old offline client returning after the window is answered with a typed upgrade-required response and its queue stays locked, never replayed against an incompatible server. Native artifacts are `N/A` for the launch profile.

**Abuse/limits**: admission and readiness endpoints sit behind operator authentication (catalogued control-plane capability, no school-content capability) and an application rate limit whose counter is atomic and shared across Vercel instances and fails closed (SECURITY_SPEC 1.2); the per-instance in-memory throttler default is not sufficient. Readiness output never includes a secret, environment value, connection string or tenant identifier.

---

## Non-Functional Requirements

| Area | Requirement |
|------|-------------|
| Latency | Admission/readiness checks run at build and boot; the per-request cost of the guard is O(1) metadata lookup, p95 under 1 ms server time. |
| Build | Contract regeneration plus freshness check completes within the existing CI budget (target under 10 minutes for the affected jobs); pinned versions only. |
| Bundle / device | Zero client bundle cost; the structural checks also guard the portal bundle against Tailwind creep and the Flutter binary against WebView/desktop targets. |
| Scale | Tens of artifact members per release; compatibility matrix of tens of rows. |
| Availability / RPO / RTO | Admission failure keeps the previous admitted set serving; recovery to the last-known-good set within the OWNER-OPS-001 RTO (4 h); manifest tables follow the 24 h RPO. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent. |
| Localisation | Operator text English; digests and versions are locale-free. |
| Accessibility | Surface checks include native and web accessibility separately. |
| Retention | Manifests and receipts are retained as release evidence for at least the life of the controlled release plus the agreed exit period. |

---

## Observability & Operations

- **Metrics**: `release_admission_total{result}`, `artifact_member_mismatch_total`, `openapi_freshness_failures_total`, `client_version_refused_total{reason}`, `coexistence_window_days_remaining`.
- **Logs**: structured and redacted; digests are logged, never secrets or tokens.
- **Alerts / SLO**: alert on any admission refusal in a production candidate, on freshness failure on `dev`/`main`, and on a deprecated client share that does not fall before the window ends.
- **Audit**: manifest and binding transitions are transactional with their receipt (BP-AUDIT-ATOMICITY-001).
- **Runbooks**: "substituted artifact detected", "lock changed", "regenerate clients", "old client returned after window", "rollback vs forward recovery decision".
- **Support tooling**: a read-only manifest viewer for operators; no write path outside the signed-manifest flow.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Reconciliation / recovery |
|---------|-----------|------------------------|---------------------------|
| Artifact member substituted or missing | digest/membership check | Release not exposed | Previous admitted set keeps serving; fix and re-admit |
| Lost response on admission/activation | transition receipt lookup | None (operator CLI shows state) | Reconcile to exactly the committed prior/new state without reapplying |
| Generator drift | freshness gate | CI red | Regenerate with pinned version, review whole diff |
| Interrupted backfill | resumable cursor | None | Resume idempotently; ambiguity stays classified |
| Premature contract migration | admission refuses | Blocked release | Re-order; old clients retired first |
| Old client after window | version check | Typed upgrade-required screen; offline queue locked | Update app/PWA; queue replays only after revalidation |
| Revoked operator mid-admission | live authority recheck | Run stops | Another authorized operator resumes with the same intent |
| Provider/hosting outage during rollout | rollout health | Halt | Rehearsed compatible rollback or forward recovery |

---

## Rollout, Migration & Feature Flags

- **Gating**: controls are blocking gates for any manifest; nothing enables a user operation.
- **Order**: (1) land structural and freshness checks in report-only; (2) pin generator versions; (3) make checks blocking on `dev` and `main`; (4) add artifact-member and matrix checks with the manifest schema when ADR-007 reaches TRUST-R2; (5) rehearse recovery on staging before production.
- **Data import**: none.
- **Flag / kill switch**: report-only vs blocking per check; the production-candidate artifact cannot run with checks off.
- **Rollback**: return a check to report-only through a reviewed change; never delete evidence.
- **Branching**: feature branches from `dev`; `dev` to `main` by provenance-preserving merge commit (ADR-004).

---

## Dependencies, Risks & Open Questions

**Upstream**: ADR-007 acceptance (TRUST-R2), CI billing restored (GitHub Actions) for CI-attested builds (OWNER-ARTIFACT-001). **Downstream**: Features 34 and 39 consume artifact identity and the catalogue digest.

| Risk | Mitigation |
|------|-----------|
| CI-attested builds unavailable | Local receipts do not substitute (OWNER-ARTIFACT-001); date moves instead |
| Hand-edited generated client | Freshness gate and whole-diff review |
| Mutable URL treated as identity | Digest-based identity; tests serve a mutable tag |
| Tailwind or WebView creeps in | Structural checks in CI |

**Open questions**
1. Exact compatibility window length. Owner: release owner after store-rollout measurements (post-launch for native); web window set at staging.
2. Minimum/maximum version fields in the manifest schema. Owner: ADR-007 acceptance (TRUST-R2), due 2026-11-15 checkpoint.
3. Whether the PWA subset is claimed at all (profile says PWA off). Owner: OWNER-UX-001 (decided: no caching service worker).
4. Registered code and HTTP status for the upgrade-required outcome. Owner: engineering lead with LB-11 (error registry), before D4. Recommended default: `CLIENT.VERSION.UNSUPPORTED` with HTTP `426 Upgrade Required` and `retryable: false`, its `safe_details` limited to the minimum supported version and the update target.
5. Write boundary: no task in `PRODUCT_DEVELOPMENT_TASKS.json` lists `supabase/migrations/**` or `backend/prisma/schema.prisma`, so the control-plane tables in Data Model Requirements (`release_artifact_manifests`, `release_artifact_members`, `blueprint_effective_bindings`, `client_compat_matrix`) cannot be delivered inside the current ceilings. Owner: engineering lead (graph lane), before D3. Recommended default: keep the manifest and bindings as signed, content-addressed files verified by `scripts/` gates for the first profile (no table), and add a migration task only if runtime lookup is required.

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-MODULE-PATH-WIDEN** (DECIDED). Per-feature module and test paths outside the declared write sets (PATH-GAP items and 'amend graph write paths' questions): audit, academic, gdpr, hr, mentorship, platform, security/maintenance, attendance pages, sync, scripts/, .github/workflows, vercel.json, portal and Flutter test files. How are they admitted? **Decided value:** Same mechanism as STRUCT-CATALOGUE-REBIND but a separate, per-feature GRAPH-TASKS edit; it is NOT covered by the four-glob rebind and must not be reported as done. Each exact path is added to the owning D2-D5 task before that task starts. Defaults per feature where the spec offers an in-boundary alternative: 02 delivers assessment persistence under feature 01's footprint; 35 keeps manifests and bindings as signed content-addressed files (no table); 37 keeps principal/ anchors as shared-contract proof and records BP-BLUEPRINT-0249-R03, 0274-R04 and 0511-REPORT as unverified at module level; 45 hosts mentorship under backend/src/alumni/** until widened; 75 and 85 deliver pure policy and observe-only admission first; 77 wraps the academic/research-projects prototype through the university facade instead of widening into academic/. Paths to add: 01 backend/src/attendance/** and portal attendance pages; 04 lead route and reviewer screens; 07 clinical-* files and backend/src/sync/* (removal of clinic_visits from ALLOWED_SYNC_TABLES stays a feature 57 obligation); 15 backend/src/audit/** and storage modules; 17 backend/src/hr/** and pages/staff; 24 backend/src/academic/** and backend/src/gdpr/**; 33 backend/src/security/** and backend/src/maintenance/**; 36 platform slug/domain/deletion modules; 46 apps/portal/src/pages/alumni/ operator page; 49, 50, 51, 52, 53, 54, 55, 56 the named portal *.test.tsx and one Flutter widget test path per touched screen; 73 portal OAuth/Bearer files; 76 webhook processor, integrations-webhooks controller/service/DTO and the platform probe/SSRF guard; 78 settings/security/platform audit-read code; 80 scripts/, .github/workflows/, vercel.json and Flutter tests (workflow edits keep the protected-path rules).
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **STRUCT-CLOSED-CLASS** (DECIDED). Approve feature 14's closed catalogue class vocabulary for tables without tenant_id, and classify the control-plane tables proposed by features 35, 40 (ux_evidence_records), 61 (census evidence), 69 (lms_measurement_evidence) and 79 (three header/CSP tables). **Decided value:** Approve exactly three closed classes: PLATFORM_CATALOGUE (global reference data, read-only to tenants), PROVISIONING (tenant creation/activation control records, operator-only) and CONTROL_PLANE (release, evidence and security-operation records, release-tooling or operator write role only, no tenant route). Every such table must declare its class in the migration header and in docs/database-schema.md, name an owner, carry server-derived scope, enable RLS with deny-by-default for tenant roles, and pass an independent authorization review before its first migration; omission of tenant_id without a declared class fails review. Classifications: ux_evidence_records CONTROL_PLANE (release-tooling write only); lms_measurement_evidence CONTROL_PLANE; feature 79 tables CONTROL_PLANE; feature 35 uses signed files for the first profile (no table); feature 61 census evidence stays in the repository as content-addressed files until a later profile needs a table.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-27-2** (DECIDED). Asset-only service worker, portal draft custody, native offline attendance cohort (27, 35 Q3, 40 Q4, 79). **Decided value:** No caching or intercepting service worker; the retirement worker is the only permitted script and caches nothing; no portal draft custody approval in release 1; PWA subset not claimed; the native offline attendance cohort is chosen with the native profile.
- **O-35-1** (DECIDED-PENDING-EVIDENCE). Exact client compatibility window length. **Decided value:** Web: one release (the portal and backend deploy from one HEAD, older bundles get a typed upgrade response); native window set by the release owner after store-rollout measurement when a native profile exists. Evidence that changes it: staging rollout measurements.
- **O-35-2** (DECIDED). Minimum/maximum version fields in the manifest schema. **Decided value:** Include min_supported_build and latest_build per platform and channel plus policy version/digest and effective/expiry times, as API_DESIGN_SPEC section 6 lists; ADR-007 acceptance (TRUST-R2) confirms.
- **O-35-4** (DECIDED). Registered code and HTTP status for the upgrade-required outcome. **Decided value:** CLIENT.VERSION.UNSUPPORTED, HTTP 426, retryable false, safe_details limited to the minimum supported version and the allowlisted update target; registered in the LB-11 registry. Protected APIs reject an unsupported build with the same code.
- **OWNER-ARTIFACT-001-MIGRATIONS** (DECIDED). Feature 35 reconciles OWNER-ARTIFACT-001 ('ordered forward-only migrations applied before deploy') with BP-RELEASE-COEXISTENCE-001's 'reversible until the contract step' expand/backfill/contract discipline. Is the reconciliation accepted? **Decided value:** Accepted with this exact meaning. Every migration is an ordered, forward-only file in supabase/migrations/, applied before the deploy that needs it; production never runs down-migrations. 'Reversible' means each expand and backfill step stays backward-compatible with the previous application release, so rolling the application back needs no schema rollback, and any correction is a new forward migration. The contract step (strict constraints, column or table removal, for example O-11-1 and DC-3) is the declared point of no return. It runs only after a source scan shows zero readers and the old client has retired, is rehearsed on a restored copy, and after it only forward recovery applies.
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
- Unit/policy: effective-binding comparison, manifest span/trace validation, surface descriptor checks, credential-channel decision, artifact-member digest and membership checks, compatibility matrix evaluation.
- Integration: OpenAPI export and generation in a clean checkout; release-admission guard behavior in production-class environments; health-admin detailed readiness.
- Contract: TypeScript and Dart projections reproduce from `backend/openapi.json`; old/new client fixtures decode; error envelope unchanged.
- End-to-end/device: browser same-origin /api journey; native Bearer journey (disabled profile: denial proof).
- Security: cookie-plus-Bearer, direct provider call, preview-origin, substituted digest, mutable tag, forged approval signer.
- Rehearsals: artifact substitution, rollback on both sides of the point of no return, abort with the tested artifact identity.
- Mutation targets: byte comparison, signer check, member digest check, freshness pin, destructive-before-retirement rule.

---

## DevSecOps & Supply Chain

**Baseline for every feature:** backend Prisma runs as `service_role` and bypasses RLS, so every tenant/school/resource-scoped query carries explicit predicates (RLS is the independent second layer). Semgrep rules live in `.claude/semgrep/brightpath-invariants.yml`; new invariant checks are added there, not as one-off scripts. No secret appears in code, fixtures, logs or receipts; keys rotate through the secret store. A new dependency needs a licence check (`scripts/check-production-licenses.mjs`), a frozen lockfile, an SBOM entry (once feature 80, BPB-SECURITY-KEYS-SUPPLY-CHAIN, delivers the SBOM generator; none exists in `scripts/` or `.github/workflows/` today, only `scripts/check-production-licenses.mjs`) and a CVE policy decision. No Edge Function is deployed in the first profile (J-C16). Service roles are least privilege.

**STRIDE:** Spoofing - signer identity and credential channel derived server-side; Tampering - digests over every member, lock and toolchain; Repudiation - transition receipts; Information disclosure - digests only in logs; Denial of service - admission failure keeps the prior set serving; Elevation - a manifest cannot choose its own trusted root.
**ASVS/API Top 10:** ASVS V10/V14 (malicious code, configuration); API8 (security misconfiguration), API9 (improper inventory management - catalogue and OpenAPI discovery).
**SAST/semgrep:** rules for Tailwind imports in new web code, WebView packages and desktop targets in Flutter, and direct provider SDK use for business data.
**Supply chain:** frozen lockfiles, SBOM from lockfiles, CI-attested builds from main, production-license check, signed release impact per ADR-007; Dependabot monthly, max 2.

---

## Code Quality & Consistency

**Baseline for every feature:** controller -> service -> helper layering; class-validator DTOs on every endpoint; typed error envelope with registered error codes; god-file caps (backend `*.service.ts` <= 200 lines, `*.controller.ts` <= 150, portal src <= 300, Flutter lib <= 200; specs exempt) met by extracting `-helper.ts`/`-guard.ts` files; generated files (`apps/portal/src/integrations/supabase/types.ts`, `client.ts`, `supabase/config.toml`, OpenAPI clients) are never hand-edited; all schema changes through `supabase/migrations/YYYYMMDDHHMMSS_description.sql` with RLS enabled.

**Reuse (name them):** `scripts/check-openapi-freshness.mjs`, `scripts/check-release-authority-readiness.mjs`, `scripts/check-shared-portal-consumption.mjs`, `scripts/check-flutter-transport-trust.mjs`, `backend/src/common/guards/release-admission.guard.ts`, `packages/dart-sdk/tool/regenerate_contract_apis.sh`, `docs/product/GENERATED_CONTRACT_PATHS.json`. New checks follow the `scripts/check-*.mjs` + `*.test.mjs` pairing and are registered in `ci-local-gates.sh` with a citing clause (gate [41]). Generated clients are never hand-edited.

---

## UX Content, Design System & Accessibility

Operator-facing only. Readiness and admission messages are plain and actionable ("Artifact member backend-build has digest sha256:... but the manifest lists sha256:...; re-admit or restore the previous set"). The user-visible edge is the upgrade-required response for an old client: a typed screen that says the app must be updated, keeps the user's unsent work and never loses it; localisation-ready, screen-reader labelled, with a visible next step. Surface checks keep MUI on the web and Material 3 on native (separate accessibility testing, BP-BLUEPRINT-0006).

---

## Compliance & Data Governance

- **Data classes:** none personal; artifact and Blueprint metadata only.
- **Minimisation:** fixtures synthetic; no tenant data enters evidence.
- **Lawful basis/consent:** not applicable.
- **Retention:** manifests and receipts retained as release evidence for the life of the controlled release plus the agreed exit period.
- **Subject access/export:** not applicable.
- **Cross-border:** artifacts are hosted per LB-28 (Vercel); provenance records identify the build host.
- **Audit trail:** admission, binding and regeneration events (see Security).

---

## Documentation & Support

**Baseline for every feature:** Swagger decorators on every endpoint and `backend/openapi.json` regenerated with `npm run swagger:export` (CI gate `openapi-freshness`); the living reference documents named under "Reference updates" are changed in the same pull request; the owner-facing runbook entries listed in Observability & Operations exist before the feature is marked done.

Update `docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md` only through its own acceptance receipt (TRUST-R2); update `docs/audit/VERIFICATION.md` with the new checks; contributor note "How to regenerate the clients"; release runbook (LB-35) sections for admission, rollback and forward recovery; release note listing the artifact set and N/A receipts.

---

## Blueprint Reconciliation

BLUEPRINT.md spans (candidates, all `ACCEPTED`): BP-CAND-0001 and 0002 (section 0, document control), BP-CAND-0003 (section 0, surface assignment), BP-CAND-0004 (section 0, client contract; also coexistence), BP-CAND-0005, 0007, 0013, 0026 (sections 1.3 and 1.8, artifact and build), BP-CAND-0006 and 0008 (section 1, surface and credential boundaries), BP-CAND-0072 and 0073 (section 2.13, migration discipline). Release parents: BP-RELEASE-MANIFEST-001 (sections 1.6, 14.2).

| # | BLUEPRINT.md says | PRODUCT_SPEC / decision / profile says | Resolution |
|---|-------------------|----------------------------------------|------------|
| 1 | Marketing "SSR" (surface table, CLAUDE.md) | OWNER-ARTIFACT-001: marketing serves static pages only | **Resolved**: SSG is SSR-family rendering of public pages; no authenticated SSR claimed |
| 2 | Browser uses same-origin /api; Flutter native Bearer | ADR-005 item 9: the portal still persists a Supabase browser session (documented non-conformance); ADR-007-A7: launch operations name BFF_SESSION only | **Resolved**: target stated; current state remains a release blocker owned by the BFF session work; this feature only proves the rejection rules |
| 3 | Migrations rollback both sides of a boundary (0072) | OWNER-ARTIFACT-001: "ordered forward-only migration set" | **Resolved**: reversible through expand/backfill; contract is the declared point of no return with rehearsed forward recovery |
| 4 | Edge Functions are part of the artifact set when used | J-C16 / ADR-007-A4: Edge none deployed, N/A with empty-inventory receipt | **Resolved**: N/A receipt required; any Edge function found live voids it |
| 5 | Manifest signing and key registry | ADR-007 Proposed; no key registry exists; LB-10 D10-1..D10-9 are decided in the 2026-10-07 record but carry no owner signature yet | **OPEN**: TRUST-R1 (owner ratification of LB-10 D10-1..D10-9 and ADR-007 A1-A5/A7(i), by 2026-10-30) and TRUST-R2 (owner acceptance of ADR-007, by 2026-11-16) |
| 6 | Blueprint effective identity is a signer-bound artifact | LB-10-D10-1 decides Q-A (one owner signer, 1-of-1, with enforced compensating controls) as corrected by J-C03/J-U03 (sunset 2027-06-30); no signer key is provisioned and no owner ratification exists yet | **Resolved by decision, pending ratification**: the effective-identity check is specified against Q-A; the check must accept only a signer registered in the pinned key registry. **OPEN**: TRUST-R1 receipt and key provisioning |
| 7 | Compatibility window "measured" | No measurement exists | **OPEN**: staging/store-rollout measurement; owner release owner |
| 8 | Native distribution evidence in manifest | Native N/A for launch | **Resolved**: N/A receipt (RG-C6) valid only if no Bearer-class operation is enabled (ADR-007-A7) |

---

## Acceptance Criteria (Gherkin)

### US-35.1 — Know exactly which Blueprint and ledger are effective

#### Scenario: BP-BLUEPRINT-0001-AC-001 — one changed byte leaves the replacement ineffective
*Requirement BP-BLUEPRINT-0001-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0001-AC-001.*  
*   **Given** BLUEPRINT.md with a recorded approval reference, blob and signer
*   **When** one byte of the document changes while the approval reference is retained
*   **And** a second case keeps identical bytes but changes the bound Git blob/commit or uses an unauthorized signer
*   **Then** the replacement stays ineffective and the previous document stays effective
*   **And** supersession is refused in both cases and no version string can override the result

#### Scenario: BP-BLUEPRINT-0002-AC-001 — stale ledger, missing trace or objection blocks authority
*Requirement BP-BLUEPRINT-0002-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0002-AC-001.*  
*   **Given** a reconciliation manifest with one stale span, one missing trace target and one preserved review objection
*   **And** a receipt issued for the wrong effective profile or effective date
*   **And** a material conflict between two authority sources, and an engineer decision that contradicts an owner, legal, privacy or safety authority outside delegated competence
*   **When** the manifest is evaluated for anchor admission
*   **Then** it is rejected, the objection is preserved and anchor admission is prevented
*   **And** the wrong-profile or wrong-date receipt does not authorize the document
*   **And** the conflict returns dependent work to the earliest affected phase
*   **And** the engineer decision does not override the owner, legal, privacy or safety authority

---

### US-35.2 — Each surface stays on its assigned technology and custody boundary

#### Scenario: BP-BLUEPRINT-0003-AC-001 — each built surface is inspected for its assigned technology
*Requirement BP-BLUEPRINT-0003-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0003-AC-001.*  
*   **Given** built marketing, portal, Flutter and PWA artifacts
*   **When** the surface inspection runs
*   **Then** marketing renders public SSR/SSG pages, the portal renders MUI v7 admin flows, Flutter packages phone-native widgets and the PWA claims only its selected fallback journey
*   **And** a WebView shell or a desktop Flutter target fails the inspection

#### Scenario: BP-BLUEPRINT-0006-AC-001 — Tailwind, embedded portal UI or a desktop target fails structural review
*Requirement BP-BLUEPRINT-0006-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0006-AC-001.*  
*   **Given** a scratch change that adds Tailwind to a new web screen, another that embeds portal UI in Flutter and another that adds a desktop target
*   **When** the structural review checks run
*   **Then** each of the three changes fails its check
*   **And** native and web accessibility results are reported separately

---

### US-35.3 — Every surface reaches one backend through its approved credential path

#### Scenario: BP-BLUEPRINT-0008-AC-001 — same-origin /api for browsers, native Bearer for Flutter, mixed credentials rejected
*Requirement BP-BLUEPRINT-0008-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0008-AC-001.*  
*   **Given** a browser request through same-origin /api with the opaque session cookie
*   **And** a Flutter request with a native Bearer to an operation whose catalogue entry names the BEARER channel (no such operation exists in FIRST_SCHOOL_PORTAL_V1, so this case runs against a test catalogue)
*   **And** a direct client call to a provider database, RPC, Edge Function, Realtime or Storage business API, a request carrying both cookie and Bearer, and a Bearer request to an operation whose catalogue entry names only BFF_SESSION
*   **When** all requests are made
*   **Then** the cookie request and the admitted Bearer request reach NestJS and are authorized by the canonical principal
*   **And** direct provider business traffic, the mixed-credential request and the BFF_SESSION-only Bearer request are rejected before any business effect

---

### US-35.4 — One versioned wire contract for both client languages

#### Scenario: BP-CLIENT-CONTRACT-SYMMETRY-AC-001 — DTO change without regeneration fails, regeneration preserves semantics
*Requirement BP-CLIENT-CONTRACT-SYMMETRY-001; PRODUCT_SPEC criterion BP-CLIENT-CONTRACT-SYMMETRY-AC-001.*  
*   **Given** the pinned TypeScript derivation and the checked-in operations and types
*   **When** the pinned derivation is run on the unchanged OpenAPI source
*   **And** a DTO is then altered without refreshing the TypeScript projection
*   **And** both projections are afterwards regenerated
*   **Then** the derivation reproduces the checked-in operations and types exactly, and the freshness check fails on the stale projection
*   **And** after regeneration both projections match the OpenAPI source and old and new clients preserve the unchanged operations' semantics

---

### US-35.5 — A release is one complete, immutable artifact set

#### Scenario: BP-RELEASE-AC-004 — artifact substitution is refused before exposure
*Requirement BP-RELEASE-ARTIFACT-001; PRODUCT_SPEC criterion BP-RELEASE-AC-004.*  
*   **Given** an admitted artifact set with its recovery evidence
*   **When** tests independently replace every member digest, omit a required member, add an unlisted binary or configuration, serve a mutable tag under the same name and mismatch OpenAPI, SDK, schema and native versions
*   **Then** admission fails before exposure in every case
*   **And** the previous admitted set and its recovery evidence remain intact

#### Scenario: BP-BLUEPRINT-0005-R01-AC-001 — substituted backend identity or binary fails admission before an availability claim
*Requirement BP-RELEASE-ARTIFACT-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0005-R01-AC-001.*  
*   **Given** repository manifests that are unchanged
*   **When** the backend deployment identity or one binary is substituted
*   **Then** artifact admission fails before any availability claim is made

#### Scenario: BP-BLUEPRINT-0007-R01-AC-001 — reproducible build from exact locks; changed lock invalidates evidence
*Requirement BP-RELEASE-ARTIFACT-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0007-R01-AC-001.*  
*   **Given** a build in an isolated clean dependency environment from exact lockfiles
*   **When** a lock or toolchain version is modified while the Blueprint wording stays the same
*   **Then** the prior artifact evidence is invalidated and must be regenerated

#### Scenario: BP-BLUEPRINT-0013-R01-AC-001 — missing project, origin, region or cron-limit evidence rejects readiness
*Requirement BP-RELEASE-ARTIFACT-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0013-R01-AC-001.*  
*   **Given** an artifact proposal that omits project/team/plan, origin, region or cron-limit evidence
*   **When** readiness is evaluated, even with a configured hostname
*   **Then** readiness is rejected and a hostname alone cannot pass the TLS/ownership checks

#### Scenario: BP-BLUEPRINT-0026-R01-AC-001 — skipped, empty or masked check and substituted build invalidate verification
*Requirement BP-RELEASE-ARTIFACT-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0026-R01-AC-001.*  
*   **Given** a verification run with a skipped, empty or masked check
*   **And** a substituted production build
*   **When** verification and the abort/rollback rehearsal run with the tested artifact identity
*   **Then** each of those conditions invalidates the verification
*   **And** abort and compatible rollback succeed using the tested artifact identity

---

### US-35.6 — Old and new clients coexist and recovery is rehearsed

#### Scenario: BP-RELEASE-AC-009 — old/new clients across every supported server, schema and profile state
*Requirement BP-RELEASE-COEXISTENCE-001; PRODUCT_SPEC criterion BP-RELEASE-AC-009.*  
*   **Given** exact old and new web and native clients, a device that returns offline after the window and a staged store rollout
*   **When** compatibility evidence runs against every supported server, API, schema and profile combination
*   **Then** all supported combinations pass and unsupported ones are refused
*   **And** rollback and forward recovery are rehearsed on both sides of the declared migration point of no return

#### Scenario: BP-BLUEPRINT-0004-R01-AC-001 — coexistence: stale TypeScript derivation fails, regeneration preserves semantics
*Requirement BP-RELEASE-COEXISTENCE-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0004-R01-AC-001.*  
*   **Given** a pinned TypeScript derivation of the operations and types
*   **When** a DTO is altered without refreshing TypeScript
*   **And** both projections are regenerated
*   **Then** the stale state fails
*   **And** old and new clients preserve semantics after regeneration

#### Scenario: BP-BLUEPRINT-0072-R01-AC-001 — expand/backfill/contract states and destructive cleanup before retirement
*Requirement BP-RELEASE-COEXISTENCE-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0072-R01-AC-001.*  
*   **Given** old and new clients and a schema moving through expand, backfill and contract
*   **When** destructive cleanup is attempted before old-client retirement
*   **And** rollback is rehearsed on both sides of the boundary
*   **Then** admission fails for the premature cleanup
*   **And** both sides of the rollback boundary recover to a compatible state

#### Scenario: BP-BLUEPRINT-0073-R01-AC-001 — interrupted tenant-bounded backfill leaves ambiguous rows unresolved
*Requirement BP-RELEASE-COEXISTENCE-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0073-R01-AC-001.*  
*   **Given** a tenant-bounded backfill containing rows with ambiguous currency, timezone or identity
*   **When** the backfill is interrupted and retried
*   **Then** classified ambiguity remains unresolved and is reported
*   **And** strict constraints do not activate early

---

## Test Coverage Map

Rows follow `features/anchors/BPA-SURFACE-CONTRACTS.json` exactly: one row per `ac_map` entry of each graph task. "existing" marks a case already present in the live repository whose full name is quoted verbatim and covers the criterion's core (extend it where the criterion adds sub-cases); "new" marks a case the owning task must add RED-first under the quoted full name (describe + test title).

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| US-35.1 BP-BLUEPRINT-0001-AC-001 — one changed byte leaves the replacement ineffective (spec) | D1 | BP-BLUEPRINT-0001-001 | BP-BLUEPRINT-0001-AC-001 | `SPEC-CASE requirement-trace` |
| US-35.1 BP-BLUEPRINT-0002-AC-001 — stale ledger, missing trace or objection blocks authority (spec) | D1 | BP-BLUEPRINT-0002-001 | BP-BLUEPRINT-0002-AC-001 | `SPEC-CASE requirement-trace` |
| US-35.2 BP-BLUEPRINT-0003-AC-001 — each built surface is inspected for its assigned technology (spec) | D1 | BP-BLUEPRINT-0003-001 | BP-BLUEPRINT-0003-AC-001 | `SPEC-CASE requirement-trace` |
| US-35.2 BP-BLUEPRINT-0006-AC-001 — Tailwind, embedded portal UI or a desktop target fails structural review (spec) | D1 | BP-BLUEPRINT-0006-001 | BP-BLUEPRINT-0006-AC-001 | `SPEC-CASE requirement-trace` |
| US-35.3 BP-BLUEPRINT-0008-AC-001 — same-origin /api for browsers, native Bearer for Flutter, mixed credentials rejected (spec) | D1 | BP-BLUEPRINT-0008-001 | BP-BLUEPRINT-0008-AC-001 | `SPEC-CASE requirement-trace` |
| US-35.4 BP-CLIENT-CONTRACT-SYMMETRY-AC-001 — DTO change without regeneration fails, regeneration preserves semantics (spec) | D1 | BP-CLIENT-CONTRACT-SYMMETRY-001 | BP-CLIENT-CONTRACT-SYMMETRY-AC-001 | `SPEC-CASE requirement-trace` |
| US-35.5 BP-RELEASE-AC-004 — artifact substitution is refused before exposure (spec) | D1 | BP-RELEASE-ARTIFACT-001 | BP-RELEASE-AC-004 | `SPEC-CASE requirement-trace` |
| US-35.5 BP-BLUEPRINT-0005-R01-AC-001 — substituted backend identity or binary fails admission before an availability claim (spec) | D1 | BP-RELEASE-ARTIFACT-001 | BP-BLUEPRINT-0005-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-35.5 BP-BLUEPRINT-0007-R01-AC-001 — reproducible build from exact locks; changed lock invalidates evidence (spec) | D1 | BP-RELEASE-ARTIFACT-001 | BP-BLUEPRINT-0007-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-35.5 BP-BLUEPRINT-0013-R01-AC-001 — missing project, origin, region or cron-limit evidence rejects readiness (spec) | D1 | BP-RELEASE-ARTIFACT-001 | BP-BLUEPRINT-0013-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-35.5 BP-BLUEPRINT-0026-R01-AC-001 — skipped, empty or masked check and substituted build invalidate verification (spec) | D1 | BP-RELEASE-ARTIFACT-001 | BP-BLUEPRINT-0026-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-35.6 BP-RELEASE-AC-009 — old/new clients across every supported server, schema and profile state (spec) | D1 | BP-RELEASE-COEXISTENCE-001 | BP-RELEASE-AC-009 | `SPEC-CASE requirement-trace` |
| US-35.6 BP-BLUEPRINT-0004-R01-AC-001 — coexistence: stale TypeScript derivation fails, regeneration preserves semantics (spec) | D1 | BP-RELEASE-COEXISTENCE-001 | BP-BLUEPRINT-0004-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-35.6 BP-BLUEPRINT-0072-R01-AC-001 — expand/backfill/contract states and destructive cleanup before retirement (spec) | D1 | BP-RELEASE-COEXISTENCE-001 | BP-BLUEPRINT-0072-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-35.6 BP-BLUEPRINT-0073-R01-AC-001 — interrupted tenant-bounded backfill leaves ambiguous rows unresolved (spec) | D1 | BP-RELEASE-COEXISTENCE-001 | BP-BLUEPRINT-0073-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-35.1 BP-BLUEPRINT-0001-AC-001 — one changed byte leaves the replacement ineffective (new) | D2 | BP-BLUEPRINT-0001-001 | BP-BLUEPRINT-0001-AC-001 | `JEST-CASE backend/src/common/graph-surface-contracts-policy-helper.spec.ts::BPA-SURFACE-CONTRACTS D2 BP-BLUEPRINT-0001-AC-001: one changed byte leaves the replacement ineffective` |
| US-35.1 BP-BLUEPRINT-0002-AC-001 — stale ledger, missing trace or objection blocks authority (new) | D2 | BP-BLUEPRINT-0002-001 | BP-BLUEPRINT-0002-AC-001 | `JEST-CASE backend/src/common/graph-surface-contracts-policy-helper.spec.ts::BPA-SURFACE-CONTRACTS D2 BP-BLUEPRINT-0002-AC-001: stale ledger, missing trace or objection blocks authority` |
| US-35.2 BP-BLUEPRINT-0003-AC-001 — each built surface is inspected for its assigned technology (new) | D2 | BP-BLUEPRINT-0003-001 | BP-BLUEPRINT-0003-AC-001 | `JEST-CASE backend/src/common/graph-surface-contracts-policy-helper.spec.ts::BPA-SURFACE-CONTRACTS D2 BP-BLUEPRINT-0003-AC-001: each built surface is inspected for its assigned technology` |
| US-35.2 BP-BLUEPRINT-0006-AC-001 — Tailwind, embedded portal UI or a desktop target fails structural review (new) | D2 | BP-BLUEPRINT-0006-001 | BP-BLUEPRINT-0006-AC-001 | `JEST-CASE backend/src/common/graph-surface-contracts-policy-helper.spec.ts::BPA-SURFACE-CONTRACTS D2 BP-BLUEPRINT-0006-AC-001: Tailwind, embedded portal UI or a desktop target fails structural review` |
| US-35.3 BP-BLUEPRINT-0008-AC-001 — same-origin /api for browsers, native Bearer for Flutter, mixed credentials rejected (new) | D2 | BP-BLUEPRINT-0008-001 | BP-BLUEPRINT-0008-AC-001 | `JEST-CASE backend/src/common/graph-surface-contracts-policy-helper.spec.ts::BPA-SURFACE-CONTRACTS D2 BP-BLUEPRINT-0008-AC-001: same-origin /api for browsers, native Bearer for Flutter, mixed credentials rejected` |
| US-35.4 BP-CLIENT-CONTRACT-SYMMETRY-AC-001 — DTO change without regeneration fails, regeneration preserves semantics (new) | D2 | BP-CLIENT-CONTRACT-SYMMETRY-001 | BP-CLIENT-CONTRACT-SYMMETRY-AC-001 | `JEST-CASE backend/src/common/graph-surface-contracts-policy-helper.spec.ts::BPA-SURFACE-CONTRACTS D2 BP-CLIENT-CONTRACT-SYMMETRY-AC-001: DTO change without regeneration fails, regeneration preserves semantics` |
| US-35.5 BP-RELEASE-AC-004 — artifact substitution is refused before exposure (new) | D2 | BP-RELEASE-ARTIFACT-001 | BP-RELEASE-AC-004 | `JEST-CASE backend/src/common/graph-surface-contracts-policy-helper.spec.ts::BPA-SURFACE-CONTRACTS D2 BP-RELEASE-AC-004: artifact substitution is refused before exposure` |
| US-35.5 BP-BLUEPRINT-0005-R01-AC-001 — substituted backend identity or binary fails admission before an availability claim (new) | D2 | BP-RELEASE-ARTIFACT-001 | BP-BLUEPRINT-0005-R01-AC-001 | `JEST-CASE backend/src/common/graph-surface-contracts-policy-helper.spec.ts::BPA-SURFACE-CONTRACTS D2 BP-BLUEPRINT-0005-R01-AC-001: substituted backend identity or binary fails admission before an availability claim` |
| US-35.5 BP-BLUEPRINT-0007-R01-AC-001 — reproducible build from exact locks; changed lock invalidates evidence (new) | D2 | BP-RELEASE-ARTIFACT-001 | BP-BLUEPRINT-0007-R01-AC-001 | `JEST-CASE backend/src/common/graph-surface-contracts-policy-helper.spec.ts::BPA-SURFACE-CONTRACTS D2 BP-BLUEPRINT-0007-R01-AC-001: reproducible build from exact locks; changed lock invalidates evidence` |
| US-35.5 BP-BLUEPRINT-0013-R01-AC-001 — missing project, origin, region or cron-limit evidence rejects readiness (new) | D2 | BP-RELEASE-ARTIFACT-001 | BP-BLUEPRINT-0013-R01-AC-001 | `JEST-CASE backend/src/common/graph-surface-contracts-policy-helper.spec.ts::BPA-SURFACE-CONTRACTS D2 BP-BLUEPRINT-0013-R01-AC-001: missing project, origin, region or cron-limit evidence rejects readiness` |
| US-35.5 BP-BLUEPRINT-0026-R01-AC-001 — skipped, empty or masked check and substituted build invalidate verification (new) | D2 | BP-RELEASE-ARTIFACT-001 | BP-BLUEPRINT-0026-R01-AC-001 | `JEST-CASE backend/src/common/graph-surface-contracts-policy-helper.spec.ts::BPA-SURFACE-CONTRACTS D2 BP-BLUEPRINT-0026-R01-AC-001: skipped, empty or masked check and substituted build invalidate verification` |
| US-35.6 BP-RELEASE-AC-009 — old/new clients across every supported server, schema and profile state (new) | D2 | BP-RELEASE-COEXISTENCE-001 | BP-RELEASE-AC-009 | `JEST-CASE backend/src/common/graph-surface-contracts-policy-helper.spec.ts::BPA-SURFACE-CONTRACTS D2 BP-RELEASE-AC-009: old/new clients across every supported server, schema and profile state` |
| US-35.6 BP-BLUEPRINT-0004-R01-AC-001 — coexistence: stale TypeScript derivation fails, regeneration preserves semantics (new) | D2 | BP-RELEASE-COEXISTENCE-001 | BP-BLUEPRINT-0004-R01-AC-001 | `JEST-CASE backend/src/common/graph-surface-contracts-policy-helper.spec.ts::BPA-SURFACE-CONTRACTS D2 BP-BLUEPRINT-0004-R01-AC-001: coexistence: stale TypeScript derivation fails, regeneration preserves semantics` |
| US-35.6 BP-BLUEPRINT-0072-R01-AC-001 — expand/backfill/contract states and destructive cleanup before retirement (new) | D2 | BP-RELEASE-COEXISTENCE-001 | BP-BLUEPRINT-0072-R01-AC-001 | `JEST-CASE backend/src/common/graph-surface-contracts-policy-helper.spec.ts::BPA-SURFACE-CONTRACTS D2 BP-BLUEPRINT-0072-R01-AC-001: expand/backfill/contract states and destructive cleanup before retirement` |
| US-35.6 BP-BLUEPRINT-0073-R01-AC-001 — interrupted tenant-bounded backfill leaves ambiguous rows unresolved (new) | D2 | BP-RELEASE-COEXISTENCE-001 | BP-BLUEPRINT-0073-R01-AC-001 | `JEST-CASE backend/src/common/graph-surface-contracts-policy-helper.spec.ts::BPA-SURFACE-CONTRACTS D2 BP-BLUEPRINT-0073-R01-AC-001: interrupted tenant-bounded backfill leaves ambiguous rows unresolved` |
| US-35.1 BP-BLUEPRINT-0001-AC-001 — one changed byte leaves the replacement ineffective (new) | D3 | BP-BLUEPRINT-0001-001 | BP-BLUEPRINT-0001-AC-001 | `JEST-CASE backend/src/common/blueprint-effective-identity.spec.ts::BPA-SURFACE-CONTRACTS D3 BP-BLUEPRINT-0001-AC-001: one changed byte leaves the replacement ineffective` |
| US-35.1 BP-BLUEPRINT-0002-AC-001 — stale ledger, missing trace or objection blocks authority (new) | D3 | BP-BLUEPRINT-0002-001 | BP-BLUEPRINT-0002-AC-001 | `JEST-CASE backend/src/common/blueprint-effective-identity.spec.ts::BPA-SURFACE-CONTRACTS D3 BP-BLUEPRINT-0002-AC-001: stale ledger, missing trace or objection blocks authority` |
| US-35.2 BP-BLUEPRINT-0003-AC-001 — each built surface is inspected for its assigned technology (new) | D3 | BP-BLUEPRINT-0003-001 | BP-BLUEPRINT-0003-AC-001 | `JEST-CASE backend/src/common/surface-structure.spec.ts::BPA-SURFACE-CONTRACTS D3 BP-BLUEPRINT-0003-AC-001: each built surface is inspected for its assigned technology` |
| US-35.2 BP-BLUEPRINT-0006-AC-001 — Tailwind, embedded portal UI or a desktop target fails structural review (new) | D3 | BP-BLUEPRINT-0006-001 | BP-BLUEPRINT-0006-AC-001 | `JEST-CASE backend/src/common/surface-boundaries.spec.ts::BPA-SURFACE-CONTRACTS D3 BP-BLUEPRINT-0006-AC-001: Tailwind, embedded portal UI or a desktop target fails structural review` |
| US-35.3 BP-BLUEPRINT-0008-AC-001 — same-origin /api for browsers, native Bearer for Flutter, mixed credentials rejected (new) | D3 | BP-BLUEPRINT-0008-001 | BP-BLUEPRINT-0008-AC-001 | `JEST-CASE backend/src/common/surface-credential-paths.spec.ts::BPA-SURFACE-CONTRACTS D3 BP-BLUEPRINT-0008-AC-001: same-origin /api for browsers, native Bearer for Flutter, mixed credentials rejected` |
| US-35.4 BP-CLIENT-CONTRACT-SYMMETRY-AC-001 — DTO change without regeneration fails, regeneration preserves semantics (new) | D3 | BP-CLIENT-CONTRACT-SYMMETRY-001 | BP-CLIENT-CONTRACT-SYMMETRY-AC-001 | `JEST-CASE backend/src/common/client-contract-symmetry.spec.ts::BPA-SURFACE-CONTRACTS D3 BP-CLIENT-CONTRACT-SYMMETRY-AC-001: DTO change without regeneration fails, regeneration preserves semantics` |
| US-35.5 BP-RELEASE-AC-004 — artifact substitution is refused before exposure (new) | D3 | BP-RELEASE-ARTIFACT-001 | BP-RELEASE-AC-004 | `JEST-CASE backend/src/common/release-artifact-set.spec.ts::BPA-SURFACE-CONTRACTS D3 BP-RELEASE-AC-004: artifact substitution is refused before exposure` |
| US-35.5 BP-BLUEPRINT-0005-R01-AC-001 — substituted backend identity or binary fails admission before an availability claim (new) | D3 | BP-RELEASE-ARTIFACT-001 | BP-BLUEPRINT-0005-R01-AC-001 | `JEST-CASE backend/src/common/release-artifact-set.spec.ts::BPA-SURFACE-CONTRACTS D3 BP-BLUEPRINT-0005-R01-AC-001: substituted backend identity or binary fails admission before an availability claim` |
| US-35.5 BP-BLUEPRINT-0007-R01-AC-001 — reproducible build from exact locks; changed lock invalidates evidence (new) | D3 | BP-RELEASE-ARTIFACT-001 | BP-BLUEPRINT-0007-R01-AC-001 | `JEST-CASE backend/src/common/release-artifact-set.spec.ts::BPA-SURFACE-CONTRACTS D3 BP-BLUEPRINT-0007-R01-AC-001: reproducible build from exact locks; changed lock invalidates evidence` |
| US-35.5 BP-BLUEPRINT-0013-R01-AC-001 — missing project, origin, region or cron-limit evidence rejects readiness (new) | D3 | BP-RELEASE-ARTIFACT-001 | BP-BLUEPRINT-0013-R01-AC-001 | `JEST-CASE backend/src/common/release-artifact-set.spec.ts::BPA-SURFACE-CONTRACTS D3 BP-BLUEPRINT-0013-R01-AC-001: missing project, origin, region or cron-limit evidence rejects readiness` |
| US-35.5 BP-BLUEPRINT-0026-R01-AC-001 — skipped, empty or masked check and substituted build invalidate verification (new) | D3 | BP-RELEASE-ARTIFACT-001 | BP-BLUEPRINT-0026-R01-AC-001 | `JEST-CASE backend/src/common/release-artifact-set.spec.ts::BPA-SURFACE-CONTRACTS D3 BP-BLUEPRINT-0026-R01-AC-001: skipped, empty or masked check and substituted build invalidate verification` |
| US-35.6 BP-RELEASE-AC-009 — old/new clients across every supported server, schema and profile state (new) | D3 | BP-RELEASE-COEXISTENCE-001 | BP-RELEASE-AC-009 | `JEST-CASE backend/src/common/release-coexistence.spec.ts::BPA-SURFACE-CONTRACTS D3 BP-RELEASE-AC-009: old/new clients across every supported server, schema and profile state` |
| US-35.6 BP-BLUEPRINT-0004-R01-AC-001 — coexistence: stale TypeScript derivation fails, regeneration preserves semantics (new) | D3 | BP-RELEASE-COEXISTENCE-001 | BP-BLUEPRINT-0004-R01-AC-001 | `JEST-CASE backend/src/common/release-coexistence.spec.ts::BPA-SURFACE-CONTRACTS D3 BP-BLUEPRINT-0004-R01-AC-001: coexistence: stale TypeScript derivation fails, regeneration preserves semantics` |
| US-35.6 BP-BLUEPRINT-0072-R01-AC-001 — expand/backfill/contract states and destructive cleanup before retirement (new) | D3 | BP-RELEASE-COEXISTENCE-001 | BP-BLUEPRINT-0072-R01-AC-001 | `JEST-CASE backend/src/common/release-coexistence.spec.ts::BPA-SURFACE-CONTRACTS D3 BP-BLUEPRINT-0072-R01-AC-001: expand/backfill/contract states and destructive cleanup before retirement` |
| US-35.6 BP-BLUEPRINT-0073-R01-AC-001 — interrupted tenant-bounded backfill leaves ambiguous rows unresolved (new) | D3 | BP-RELEASE-COEXISTENCE-001 | BP-BLUEPRINT-0073-R01-AC-001 | `JEST-CASE backend/src/common/release-coexistence.spec.ts::BPA-SURFACE-CONTRACTS D3 BP-BLUEPRINT-0073-R01-AC-001: interrupted tenant-bounded backfill leaves ambiguous rows unresolved` |
| US-35.1 BP-BLUEPRINT-0001-AC-001 — one changed byte leaves the replacement ineffective (new) | D4 | BP-BLUEPRINT-0001-001 | BP-BLUEPRINT-0001-AC-001 | `JEST-CASE backend/src/common/guards/release-admission.guard.spec.ts::BPA-SURFACE-CONTRACTS D4 BP-BLUEPRINT-0001-AC-001: one changed byte leaves the replacement ineffective` |
| US-35.1 BP-BLUEPRINT-0002-AC-001 — stale ledger, missing trace or objection blocks authority (new) | D4 | BP-BLUEPRINT-0002-001 | BP-BLUEPRINT-0002-AC-001 | `JEST-CASE backend/src/common/guards/release-admission.guard.spec.ts::BPA-SURFACE-CONTRACTS D4 BP-BLUEPRINT-0002-AC-001: stale ledger, missing trace or objection blocks authority` |
| US-35.2 BP-BLUEPRINT-0003-AC-001 — each built surface is inspected for its assigned technology (new) | D4 | BP-BLUEPRINT-0003-001 | BP-BLUEPRINT-0003-AC-001 | `JEST-CASE backend/src/common/controller-contract-invariants.spec.ts::BPA-SURFACE-CONTRACTS D4 BP-BLUEPRINT-0003-AC-001: each built surface is inspected for its assigned technology` |
| US-35.2 BP-BLUEPRINT-0006-AC-001 — Tailwind, embedded portal UI or a desktop target fails structural review (new) | D4 | BP-BLUEPRINT-0006-001 | BP-BLUEPRINT-0006-AC-001 | `JEST-CASE backend/src/common/controller-contract-invariants.spec.ts::BPA-SURFACE-CONTRACTS D4 BP-BLUEPRINT-0006-AC-001: Tailwind, embedded portal UI or a desktop target fails structural review` |
| US-35.3 BP-BLUEPRINT-0008-AC-001 — same-origin /api for browsers, native Bearer for Flutter, mixed credentials rejected (new) | D4 | BP-BLUEPRINT-0008-001 | BP-BLUEPRINT-0008-AC-001 | `JEST-CASE backend/src/common/guards/release-admission.guard.spec.ts::BPA-SURFACE-CONTRACTS D4 BP-BLUEPRINT-0008-AC-001: same-origin /api for browsers, native Bearer for Flutter, mixed credentials rejected` |
| US-35.4 BP-CLIENT-CONTRACT-SYMMETRY-AC-001 — DTO change without regeneration fails, regeneration preserves semantics (new) | D4 | BP-CLIENT-CONTRACT-SYMMETRY-001 | BP-CLIENT-CONTRACT-SYMMETRY-AC-001 | `JEST-CASE backend/src/common/controller-contract-invariants.spec.ts::BPA-SURFACE-CONTRACTS D4 BP-CLIENT-CONTRACT-SYMMETRY-AC-001: DTO change without regeneration fails, regeneration preserves semantics` |
| US-35.5 BP-RELEASE-AC-004 — artifact substitution is refused before exposure (new) | D4 | BP-RELEASE-ARTIFACT-001 | BP-RELEASE-AC-004 | `JEST-CASE backend/src/common/health-admin.controller.spec.ts::BPA-SURFACE-CONTRACTS D4 BP-RELEASE-AC-004: artifact substitution is refused before exposure` |
| US-35.5 BP-BLUEPRINT-0005-R01-AC-001 — substituted backend identity or binary fails admission before an availability claim (new) | D4 | BP-RELEASE-ARTIFACT-001 | BP-BLUEPRINT-0005-R01-AC-001 | `JEST-CASE backend/src/common/health-admin.controller.spec.ts::BPA-SURFACE-CONTRACTS D4 BP-BLUEPRINT-0005-R01-AC-001: substituted backend identity or binary fails admission before an availability claim` |
| US-35.5 BP-BLUEPRINT-0007-R01-AC-001 — reproducible build from exact locks; changed lock invalidates evidence (new) | D4 | BP-RELEASE-ARTIFACT-001 | BP-BLUEPRINT-0007-R01-AC-001 | `JEST-CASE backend/src/common/health-admin.controller.spec.ts::BPA-SURFACE-CONTRACTS D4 BP-BLUEPRINT-0007-R01-AC-001: reproducible build from exact locks; changed lock invalidates evidence` |
| US-35.5 BP-BLUEPRINT-0013-R01-AC-001 — missing project, origin, region or cron-limit evidence rejects readiness (new) | D4 | BP-RELEASE-ARTIFACT-001 | BP-BLUEPRINT-0013-R01-AC-001 | `JEST-CASE backend/src/common/health-admin.controller.spec.ts::BPA-SURFACE-CONTRACTS D4 BP-BLUEPRINT-0013-R01-AC-001: missing project, origin, region or cron-limit evidence rejects readiness` |
| US-35.5 BP-BLUEPRINT-0026-R01-AC-001 — skipped, empty or masked check and substituted build invalidate verification (new) | D4 | BP-RELEASE-ARTIFACT-001 | BP-BLUEPRINT-0026-R01-AC-001 | `JEST-CASE backend/src/common/health-admin.controller.spec.ts::BPA-SURFACE-CONTRACTS D4 BP-BLUEPRINT-0026-R01-AC-001: skipped, empty or masked check and substituted build invalidate verification` |
| US-35.6 BP-RELEASE-AC-009 — old/new clients across every supported server, schema and profile state (new) | D4 | BP-RELEASE-COEXISTENCE-001 | BP-RELEASE-AC-009 | `JEST-CASE backend/src/common/interceptors/response.interceptor.spec.ts::BPA-SURFACE-CONTRACTS D4 BP-RELEASE-AC-009: old/new clients across every supported server, schema and profile state` |
| US-35.6 BP-BLUEPRINT-0004-R01-AC-001 — coexistence: stale TypeScript derivation fails, regeneration preserves semantics (new) | D4 | BP-RELEASE-COEXISTENCE-001 | BP-BLUEPRINT-0004-R01-AC-001 | `JEST-CASE backend/src/common/interceptors/response.interceptor.spec.ts::BPA-SURFACE-CONTRACTS D4 BP-BLUEPRINT-0004-R01-AC-001: coexistence: stale TypeScript derivation fails, regeneration preserves semantics` |
| US-35.6 BP-BLUEPRINT-0072-R01-AC-001 — expand/backfill/contract states and destructive cleanup before retirement (new) | D4 | BP-RELEASE-COEXISTENCE-001 | BP-BLUEPRINT-0072-R01-AC-001 | `JEST-CASE backend/src/common/interceptors/response.interceptor.spec.ts::BPA-SURFACE-CONTRACTS D4 BP-BLUEPRINT-0072-R01-AC-001: expand/backfill/contract states and destructive cleanup before retirement` |
| US-35.6 BP-BLUEPRINT-0073-R01-AC-001 — interrupted tenant-bounded backfill leaves ambiguous rows unresolved (new) | D4 | BP-RELEASE-COEXISTENCE-001 | BP-BLUEPRINT-0073-R01-AC-001 | `JEST-CASE backend/src/common/interceptors/response.interceptor.spec.ts::BPA-SURFACE-CONTRACTS D4 BP-BLUEPRINT-0073-R01-AC-001: interrupted tenant-bounded backfill leaves ambiguous rows unresolved` |
| US-35.1 BP-BLUEPRINT-0001-AC-001 — one changed byte leaves the replacement ineffective (new) | D5 | BP-BLUEPRINT-0001-001 | BP-BLUEPRINT-0001-AC-001 | `JEST-CASE backend/src/common/graph-surface-contracts-acceptance.spec.ts::BPA-SURFACE-CONTRACTS D5 BP-BLUEPRINT-0001-AC-001: one changed byte leaves the replacement ineffective` |
| US-35.1 BP-BLUEPRINT-0002-AC-001 — stale ledger, missing trace or objection blocks authority (new) | D5 | BP-BLUEPRINT-0002-001 | BP-BLUEPRINT-0002-AC-001 | `JEST-CASE backend/src/common/graph-surface-contracts-acceptance.spec.ts::BPA-SURFACE-CONTRACTS D5 BP-BLUEPRINT-0002-AC-001: stale ledger, missing trace or objection blocks authority` |
| US-35.2 BP-BLUEPRINT-0003-AC-001 — each built surface is inspected for its assigned technology (new) | D5 | BP-BLUEPRINT-0003-001 | BP-BLUEPRINT-0003-AC-001 | `JEST-CASE backend/src/common/graph-surface-contracts-acceptance.spec.ts::BPA-SURFACE-CONTRACTS D5 BP-BLUEPRINT-0003-AC-001: each built surface is inspected for its assigned technology` |
| US-35.2 BP-BLUEPRINT-0006-AC-001 — Tailwind, embedded portal UI or a desktop target fails structural review (new) | D5 | BP-BLUEPRINT-0006-001 | BP-BLUEPRINT-0006-AC-001 | `JEST-CASE backend/src/common/graph-surface-contracts-acceptance.spec.ts::BPA-SURFACE-CONTRACTS D5 BP-BLUEPRINT-0006-AC-001: Tailwind, embedded portal UI or a desktop target fails structural review` |
| US-35.3 BP-BLUEPRINT-0008-AC-001 — same-origin /api for browsers, native Bearer for Flutter, mixed credentials rejected (new) | D5 | BP-BLUEPRINT-0008-001 | BP-BLUEPRINT-0008-AC-001 | `JEST-CASE backend/src/common/graph-surface-contracts-acceptance.spec.ts::BPA-SURFACE-CONTRACTS D5 BP-BLUEPRINT-0008-AC-001: same-origin /api for browsers, native Bearer for Flutter, mixed credentials rejected` |
| US-35.4 BP-CLIENT-CONTRACT-SYMMETRY-AC-001 — DTO change without regeneration fails, regeneration preserves semantics (new) | D5 | BP-CLIENT-CONTRACT-SYMMETRY-001 | BP-CLIENT-CONTRACT-SYMMETRY-AC-001 | `JEST-CASE backend/src/common/graph-surface-contracts-acceptance.spec.ts::BPA-SURFACE-CONTRACTS D5 BP-CLIENT-CONTRACT-SYMMETRY-AC-001: DTO change without regeneration fails, regeneration preserves semantics` |
| US-35.5 BP-RELEASE-AC-004 — artifact substitution is refused before exposure (new) | D5 | BP-RELEASE-ARTIFACT-001 | BP-RELEASE-AC-004 | `JEST-CASE backend/src/common/graph-surface-contracts-acceptance.spec.ts::BPA-SURFACE-CONTRACTS D5 BP-RELEASE-AC-004: artifact substitution is refused before exposure` |
| US-35.5 BP-BLUEPRINT-0005-R01-AC-001 — substituted backend identity or binary fails admission before an availability claim (new) | D5 | BP-RELEASE-ARTIFACT-001 | BP-BLUEPRINT-0005-R01-AC-001 | `JEST-CASE backend/src/common/graph-surface-contracts-acceptance.spec.ts::BPA-SURFACE-CONTRACTS D5 BP-BLUEPRINT-0005-R01-AC-001: substituted backend identity or binary fails admission before an availability claim` |
| US-35.5 BP-BLUEPRINT-0007-R01-AC-001 — reproducible build from exact locks; changed lock invalidates evidence (new) | D5 | BP-RELEASE-ARTIFACT-001 | BP-BLUEPRINT-0007-R01-AC-001 | `JEST-CASE backend/src/common/graph-surface-contracts-acceptance.spec.ts::BPA-SURFACE-CONTRACTS D5 BP-BLUEPRINT-0007-R01-AC-001: reproducible build from exact locks; changed lock invalidates evidence` |
| US-35.5 BP-BLUEPRINT-0013-R01-AC-001 — missing project, origin, region or cron-limit evidence rejects readiness (new) | D5 | BP-RELEASE-ARTIFACT-001 | BP-BLUEPRINT-0013-R01-AC-001 | `JEST-CASE backend/src/common/graph-surface-contracts-acceptance.spec.ts::BPA-SURFACE-CONTRACTS D5 BP-BLUEPRINT-0013-R01-AC-001: missing project, origin, region or cron-limit evidence rejects readiness` |
| US-35.5 BP-BLUEPRINT-0026-R01-AC-001 — skipped, empty or masked check and substituted build invalidate verification (new) | D5 | BP-RELEASE-ARTIFACT-001 | BP-BLUEPRINT-0026-R01-AC-001 | `JEST-CASE backend/src/common/graph-surface-contracts-acceptance.spec.ts::BPA-SURFACE-CONTRACTS D5 BP-BLUEPRINT-0026-R01-AC-001: skipped, empty or masked check and substituted build invalidate verification` |
| US-35.6 BP-RELEASE-AC-009 — old/new clients across every supported server, schema and profile state (new) | D5 | BP-RELEASE-COEXISTENCE-001 | BP-RELEASE-AC-009 | `JEST-CASE backend/src/common/graph-surface-contracts-acceptance.spec.ts::BPA-SURFACE-CONTRACTS D5 BP-RELEASE-AC-009: old/new clients across every supported server, schema and profile state` |
| US-35.6 BP-BLUEPRINT-0004-R01-AC-001 — coexistence: stale TypeScript derivation fails, regeneration preserves semantics (new) | D5 | BP-RELEASE-COEXISTENCE-001 | BP-BLUEPRINT-0004-R01-AC-001 | `JEST-CASE backend/src/common/graph-surface-contracts-acceptance.spec.ts::BPA-SURFACE-CONTRACTS D5 BP-BLUEPRINT-0004-R01-AC-001: coexistence: stale TypeScript derivation fails, regeneration preserves semantics` |
| US-35.6 BP-BLUEPRINT-0072-R01-AC-001 — expand/backfill/contract states and destructive cleanup before retirement (new) | D5 | BP-RELEASE-COEXISTENCE-001 | BP-BLUEPRINT-0072-R01-AC-001 | `JEST-CASE backend/src/common/graph-surface-contracts-acceptance.spec.ts::BPA-SURFACE-CONTRACTS D5 BP-BLUEPRINT-0072-R01-AC-001: expand/backfill/contract states and destructive cleanup before retirement` |
| US-35.6 BP-BLUEPRINT-0073-R01-AC-001 — interrupted tenant-bounded backfill leaves ambiguous rows unresolved (new) | D5 | BP-RELEASE-COEXISTENCE-001 | BP-BLUEPRINT-0073-R01-AC-001 | `JEST-CASE backend/src/common/graph-surface-contracts-acceptance.spec.ts::BPA-SURFACE-CONTRACTS D5 BP-BLUEPRINT-0073-R01-AC-001: interrupted tenant-bounded backfill leaves ambiguous rows unresolved` |

**Anchor scope notes.** Rule for every feature in this batch: an anchor case proves the facet of its criterion that lives at the surface of its spec file, and is written RED first under its quoted full name with assertions on that facet only; the facets it cannot reach are carried by the D2 policy-helper case (pure verdict), a D3 script, Dart or Vitest case, or a Definition of Done item, never by a vacuous or renamed backend case. Here: the D3 `scripts/*.test.mjs` cases prove the repository and artifact facets (effective-identity binding, surface structure, Tailwind/WebView/desktop-target scans, credential-path scans, generated-client freshness, artifact-set substitution, coexistence matrix); the D4 backend anchors prove the server-supplied facet only: `release-admission.guard.spec.ts` that an unadmitted or mixed-credential request is refused before any effect and that the Blueprint effective-identity verdict is consumed at admission, `controller-contract-invariants.spec.ts` that every controller keeps one DTO-validated, Swagger-declared contract with no surface-specific business route, `health-admin.controller.spec.ts` that readiness and identity output cannot claim availability on an artifact mismatch, and `response.interceptor.spec.ts` that the wire envelope stays compatible for old and new clients and answers an out-of-window client with the typed upgrade-required response. Marketing and portal build inspection, Flutter packaging, the old/new client matrix on devices and the store-rollout lag are D3 script runs and Definition of Done items.

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement Feature 35 (Surface Contracts: Effective Blueprint, Surfaces, Client Contract and Release Artifacts) from @features/feature-35-surface-contracts.md on branch `feature/35-surface-contracts`.

Work the graph tasks in order: PRODUCT-D2-BPA-SURFACE-CONTRACTS (policy-input and target-contract boundary, non-activating), then D3 (the server or client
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

**Reference updates for this feature:** `docs/architecture/MULTI_SURFACE_BLUEPRINT.md`, `docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md`, `docs/architecture/specs/API_DESIGN_SPEC.md`, `docs/product/GENERATED_CONTRACT_PATHS.json`, `docs/audit/VERIFICATION.md`, `backend/openapi.json` (generated)

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPA-SURFACE-CONTRACTS.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPA-SURFACE-CONTRACTS`: `backend/src/common/blueprint-effective-identity.helper.ts`, `backend/src/common/surface-structure.helper.ts`, `backend/src/common/surface-boundaries.helper.ts`, `backend/src/common/surface-credential-paths.helper.ts`, `backend/src/common/client-contract-symmetry.helper.ts`, `backend/src/common/release-artifact-set.helper.ts`, `backend/src/common/release-coexistence.helper.ts`

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated
- [ ] isolation / authorization negative tests pass
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] generation scripts pinned and run once from a clean tree; whole diff reviewed
- [ ] Blueprint binding, artifact substitution and coexistence mutation proofs recorded (revert, watch fail, restore, watch pass)
- [ ] all 18 functional requirements (FR-001..FR-018) and all Success Criteria (SC-001..SC-004) satisfied
- [ ] Test Coverage Map complete: 15 requirement/criterion rows x 5 graph tasks = 75 anchors, none renamed
- [ ] the upgrade-required outcome is one registered code with one status, proven by an out-of-window client contract test; deprecation headers proven on a deprecated operation; native forced-update stays disabled (test asserts no blocking screen without the accepted policy)
- [ ] readiness and admission endpoints proven rate-limited with a counter shared across two instances, and their output proven free of secrets and tenant identifiers by a canary scan

---

## Out of Scope

- Operation catalogue, release manifest signing and trusted computing base (see [Feature 39](feature-39-typed-offline.md)).
- BFF session implementation, cookie/CSRF policy and native custody (see [Feature 34](feature-34-session-custody.md)).
- Tenant provisioning, restriction and lifecycle (see [Feature 36](feature-36-tenancy-lifecycle.md)).
- Building the native apps, store listings and store rollout (post-launch).
- Marketing content, SEO copy and lead capture.
- Hosting, domain and Supabase cutover tasks (LB-28, LB-29, LB-31).
- API authority inventory, BFF transport and credential intake (see [Feature 51 — API Authority](feature-51-api-authority.md)).
- API DTO strictness and operation-only responses (see [Feature 53 — API DTO Strictness and Operation-Only Responses](feature-53-api-dto-errors.md)).
- Canonical pilot-outcome control (see [Feature 97 — Canonical Controls](feature-97-canonical-controls.md)).
- Durable process, files and release activation (see [Feature 15 — Durable Process, Files and Release Activation](feature-15-durable-process.md)).

---

## Release Status

| Row | FIRST_SCHOOL_PORTAL_V1 | Status |
|-----|------------------------|--------|
| BP-RELEASE-ARTIFACT-001 (control) | Referenced control prerequisite, never enabled as an operation | Enforced at admission; waiting on ADR-007 TRUST-R2 and CI-attested builds |
| BP-RELEASE-COEXISTENCE-001 (control) | Referenced control prerequisite | Web-only matrix at launch; native half N/A |
| BP-CLIENT-CONTRACT-SYMMETRY-001 (control) | Applies (OpenAPI + TS projection; Dart projection kept fresh) | Enforced by `openapi-freshness` today |
| BP-BLUEPRINT-0001 / 0002 / 0003 / 0006 / 0008 (controls) | Not listed by id; structural guards that keep the profile claims true | Enforced in CI once their checks are blocking |
| Native Bearer path | Post-launch | Needs accepted custody ADR and native profile |

**Activation blockers from the register (generated).** 8 of the 8 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer: only for the rows the release profile enables and only through the evidence below; everything else stays honestly disabled.

1. **Specification integrity.** Evidence: the eight PRODUCT_SPEC controls, CLAUDE.md rules 1-4 and 10, ADR-001/005/007 and amendments A1-A7, OWNER-ARTIFACT-001 and J-C16/J-C18, and the repository state of `openapi-freshness`, `release-admission.guard.ts` and `packages/*`. Correctness depends on ADR-007 being accepted as amended.
   - *Falsifiers (evidence that would prove this spec wrong):*
     - A deployed artifact whose identity cannot be expressed as tree hash plus catalogue digest (the evidence identity rule would fail).
     - Vercel behavior that makes the host-conditional rewrite or origin check unreliable on the production host.
     - A client population that cannot be retired inside any acceptable window (the coexistence rule would need a longer, measured window).
     - Discovery that Edge functions are still live (the Edge N/A receipt would be void).

2. **Implementation conformance.** The traced chain for every row is requirement -> acceptance criterion -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control:
   - Requirement and criterion: the 15 rows of the Test Coverage Map (D1 `SPEC-CASE requirement-trace` binds each to PRODUCT_SPEC).
   - Decision: the owner decisions and ADRs named in Related and in Blueprint Reconciliation; OPEN items name their owning packet.
   - Implementation boundary: `backend/src/common/` (release-admission guard, health-admin, contract invariants, interceptors), `backend/src/common/graph-surface-contracts-policy-helper.ts`, the structural and release verdict helpers and their specs in `backend/src/common/` (existing `scripts/` gates remain CI evidence only), `packages/shared`, `packages/dart-sdk`, CI workflows.
   - Independent evidence: the four implementation tasks' anchors (policy helper D2, primitive D3, journey D4, acceptance with mutation and mixed-version cases D5), the canonical backend battery and the mutation proof (revert, fail, restore, pass).
   - Production signal: `release_admission_total`, `artifact_member_mismatch_total`, `openapi_freshness_failures_total`, `client_version_refused_total`; readiness output of the detailed health route.
   - Detect, contain, reverse: Admission failure keeps the previous admitted set serving; checks can return to report-only only by reviewed change; rollback to a content-addressed last-known-good set, or rehearsed forward recovery after the point of no return.

3. **Completion path.** Critical journeys: release admission, artifact substitution refusal, client regeneration, old/new client coexistence, rollback and forward recovery. SLO signals: zero accepted substitutions, zero stale projections on `dev`/`main`. Observation window: through the controlled release and the exit term. Owned follow-ups: TRUST-R1/R2 receipts, CI billing restoration for attested builds, compatibility window measurement.
   - IMPLEMENTED: every anchor exists and passes in its canonical check; VERIFIED: independent run of the canonical battery with mutation proofs; CODE-CONVERGED: the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H (MASTERPIECE_WORKFLOW); RELEASE-READY and PRODUCTION-COMPLETE: only through the profile receipts, the observation window and the named owner actions - never inferred from tests.
   - Nothing here may be reported FIXED-NOT-LIVE without a named owner action; the owner-action items are listed in Release Status and in Dependencies, Risks & Open Questions.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
