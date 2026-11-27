# Feature: Offline Recovery Bounded by Country-Profile Evidence

**Feature ID:** 28
**BrightPath feature:** BPA-OFFLINE-RECOVERY
**Branch pattern:** `feature/28-offline-recovery`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Offline pack, preload, pull and replay-recovery surfaces are available only for the exact country, institution variant and operation set whose evidence cohort is named, so a passing cohort never silently enables another and an unsupported profile stays undiscoverable.
**Graph tasks:** PRODUCT-D1-BPA-OFFLINE-RECOVERY (spec) · PRODUCT-D2..D5-BPA-OFFLINE-RECOVERY (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-15](feature-15-durable-process.md) `PRODUCT-D3-BPA-DURABLE-PROCESS` (before this feature's D4/D5); [feature-26](feature-26-native-session-custody.md) `PRODUCT-D3-BPA-NATIVE-SESSION-CUSTODY` (before this feature's D4/D5); [feature-57](feature-57-api-sync.md) `PRODUCT-D3-BPB-API-SYNC` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): [BPB-API-SYNC](feature-57-api-sync.md) (offline pack, preload, pull and conflict primitives); [BPA-NATIVE-SESSION-CUSTODY](feature-26-native-session-custody.md) (feature 26, session and event-feed custody); [BPA-DURABLE-PROCESS](feature-15-durable-process.md) (durable job and file-capability custody)
**Related:** BP-COUNTRY-PROFILE-EVIDENCE-001 (AC-001, AC-002); BP-RELEASE-OPERATIONS-001 and BP-OFFLINE-REPAIR-001 (owned by BPA-TYPED-OFFLINE and BPB-API-SYNC, referenced only); ADR-005, ADR-006, ADR-007; owner decisions LB-04-FACTS, LB-05, LB-18, OWNER-UX-001 (2026-10-07); FIRST_SCHOOL_PORTAL_V1 sections 1 and 6; CLAUDE.md rules 6, 7, 8 and 10; INV-AUTHZ-028

---

## User Stories

### US-28.1: Offline-recovery support claims name their exact operation and evidence cohort
**As a** release steward preparing a profile  
**I want** every offline-recovery claim (pack issuance, preload, pull catch-up, conflict read, queued-intent replay) to name the approved operation and the evidence cohort that proved it  
**So that** a passing Kenyan school/provider cohort cannot be read as support for another country or institution variant

**Priority:** P1  
**Independent test:** Run the profile-admission check with a Kenyan primary-school cohort fixture and attempt to enable the same offline operation for a second country and for a university variant; both must refuse while the Kenyan claim stays valid.  
**Acceptance scenarios:** see ### US-28.1 under Acceptance Criteria

### US-28.2: Unsupported-profile offline operations are undiscoverable and stay visible as unmet evidence
**As a** native-app or portal user whose school profile does not include an operation  
**I want** that operation to be absent from search, deep links, offline pack manifests, preload payloads and the generated SDK projections  
**So that** no unsupported country operation can be reached offline or online, while the engineering lead still sees the future requirement open with its unmet evidence tasks

**Priority:** P1  
**Independent test:** Request an offline pack manifest and a deep link for an operation outside the active profile; each answers the typed unavailable outcome, the generated TypeScript and Dart operation lists omit it, and the register still lists the requirement with open evidence tasks.  
**Acceptance scenarios:** see ### US-28.2 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-COUNTRY-PROFILE-EVIDENCE-001): Offline-recovery capability (offline pack creation and download, preload, pull catch-up, conflict read and queued-intent submission) MUST be admitted only for the exact approved country, institution variant, release profile and catalogue operation set whose evidence cohort is recorded; every supported claim MUST name that operation set and cohort.
- **FR-002** (BP-COUNTRY-PROFILE-EVIDENCE-001): A passing result for one country or provider cohort (for example a Kenyan school/provider fixture) MUST NOT enable, imply or widen support for another country or institution variant. The admission key is the tuple country, institution type, profile id, operation and evidence cohort; a missing tuple is denial, never a default.
- **FR-003** (BP-COUNTRY-PROFILE-EVIDENCE-001): An operation outside the active profile MUST be unreachable and undiscoverable through every path: search, navigation, deep link, offline pack manifest, preload payload, sync allowlist and the generated TypeScript and Dart operation lists, each failing closed with the typed unavailable outcome.
- **FR-004** (BP-COUNTRY-PROFILE-EVIDENCE-001): The future requirement for an unsupported country or variant MUST remain in the full-scope graph and register with honest, visibly unmet evidence tasks; removing it from a profile never closes, narrows or hides it.
- **FR-005** (BP-COUNTRY-PROFILE-EVIDENCE-001): The profile that governs an offline request MUST be derived on the server from the tenant and school record plus the signed release profile; client-supplied locale, country, header or device values never select it.
- **FR-006** (BP-COUNTRY-PROFILE-EVIDENCE-001): Any offline-recovery boundary statement (offline-capable portion, RPO, attention states) MUST be made only for the evidence cohort and MUST say "none" where the profile has no offline-capable portion, as FIRST_SCHOOL_PORTAL_V1 does.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-COUNTRY-PROFILE-EVIDENCE-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- The graph binds PRODUCT-D1..D5-BPA-OFFLINE-RECOVERY to one requirement, `BP-COUNTRY-PROFILE-EVIDENCE-001`, with two acceptance criteria. This feature therefore specifies how the offline-recovery surfaces are bounded by country-profile evidence. The offline repair, conflict, intent, preload, pull and send semantics themselves are owned by BPB-API-SYNC and are referenced, not redefined.
- The "Kenyan school/provider cohort" in `BP-COUNTRY-PROFILE-EVIDENCE-AC-001` is the criterion's adverse fixture. The first production cohort is the single school the owner names under LB-04-FACTS (country due 2026-10-16, identity due 2026-10-23); until then no real cohort exists and the fixture is synthetic.
- FIRST_SCHOOL_PORTAL_V1 is online-only (LB-18): no enabled journey has an offline-capable portion, the portal queue is disabled and purged, and native apps are not part of the profile. Offline recovery in this profile is therefore a set of disabled, undiscoverable operations plus a proof that they stay disabled.
- Catalogue operation ids are not yet assigned (LB-09 and ADR-007 are open); anchors and API rows name operation classes and use the register ids until the catalogue exists.
- Admission data is read from the signed release profile when ADR-007 is accepted; until then the helper in `graph-offline-recovery-policy-helper.ts` reads a versioned, non-activating policy input that grants nothing by itself.

## Edge Cases

- A second country shares the first country's currency, language or provider: still unsupported until its own tuple and evidence exist.
- A tenant record is edited to a different country after a pack was issued: the pack carries its profile id and is refused at download and replay; queued intents move to visible attention rather than being discarded.
- The same school holds two institution variants (for example a primary day school and a TVET unit): each variant needs its own tuple.
- A deep link or bookmark to an operation from an earlier, wider profile: answers typed unavailable, not 404-by-enumeration and not a redirect to a working screen.
- A generated SDK built from an older projection that still lists an operation: the server refuses it and the client shows the unsupported-version state rather than a retry loop.
- An evidence cohort that expires or is superseded: the claim becomes stale and the operation is withdrawn at the next boundary; recovery of already queued intent follows BPB-API-SYNC.
- A request that supplies a country header or locale that differs from the tenant profile: the server ignores it and logs only a redacted denial.

## Success Criteria

- **SC-001**: For each supported offline-recovery claim in a profile, a reviewer can name the exact approved operation ids and evidence cohort from the claim alone, and a profile with a claim lacking either is refused at admission (AC-001).
- **SC-002**: A fixture that passes for one country enables nothing for a second country or institution variant: 0 operations of the second profile are admitted, discoverable or invocable (AC-001).
- **SC-003**: For every operation outside the active profile, search, deep link, offline pack manifest, preload and both generated SDK projections expose 0 entries while the register still shows the requirement with at least one open evidence task (AC-002).
- **SC-004**: All 2 acceptance entries bound to this feature (one Gherkin scenario per distinct AC id) have an executable anchor in each of the four implementation tasks D2-D5 and a `SPEC-CASE requirement-trace` row in D1; `features/anchors/BPA-OFFLINE-RECOVERY.json` and `check_specs.py` agree row for row.
- **SC-005**: No claim of enablement, availability or release-readiness is made by this feature; its Release Status section is the only statement of profile standing, and it is derived from `FIRST_SCHOOL_PORTAL_V1` and the owner decisions of 2026-10-07.

---

## Data Ownership & Isolation

Profile admission is a control-plane fact with a closed catalogue class; it is never a caller-selected predicate (CLAUDE.md rule 5 and 8).

| Rule | Requirement |
|---|---|
| **Profile derivation** | The server derives country, institution variant and profile id from the tenant and leaf-school record and the signed release profile. The request body, headers and device locale are ignored for selection. |
| **Tenant and school predicates** | Every offline pack, preload, pull and conflict read still carries explicit tenant plus leaf-school (and resource) predicates; profile admission narrows operations, it never replaces the scope predicates. Backend Prisma bypasses RLS, so RLS is not relied on. |
| **Cross-profile denial** | An actor in a school whose profile lacks an operation gets the typed unavailable outcome with no hint that another profile has it. |
| **Admission authority** | Only the release-authority lane (ADR-007) can change which tuples are admitted; no tenant administrator, platform operator role label or rank can add one. |
| **Roles** | Role names create no authority. Reading the admission status needs the audit/ops capability; operating offline-recovery needs the per-operation capability in the grant. |
| **Delegation ceiling** | A grantor cannot delegate an offline-recovery operation the school's profile does not admit. |

---

## Key Entities

- **Release profile** (`profile_id`, country, institution variant, evidence cohort, operation set, effective window): the only source of admitted operations.
- **Evidence cohort**: named school/provider/device/network cohort with its recruitment, setting and limitations (`BP-COUNTRY-RESEARCH-001` discipline); a persona, anecdote or vendor blog is not a cohort.
- **Operation admission tuple**: (country, institution type, profile id, catalogue operation, cohort id); absence means denied.
- **Offline pack manifest**: server-issued, profile-stamped list of resources a pack may carry; never lists an unadmitted operation.
- **Unmet-evidence task**: graph/register record that keeps an unsupported country's requirement open and visible.

---

## API Requirements

Target operation classes (paths and `catalogue_operation_id` are assigned by LB-09; current neighbouring routes are shown for orientation and are all disabled in FIRST_SCHOOL_PORTAL_V1).

| Operation class | Method and path (current neighbour) | Authorization predicate | Notes |
|---|---|---|---|
| Admission check (internal, no public route) | `ProfileAdmissionPolicy.assert(tenant, school, operation)` called by every offline-recovery controller | tenant + leaf school + profile tuple | Throws the typed `RELEASE.OPERATION.DISABLED` domain error (the shared disabled-operation code; HTTP status fixed by feature 53, O-53-4 (decided 2026-10-09)). |
| Offline pack list/create/download | `GET/POST /lms/offline/packs`, `POST /lms/offline/packs/:id/download` | capability grant + admission + resource predicate | Manifest stamped with profile id; list paginated, max 100 per page. |
| Preload | `GET /offline/preload` | capability grant + admission | Payload contains only admitted resources; cursor opaque and scoped. |
| Offline pack request | `POST /sync/offline-pack` | capability grant + admission | DTO validated by class-validator; unknown fields rejected. |
| Conflict read | `GET /sync/conflicts/:table/:id` | capability grant + admission + resource predicate | Non-disclosing for out-of-scope ids. |
| Replay (allowlisted operation records only) | `POST /sync/:table`, `POST /sync/record/:table` | capability grant + admission + durable idempotency | Never arbitrary HTTP mutation. |
| Profile status read | operator/ops read of admission tuples | audit/ops capability | Returns the claim, operation ids and cohort names only. |

Errors use the single error envelope of `BP-ERROR-CONTRACT-001` (feature BPA-NATIVE-OFFLINE-JOURNEYS): an unsupported operation is a typed unavailable outcome, distinct from unauthenticated, forbidden, not-found and provider-degraded. `RELEASE.OPERATION.DISABLED` is the shared working label owned by feature 53: it MUST be registered once in `backend/src/common/errors/error-codes.ts` in that file's `DOMAIN.CATEGORY.SPECIFIC` form and published through OpenAPI before any anchor asserts it. Idempotency follows each operation's declared effect cardinality.

**Rate limits (provisional values per SECURITY_SPEC 1.2; the release profile replaces them with measured values and an abuse-test receipt).** Counters live in the shared `PostgresThrottlerStorage` (cross-instance) and fail closed when storage is unavailable; an over-limit request answers `429` with `Retry-After` and no scope hint. Per authenticated principal: pack manifest/download and preload reads `@Throttle({ long: { limit: 30, ttl: 60_000 } })`; pack creation and `POST /sync/offline-pack` `@Throttle({ long: { limit: 10, ttl: 60_000 } })` (the export-class abuse model); replay (`POST /sync/:table`, `POST /sync/record/:table`) is bounded per principal and device by the BPB-API-SYNC replay abuse model, and a legitimate post-outage catch-up for one device MUST succeed within that bound (load test in D5). A denied cross-profile attempt consumes the same budget as an admitted one so the limiter cannot be used as an admission oracle. All list endpoints are paginated at most 100 per page. The OpenAPI document and both generated clients list only operations admitted by the profile projection in force.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Offline recovery has no screen in FIRST_SCHOOL_PORTAL_V1 (online-only, native not in profile). The states below are required wherever a later profile enables the surface.

**Native (Flutter, Material 3 / Cupertino)** - sync status and offline-pack screens: loading (progress with cancel), empty (no packs), error (typed, with retry advice that never repeats a possible effect), offline (clearly labelled local state, never "saved"), and denied/unavailable ("This is not available for your school profile" with a support route and no enumeration of other profiles). Touch targets at least 48 dp, text scalable, TalkBack/VoiceOver labels on every state, no colour-only status.

**Portal (MUI)** - an operator "profile admission" read view in the platform area: table of admitted tuples with operation ids and cohort names, loading skeleton, empty state ("no profile admitted"), error alert, and a denied state for users without the audit/ops capability. WCAG 2.2 AA; keyboard operable; no personal data.

**Discovery** - search, navigation and deep-link resolution render the same typed unavailable screen for an unadmitted operation as for an unknown one, with no profile hints.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

No new business table is required by this feature; it constrains existing and planned structures.

- `release_profile_operation_admission` (control-plane catalogue class, provisioned by the release-authority lane, not tenant data): `profile_id`, `country_code`, `institution_type`, `catalogue_operation_id`, `evidence_cohort_id`, `effective_from`, `effective_to`, `profile_generation`. No `tenant_id` by design (closed control-plane class, server-derived scope, independently reviewed per `INV-AUTHZ-028`); RLS enabled with deny-all for non-service roles.
- Offline pack and sync records gain `profile_id` and `profile_generation` columns (existing tenant_id and school scope retained) so a pack or queued intent can be refused or moved to attention when the generation changes.
- Migrations only under `supabase/migrations/YYYYMMDDHHMMSS_description.sql`, reversible; `supabase/config.toml` and generated Supabase types are never hand-edited.
- Register rows for unsupported countries stay in `PRODUCT_REQUIREMENT_REGISTER.csv` with their open evidence tasks; no migration deletes them.

---

## Security, Privacy & Offline

**Threats.** (1) Cross-profile promotion: a pass in one country is read as support elsewhere. (2) Enumeration: probing which operations other profiles have. (3) Client-selected profile through locale or headers. (4) Stale generated SDK or cached manifest exposing a withdrawn operation. (5) Admission data tampering.

**Controls.** Server-derived profile; deny by absence of the admission tuple; typed unavailable outcome identical for unknown and unadmitted operations; manifests and preload stamped with profile generation and checked on download and replay; admission changes only through the signed release profile; denials logged with redacted identifiers (no protected ids or payloads).

**PII classes.** None added. Evidence cohorts must not carry personal data of participants beyond the approved research record.

**Audit events.** Profile admission changes, denied cross-profile attempts (counted, redacted), manifest issuance with profile generation.

**Offline-capable portion.** None in FIRST_SCHOOL_PORTAL_V1 (online-only, LB-18). For any later profile the offline-capable portion is exactly the allowlisted operation records that profile names; queued intents, retry limits and attention states follow BPB-API-SYNC, and a limit or profile withdrawal never silently deletes intent. Recovery point: the server holds every acknowledged operation; unsaved device-only input is lost with the device and the UI says so.

---

## Non-Functional Requirements

**Performance (budgets are profile evidence, not defaults).** The admission check is an in-process lookup of a cached, generation-stamped tuple set; it adds no network call to a request. Budget to be measured and recorded in the profile: admission decision p95 under 5 ms on the backend; pack manifest generation bounded by the profile's resource count with at most 100 entries per page; preload pagination at most 100 per page. Native cold start and memory are measured on a current, obtainable low-end Android phone over a constrained mobile network and recorded as versioned profile evidence (CLAUDE.md rule 7); no figure in this file is a claim.

**Scale.** One tenant, one school (profile limits: up to 1,500 active enrolments, 150 staff); the tuple table holds tens of rows per profile. Concurrency: admission reads are lock-free; generation bumps are atomic.

**Availability and RPO/RTO.** Admission data is control-plane state held in PostgreSQL; if it cannot be read, offline-recovery operations fail closed (unavailable) while unrelated safe capabilities keep working. RPO for acknowledged server writes is the database backup policy (LB-32); device-held unsynced input has no server RPO and the UI says so. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent.

**Localisation.** English-only UI in V1 (OWNER-UX-001). Typed unavailable copy uses localisation keys so later locales add text without code changes; dates and calendars follow the school profile; no country name is hard-coded in copy.

**Accessibility.** WCAG 2.2 AA on the operator read view; native states meet platform accessibility guidance.

**Data retention.** Admission tuples and their change history are retained as audit facts for the profile's retention schedule; no personal data is stored in them.

---

## Observability & Operations

- **Logs:** structured, redacted. Denials record operation class, profile id, outcome code and correlation id only; never tenant-private identifiers, tokens or request payloads.
- **Metrics:** `offline_recovery_admission_denied_total{operation_class,reason}`, `offline_recovery_manifest_issued_total`, `profile_generation_mismatch_total`. Denial-rise alert (recommended default, OPEN item 4 below): more than 20 admission denials for one `operation_class` within 15 minutes, or more than 3x the trailing 7-day hourly median, within 24 hours after a profile generation change pages the owner of the release lane; any value the owner sets replaces it in the profile.
- **Traces:** one span per admission decision carrying the profile generation (not the tenant name).
- **Alerts and SLO impact:** alert on any successful offline-recovery operation whose tuple is absent (should be zero), on admission-store read failures, and on manifest/profile-generation drift. Each alert names its owner and runbook.
- **Audit events:** profile admission change; manifest issuance with generation; cross-profile attempt (count only).
- **Runbook entries:** "withdraw an operation from a profile", "profile generation mismatch on replay", "evidence cohort expired".
- **Support tooling:** an operator read view (no write path) listing admitted tuples and cohort names; support never reads school content.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Reconciliation and idempotency | Recovery |
|---|---|---|---|---|
| Admission store unreadable | read error / health check | Typed unavailable for offline-recovery operations only; the rest of the portal works | No effect is started; nothing is queued as success | Restore store; operations resume; no replay of refused work is fabricated |
| Profile narrowed while a pack is on a device | `profile_generation` mismatch at download/replay | Pack shows "no longer available for your school profile"; queued intents move to visible attention with preserved work and a safe typed next action | Intents keep their `intent_id`; none is deleted by a status code (`BP-CAND-0314`) | Re-admit the tuple or let the school administrator discard under a reviewed action |
| Network loss during manifest download | client timeout | Download pauses, labelled as local state | Download is a read; resumable only if the manifest declares a fresh acknowledged offset | Retry authenticated; capability reacquired under current authority |
| Duplicate / lost-response replay | same `intent_id`, new `request_id` | One outcome, never "saved" before server acknowledgement | Durable idempotency returns the same effect set | Status read by intent id |
| Concurrent profile edit and request | generation compare-and-set | Request refused with typed stale-profile outcome | No partial admission | Retry after refresh |
| Revoked access mid-flow | next protected boundary re-check | Action removed; direct URL and replay deny | Initiated external effects (none in V1) enter restricted reconciliation | Reinstatement via a new grant |
| Evidence cohort superseded | cohort expiry job | Claim marked stale in operator view | Operation withdrawn at next boundary | Attach new cohort evidence |

---

## Rollout, Migration & Feature Flags

- **Gating:** every offline-recovery operation is gated by its admission tuple; in FIRST_SCHOOL_PORTAL_V1 none is admitted, so the feature ships dark. The kill-switch is removal of the tuple (takes effect at the next boundary, no deploy). There is no flag that bypasses the admission check; the only flag is the step (2) report-only mode of the generation-stamp check described under Rollback.
- **Migration order (expand/contract):** (1) add nullable `profile_id`/`profile_generation` columns and the admission table; (2) deploy code that writes and checks them in report-only mode; (3) backfill existing packs with the tenant profile; (4) enforce; (5) contract only after one full release of enforcement. Every migration is reversible and lives under `supabase/migrations/`.
- **Data import:** none. There is no existing offline data to import for the first school.
- **Rollback:** restore the previous admission-tuple generation (which can only re-admit what that signed generation admitted) and keep the columns; never drop the register rows for unsupported countries. Report-only mode applies **only** to the new `profile_generation` stamp check on packs and intents issued before step (4); deny-by-absence of the admission tuple is never report-only, never behind a flag and never disabled by rollback (FR-002, FR-003, `INV-AUTHZ-028`). Flipping the generation-stamp check back to report-only cannot admit an operation whose tuple is absent.
- **Release order:** D2 policy input (non-activating) -> D3 primitives -> D4 journeys -> D5 acceptance; activation only through the ADR-007 envelope and owner receipts.

---

## Dependencies, Risks & Open Questions

**Upstream:** BPB-API-SYNC (offline primitives), BPA-DURABLE-PROCESS (jobs/file capability), BPA-NATIVE-SESSION-CUSTODY (session, event-feed catch-up), ADR-007 (signed profile and operation catalogue), LB-04-FACTS (which country), LB-09/LB-10 (catalogue and trust receipts). **Downstream:** every later country or institution profile reuses the admission tuple.

| Risk | Mitigation |
|---|---|
| Admission becomes a default-on flag and one country's pass is read as many | Deny by absence; tests assert the second profile admits nothing |
| Client locale or header selects profile | Server-derived only; negative test |
| Unsupported requirement silently disappears from the register | Catalogue-freshness gate keeps the row and its open evidence task |
| Profile generation drift strands queued work | Attention state with preserved intent; runbook |
| Evidence cohort is a persona or vendor blog | Cohort record requires recruitment, setting, device, language and limits (`BP-COUNTRY-RESEARCH-001`) |

**Open questions.** (Each is now answered in "Decisions applied 2026-10-09" at the end of this section, which governs over any older open label or recommended default here; owner-only items stay open.) (1) Which country does the owner name for the first school? Owner, due 2026-10-16 (LB-04-FACTS). (2) Is the admission table part of the ADR-007 registry or a separate control-plane table? Release-authority lane, before LB-09 sizing. (3) Does the graph intend this package to carry any offline repair semantics beyond country-profile evidence? Engineering lead, next graph reconciliation (see Blueprint Reconciliation C1). (4) OPEN: denial-rise alert threshold and on-call route for the release lane. Owner via OWNER-OPS-001 / OPS-ALERTING-001, before any profile admits an offline-recovery tuple; recommended default: more than 20 denials per operation class in 15 minutes or more than 3x the trailing 7-day hourly median within 24 hours of a generation change. (5) OPEN: provisional rate-limit values above. Release-profile approver (LB-34 calibration), before activation; recommended default: the values stated in API Requirements.

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-34** (DECIDED-PENDING-EVIDENCE). Rate-limit calibration: every provisional per-operation throttle a spec introduces (04, 08, 24, 28, 29 FR-032, 44, 54, 59, 64, 68, 69 FR-012, 75, 84, 89) plus the live tiers. **Decided value:** Adopt each spec's stated value as the provisional planning value, implemented as a per-route @Throttle override read from configuration, on the shared PostgresThrottlerStorage across Vercel instances, fail-closed on counter-store failure, answering 429 with Retry-After and a neutral body. Live tiers stay short 5/1 s, medium 30/10 s, long 120/60 s. Calibration rule: after the LB-34 staging load run a value may be lowered freely and raised only by a recorded decision citing the measurement; final values are frozen in the release receipt. Named values: alumni writes 20/min per principal and 300/h per tenant (44); payroll 10/10/5 per principal per hour (29); LMS offline preload 10/h and renewals 30/h per principal (69); provider prompts 3 per payer per 10 min, 30 per tenant per min, payouts/mandates 10 per approver per hour (75); barcode lookups 60/min per principal (59). Evidence that changes it: the LB-34 staging load run (150 staff on one address, credential-stuffing test).
- **OPS-ALERTING-THRESHOLDS** (DECIDED-PENDING-EVIDENCE). Alert thresholds and on-call routes introduced by specs (README item 'alert thresholds under OPS-ALERTING-001'): 03, 05, 09, 16, 23, 28, 29, 33, 36, 38, 55, 56, 63, 64, 66, 68, 73, 78, 82, 83, 86, 91, 93, 95, 96. **Decided value:** Adopt each spec's stated recommended default as the provisional threshold, routed through the OPS-ALERTING-001 stack (Checkly plus Pushover default, Better Stack fallback) to the solo on-call owner. Invariant breaches page at a threshold of one and are never tuned away: publication without consent read or public projection without PUBLISHED record (03), double open loan for one copy (23), any job_effect_duplicate_total increment (95), any admission without a capability owner or impersonation row without expires_at (82), any committed audit-write failure (03). Age/ratio alerts start at the spec defaults (for example 09: 1 h/24 h indeterminate, 10 min outbox, 2 school days untriaged; 56: provider-effect indeterminate ticket 15 min, page 4 h, payment-class 1 h; 95: pending > 10 min, 3 lease losses in 1 h, lag > 2x interval; 96: accept failures > 5 per invitation per hour or 3x trailing rate; 82: cross-scope denials > 5x trailing 7-day hourly mean, minimum 20/h; 28: > 20 denials per class in 15 min or 3x median after a generation change; 38: open uncertain handover 10 min; 63: stale cue 5 school days; 91: conflicted component 10 school days as a rule value). Evidence that changes it: alert volume and false-positive rate over staging and the 28-day observation window (only age/ratio thresholds may move; invariant pages stay at one).
- **LB-04-FACTS** (OWNER-ONLY). Which real school pilots first and in which country (11, 28 Q1, 29 Q1, 62 Q2, 74, 49 Q2, 24)? **Decided value:** Owner-only fact: name the school's country by 2026-10-16 and its legal identity by 2026-10-23. Everything else (timezone, currency, language, jurisdiction, regulator) derives from it or comes from the principal. Until then no production cohort, and LB-07, LB-08, LB-29 and the cohort fields cannot finish. Stays open, owner-only.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-28-2** (DECIDED). Is the offline-recovery admission table part of the ADR-007 registry or a separate control-plane table? **Decided value:** Part of the ADR-007 signed registry: admission tuples are signed, content-addressed manifest entries for the first profiles (no separate table), consistent with feature 35; a CONTROL_PLANE table is added only if runtime lookup is required.
- **O-28-3** (DECIDED). Does the offline-recovery package carry repair semantics beyond country-profile evidence? **Decided value:** No; it carries country/institution admission evidence only, and offline repair semantics stay with features 25, 39 and 57.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

| Layer | What is proved | Anchor home |
|---|---|---|
| Unit (policy helper) | Admission tuple logic: a Kenyan fixture admits nothing for a second country or institution variant; missing tuple denies; server-derived profile ignores client values | D2 `graph-offline-recovery-policy-helper.spec.ts` |
| Integration (real PostgreSQL) | Profile-stamped pack/preload/replay primitives with tenant plus school predicates; generation mismatch moves intents to attention | D3 `offline-packs.service.spec.ts`, `sync-generated-contract.integration.spec.ts` |
| Contract | Generated OpenAPI and both client projections list only admitted operations; digest compared with checked-in projections | D3 `sync-generated-contract.integration.spec.ts` |
| Journey | Cross-profile request and deep link answered with the typed unavailable outcome | D4 `sync-offline-authz.spec.ts`, `offline-preload.controller.spec.ts` |
| Acceptance | Both ACs end to end plus the register-still-open check | D5 `graph-offline-recovery-acceptance.spec.ts` |
| Security | Two-tenant, two-sibling fixture; separately constructed authorized and forbidden actors; enumeration probes | all of D3-D5 |

**Gates that must pass:** `node scripts/canonical-backend-verification.mjs run` then `check` (docker daemon first), `bash scripts/ci-local-gates.sh` (including the tsc gate, because ts-jest is transpile-only), coverage gate 99/99/99/81, `openapi-freshness`, the semgrep invariants ratchet (`.semgrep-baseline` may not grow), god-file caps (services 200, controllers 150 lines), and the spec-clause gates (no gate without a clause; `UNENFORCED` may not grow).

**Mutation proof:** for each anchor, revert the guarded behavior, watch the anchor fail, restore, watch it pass; record in the round entry with `spec_clauses`.

---

## DevSecOps & Supply Chain

**STRIDE.** Spoofing: client claims a country (ignored; server-derived). Tampering: admission rows edited by a tenant admin (control-plane class, no tenant write path). Repudiation: admission changes audited with actor and receipt. Information disclosure: cross-profile enumeration (identical unavailable outcome). Denial of service: manifest generation unbounded (page and size caps; rate limit). Elevation: role label or rank enabling an operation (denied; per-operation capability only).

**OWASP mapping.** API1 BOLA (resource predicates), API3 property-level authorization (operation DTOs), API5 function-level authorization (per-operation capability), API9 improper inventory (generated operation list equals profile), ASVS V4 access control, V8 data protection.

**Tooling.** New semgrep rule in `.claude/semgrep/brightpath-invariants.yml` flagging an offline controller without the admission call; ratchet must not grow. Secrets: none introduced; no credential in manifests. Dependencies: none new; if one is proposed it needs licence, maintenance and CVE review and a lockfile entry. SBOM and signed-release impact: none beyond the existing artifacts. Service role: admission reads use a least-privilege read path; the control-plane table has no write grant for the application role.

---

## Code Quality & Consistency

Layering: controller (thin, DTO-validated, Swagger-decorated) -> service -> `profile-admission` helper; no admission logic in controllers. Reuse: `backend/src/offline/*` and `backend/src/sync/*` modules, `sync-tenant-scope.helper.ts` and `organization-scope.helper.ts` for scope predicates, `errors/` domain exception for the typed unavailable outcome, the shared pagination DTO (max 100). New helper goes in `backend/src/common/graph-offline-recovery-policy-helper.ts` (D2 file, uncapped helper). Naming follows `*.helper.ts`, `*.service.ts`, `*.controller.ts`. File caps: services at most 200 lines, controllers 150, portal 300, Flutter lib 200 (extract to helpers rather than grow). Generated files (`apps/portal/src/integrations/supabase/types.ts`, `client.ts`, `supabase/config.toml`, generated OpenAPI clients) are never hand-edited. Consistent with siblings: feature 25 (error envelope), feature 27 (surface boundaries), BPB-API-SYNC (primitives).

---

## UX Content, Design System & Accessibility

No new visual language: web uses MUI v7 with `sx`/`styled()` and the existing theme tokens; native uses Material 3/Cupertino widgets. Information architecture: the operator read view lives under the platform area (`/platform/*`); offline-pack screens live in the native app only when a profile admits them. Copy is plain language and says what to do: "This is not available for your school profile. Contact your administrator." Never name other countries or profiles. Keys, not strings, so localisation and RTL readiness need no code change; layouts use logical start/end properties. Low-bandwidth: the operator view is a single small paginated table. WCAG 2.2 AA is verified with keyboard-only runs, screen-reader labels (NVDA/TalkBack), 4.5:1 contrast and 48 dp touch targets, automated with axe in Playwright for the portal view and widget semantics tests in Flutter.

---

## Compliance & Data Governance

**Data classes.** No personal data is added. Evidence cohorts must be stored as aggregate research records; participant personal data is out of scope and requires its own consent and retention decision. **Minimisation.** Admission rows carry codes and ids only. **Lawful basis / consent.** None needed for admission metadata; any cohort recruitment follows the research lane's approved basis (LB-08 matrix). **Retention and deletion.** Admission history is audit data kept per the profile schedule; no erasure of audit facts except under the LB-08 legal-hold and rights rules. **Subject access / export.** Not applicable to admission rows. **Cross-border.** The country profile is exactly what decides whether a data flow is lawful; this feature refuses to infer lawfulness from a passing cohort (links: LB-08 legal matrix, `BP-LEGAL-001`). **Processor obligations.** Supabase and Vercel remain the processors named in the profile; no new processor. **Audit trail.** Admission changes and cross-profile denials as in Observability.

---

## Documentation & Support

Swagger decorators on every touched endpoint and a regenerated `backend/openapi.json`; update `docs/architecture/OFFLINE_SYNC.md` with the profile-stamping rule; add a release-steward guide "Claiming an operation for a profile" and a runbook "Withdraw an operation from a profile / profile generation mismatch"; add a support note for the unavailable screen copy; extend `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` with the clause that no passing cohort enables another profile (SPECIFY step, same commit as the first fix); release notes list "no offline-recovery operation is enabled in FIRST_SCHOOL_PORTAL_V1". Training material: none for V1 (no user-facing change); the owner receives the one-page cohort-claim checklist.

---

## Blueprint Reconciliation

BLUEPRINT.md chapter 12 (African Market, Country & Institution Profiles) is the source. Both candidates are `ACCEPTED` future specifications in `BLUEPRINT_RECONCILIATION.json`; canonical Blueprint approval still needs the captured independent review (`independent_review` is null), so nothing here is activation approval. `BP-CAND-0356` is owned by BP-RELEASE-OPERATIONS-001 (BPA-TYPED-OFFLINE) and is cited because it states the undiscoverable/fail-closed half of AC-002; `BP-CAND-0333` owns the evidence-profile outcome.

### Source spans

| Candidate | BLUEPRINT.md lines | Section | Owning requirement | Reviewed outcome | Disposition |
|---|---|---|---|---|---|
| `BP-CAND-0333` | 2565-2571 | 12. African Market, Country & Institution Profiles > 11.8 Conformance and non-goals > Independent proof | `BP-COUNTRY-PROFILE-EVIDENCE-001` | Country support is an evidenced profile rather than a continental default. | ACCEPTED |
| `BP-CAND-0356` | 2774-2777 | 12. African Market, Country & Institution Profiles > 12.10 Profile acceptance matrix > Independent proof | `BP-RELEASE-OPERATIONS-001` | Unsupported profiles stay unavailable without narrowing the overall target. | ACCEPTED |

### Contradictions and resolutions

| # | BLUEPRINT.md / source statement | Conflicts with | Resolution | Status |
|---|---|---|---|---|
| C1 | Package name "offline recovery" vs graph-bound requirement `BP-COUNTRY-PROFILE-EVIDENCE-001` (country-profile evidence) | Feature name implies repair/conflict semantics | Scope limited to the bound requirement; repair, conflict, intent and pull semantics stay with BPB-API-SYNC (`BP-OFFLINE-REPAIR-001`, `BP-OFFLINE-CONFLICT-001`) | Resolved by scoping; confirm in the next graph reconciliation (OPEN: DECISION-1c24a06ac5bad3436bc0 binding review) |
| C2 | AC-001 names a "Kenyan school/provider cohort" | FIRST_SCHOOL_PORTAL_V1 section 1: "the named school's country only"; school not yet named | Kenya is the criterion's adverse fixture; the production cohort is whatever country LB-04-FACTS names | OPEN until the owner names the school country (LB-04-FACTS, J-C07; due 2026-10-16) |
| C3 | BLUEPRINT.md 11.1 describes Flutter as "offline-first for named daily journeys" | LB-18 and FIRST_SCHOOL_PORTAL_V1 section 6: online-only, native not in profile | Blueprint sentence is a future-profile outcome; this profile enables nothing offline | Resolved (LB-18, LB-05) |
| C4 | BLUEPRINT.md 12 says Africa is never a single locale; CLAUDE.md product vision says "all 54 African countries" | CLAUDE.md: reach objective, not a support claim | Consistent: reach objective vs evidenced support; this feature implements the distinction | Resolved |
| C5 | BLUEPRINT.md examples, vendors and dates in chapter 12 | PRODUCT_SPEC: examples are not requirements | Not copied into requirements; only the two accepted outcomes are carried | Resolved (BLUEPRINT_REQUIREMENT_DECISIONS) |

---

## Acceptance Criteria (Gherkin)

### US-28.1 — Offline-recovery support claims name their exact operation and evidence cohort

Scenarios cover the claim-naming side of `BP-COUNTRY-PROFILE-EVIDENCE-AC-001` and the server-derived profile key.

#### Scenario: BP-COUNTRY-PROFILE-EVIDENCE-AC-001: A passing Kenyan school/provider cohort cannot enable another country or institution variant

*   **Given** a profile admitting offline pack, preload and replay operations for one Kenyan primary-day-school cohort with a named evidence cohort
*   **And** a second country profile and a university institution variant with no approved evidence, in separate tenants
*   **When** a release steward submits a support claim for the second country and for the university variant using the Kenyan cohort as proof
*   **Then** both claims are refused at admission and the Kenyan claim stays valid and unchanged
*   **And** every accepted claim lists its exact approved operation ids and the evidence cohort id, and a claim missing either is refused
*   **And** a request in the second country's tenant for the same operation answers the typed unavailable outcome
*   **And** the outcome is recorded against `BP-COUNTRY-PROFILE-EVIDENCE-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: Client-supplied country or locale cannot select the profile (`BP-COUNTRY-PROFILE-EVIDENCE-AC-001`)

*   **Given** a user whose school profile admits only the Kenyan primary-day-school operations
*   **When** the client sends a request for an offline pack with a country header and device locale of another country
*   **Then** the server derives the profile from the tenant and school record and the signed release profile, ignores the header and locale, and answers exactly as it would without them
*   **And** a redacted denial is counted and no profile hint is returned

#### Scenario: Superseded evidence cohort withdraws the claim at the next boundary (`BP-COUNTRY-PROFILE-EVIDENCE-AC-001`)

*   **Given** an admitted offline-recovery tuple whose evidence cohort is later superseded
*   **When** the next protected request or replay arrives
*   **Then** the operation is refused as unavailable, queued intents move to visible attention with preserved work, and the claim shows as stale in the operator view
*   **And** nothing already acknowledged by the server is altered

---

### US-28.2 — Unsupported-profile offline operations are undiscoverable and stay visible as unmet evidence

Scenarios cover the discovery side of `BP-COUNTRY-PROFILE-EVIDENCE-AC-002` and the graph-honesty side of both criteria.

#### Scenario: BP-COUNTRY-PROFILE-EVIDENCE-AC-002: A search/deep link/generated SDK cannot expose an unsupported country's operation

*   **Given** an operation, `OP-X`, that belongs only to an unsupported country profile
*   **And** a full-scope requirement for that country that has unmet evidence tasks
*   **When** a user searches for `OP-X`, follows a deep link to it, requests an offline pack manifest or preload containing it, and a client inspects the generated TypeScript and Dart operation lists
*   **Then** search returns nothing, the deep link and manifest request answer the typed unavailable outcome, and neither generated list contains `OP-X`
*   **And** the requirement remains in the full-scope graph and register with honest unmet evidence tasks and no claim of support
*   **And** the outcome is recorded against `BP-COUNTRY-PROFILE-EVIDENCE-AC-002` and its evidence appears in the Test Coverage Map

#### Scenario: Deep link to an operation from an earlier, wider profile (`BP-COUNTRY-PROFILE-EVIDENCE-AC-002`)

*   **Given** a bookmark or deep link created under a wider profile
*   **When** the user opens it under the narrower active profile
*   **Then** the typed unavailable screen is shown, identical to the screen for an unknown operation, with no redirect to a working screen
*   **And** no operation of another profile is named or counted in the response

#### Scenario: Register keeps the unsupported requirement open (`BP-COUNTRY-PROFILE-EVIDENCE-AC-002`)

*   **Given** a requirement for a second country that no profile admits
*   **When** the profile and the catalogue-freshness gate are regenerated
*   **Then** the requirement is still listed in the register and graph with at least one unmet evidence task
*   **And** the gate fails if the row, its evidence task or its open status is removed or marked satisfied

---

## Test Coverage Map

One row per `ac_map` entry of every graph task; the same rows, in the same order, are in `features/anchors/BPA-OFFLINE-RECOVERY.json`. D1 rows are specification traces; D2-D5 rows are executable. Anchors whose file is not in the task's declared write paths are listed under `new_paths` in the anchors file and in the open items of this feature.

| Scenario | Task | Requirement | AC | Executable anchor |
|---|---|---|---|---|
| BP-COUNTRY-PROFILE-EVIDENCE-AC-001: A passing Kenyan school/provider cohort cannot enable another country or institution variant | D1 | `BP-COUNTRY-PROFILE-EVIDENCE-001` | `BP-COUNTRY-PROFILE-EVIDENCE-AC-001` | `SPEC-CASE requirement-trace` |
| BP-COUNTRY-PROFILE-EVIDENCE-AC-002: A search/deep link/generated SDK cannot expose an unsupported country's operation | D1 | `BP-COUNTRY-PROFILE-EVIDENCE-001` | `BP-COUNTRY-PROFILE-EVIDENCE-AC-002` | `SPEC-CASE requirement-trace` |
| BP-COUNTRY-PROFILE-EVIDENCE-AC-001: A passing Kenyan school/provider cohort cannot enable another country or institution variant | D2 | `BP-COUNTRY-PROFILE-EVIDENCE-001` | `BP-COUNTRY-PROFILE-EVIDENCE-AC-001` | `JEST-CASE backend/src/common/graph-offline-recovery-policy-helper.spec.ts::policy: BP-COUNTRY-PROFILE-EVIDENCE-AC-001: A passing Kenyan school/provider cohort cannot enable another country or institution variant` |
| BP-COUNTRY-PROFILE-EVIDENCE-AC-002: A search/deep link/generated SDK cannot expose an unsupported country's operation | D2 | `BP-COUNTRY-PROFILE-EVIDENCE-001` | `BP-COUNTRY-PROFILE-EVIDENCE-AC-002` | `JEST-CASE backend/src/common/graph-offline-recovery-policy-helper.spec.ts::policy: BP-COUNTRY-PROFILE-EVIDENCE-AC-002: A search/deep link/generated SDK cannot expose an unsupported country's operation` |
| BP-COUNTRY-PROFILE-EVIDENCE-AC-001: A passing Kenyan school/provider cohort cannot enable another country or institution variant | D3 | `BP-COUNTRY-PROFILE-EVIDENCE-001` | `BP-COUNTRY-PROFILE-EVIDENCE-AC-001` | `JEST-CASE backend/src/offline/offline-packs.service.spec.ts::primitive: BP-COUNTRY-PROFILE-EVIDENCE-AC-001: A passing Kenyan school/provider cohort cannot enable another country or institution variant` |
| BP-COUNTRY-PROFILE-EVIDENCE-AC-002: A search/deep link/generated SDK cannot expose an unsupported country's operation | D3 | `BP-COUNTRY-PROFILE-EVIDENCE-001` | `BP-COUNTRY-PROFILE-EVIDENCE-AC-002` | `JEST-CASE backend/src/sync/sync-generated-contract.integration.spec.ts::primitive: BP-COUNTRY-PROFILE-EVIDENCE-AC-002: A search/deep link/generated SDK cannot expose an unsupported country's operation` |
| BP-COUNTRY-PROFILE-EVIDENCE-AC-001: A passing Kenyan school/provider cohort cannot enable another country or institution variant | D4 | `BP-COUNTRY-PROFILE-EVIDENCE-001` | `BP-COUNTRY-PROFILE-EVIDENCE-AC-001` | `JEST-CASE backend/src/sync/sync-offline-authz.spec.ts::journey: BP-COUNTRY-PROFILE-EVIDENCE-AC-001: A passing Kenyan school/provider cohort cannot enable another country or institution variant` |
| BP-COUNTRY-PROFILE-EVIDENCE-AC-002: A search/deep link/generated SDK cannot expose an unsupported country's operation | D4 | `BP-COUNTRY-PROFILE-EVIDENCE-001` | `BP-COUNTRY-PROFILE-EVIDENCE-AC-002` | `JEST-CASE backend/src/offline/offline-preload.controller.spec.ts::journey: BP-COUNTRY-PROFILE-EVIDENCE-AC-002: A search/deep link/generated SDK cannot expose an unsupported country's operation` |
| BP-COUNTRY-PROFILE-EVIDENCE-AC-001: A passing Kenyan school/provider cohort cannot enable another country or institution variant | D5 | `BP-COUNTRY-PROFILE-EVIDENCE-001` | `BP-COUNTRY-PROFILE-EVIDENCE-AC-001` | `JEST-CASE backend/src/common/graph-offline-recovery-acceptance.spec.ts::acceptance: BP-COUNTRY-PROFILE-EVIDENCE-AC-001: A passing Kenyan school/provider cohort cannot enable another country or institution variant` |
| BP-COUNTRY-PROFILE-EVIDENCE-AC-002: A search/deep link/generated SDK cannot expose an unsupported country's operation | D5 | `BP-COUNTRY-PROFILE-EVIDENCE-001` | `BP-COUNTRY-PROFILE-EVIDENCE-AC-002` | `JEST-CASE backend/src/common/graph-offline-recovery-acceptance.spec.ts::acceptance: BP-COUNTRY-PROFILE-EVIDENCE-AC-002: A search/deep link/generated SDK cannot expose an unsupported country's operation` |

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file and its anchors file):

```text
Implement Feature 28 from @features/feature-28-offline-recovery.md on branch `feature/28-offline-recovery`.

Use @features/anchors/BPA-OFFLINE-RECOVERY.json as the executable contract: every row is a test to create or extend, in the file named by the anchor, with exactly the quoted case name.
Layer order: policy helper (D2: backend/src/common/graph-offline-recovery-policy-helper.ts + spec) -> profile-stamped offline/sync primitives (D3) -> joined journey checks (D4) -> acceptance spec (D5).
Tenant and school predicates stay explicit on every query; profile admission narrows operations and never replaces them. No arbitrary HTTP mutation replay; no direct Supabase business calls.
Regenerate OpenAPI and both client projections only through the pinned scripts; run `node scripts/canonical-backend-verification.mjs run` then `check` (docker daemon first).
Do not implement behavior not in this spec; offline repair semantics belong to BPB-API-SYNC.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPA-OFFLINE-RECOVERY.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPA-OFFLINE-RECOVERY`: `backend/src/offline/offline-recovery.controller.ts`, `backend/src/offline/offline-recovery.helper.ts`, `backend/src/offline/dto/offline-recovery.dto.ts`

---

## Definition of Done

- [ ] every anchor in `features/anchors/BPA-OFFLINE-RECOVERY.json` implemented and passing in its canonical check (D2 helper spec, D3 primitives, D4 journeys, D5 acceptance); no anchor weakened to pass
- [ ] migrations applied and reversible; OpenAPI + generated TypeScript and Dart clients regenerated through the pinned scripts and the whole diff reviewed
- [ ] isolation / authorization negative tests pass (two tenants, two sibling leaves, separately constructed authorized and forbidden actors)
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] profile-admission helper spec (D2) proves a Kenyan fixture enables nothing for a second country or institution variant, with a mutation proof (revert the tuple check, watch it fail)
- [ ] offline pack manifests, preload payloads, sync allowlists and both generated SDK operation lists contain only admitted operations (diff-checked in CI)
- [ ] unsupported-country requirements remain in the register with open evidence tasks after the change (checked by the catalogue-freshness gate)
- [ ] a negative test proves that neither rollback, the generation-stamp report-only mode nor any flag admits an operation whose admission tuple is absent (mutation proof: add a bypass flag, watch the D2 and D5 anchors fail)
- [ ] provisional rate limits applied with shared `PostgresThrottlerStorage` counters, fail-closed on storage loss, and a D5 load case shows one device's legitimate catch-up succeeds within the replay bound

---

## Out of Scope

- Offline repair, conflict, intent, preload, pull and send semantics (`BP-OFFLINE-*`): feature [BPB-API-SYNC](feature-57-api-sync.md).
- Release-operations activation, signed profile format and operation catalogue (`BP-RELEASE-OPERATIONS-001`): feature [BPA-TYPED-OFFLINE](feature-39-typed-offline.md) and ADR-007.
- Native local authentication, transport trust and distribution: [BPB-SECURITY-PRINCIPAL-THREAT](feature-82-security-principal-threat.md) and [BPB-SECURITY-KEYS-SUPPLY-CHAIN](feature-80-security-keys-supply-chain.md).
- Boundary rules per surface (marketing, portal, PWA, native): feature 27 [BPA-OFFLINE-BOUNDARIES](feature-27-offline-boundaries.md).
- Error envelope and native attention states: feature 25 [BPA-NATIVE-OFFLINE-JOURNEYS](feature-25-native-offline-journeys.md).
- Selecting or researching a real country cohort (`BP-COUNTRY-RESEARCH-001`): owner decision LB-04-FACTS and the research lane; this feature only refuses to infer support without one.
- Any claim that a country other than the named school's is supported.

---

## Release Status

| Row | Standing in FIRST_SCHOOL_PORTAL_V1 | Evidence of that standing |
|---|---|---|
| `BP-COUNTRY-PROFILE-EVIDENCE-001` | Full-scope control prerequisite (register profile FULL_SCOPE_PROPOSAL_UNAPPROVED); cited in the profile's section 1 prose ("no other country is supported or claimed") but not in its control-prerequisite list; never enabled as a journey | Profile section 1; register |
| Offline pack, preload, pull, conflict, replay operations | **Disabled** (list C: `BP-OFFLINE-PRELOAD-001`, `BP-OFFLINE-INTENT-001`, `BP-OFFLINE-PULL-001`, `BP-OFFLINE-SEND-001`, `BP-OFFLINE-CONFLICT-001`, `BP-OFFLINE-REPAIR-001`) | Profile section 3C; LB-18 |
| Offline-capable portion | None (online-only); portal queue disabled and purged | LB-18, profile section 6 |

**Waiting on owner decisions:** the named school and its country (LB-04-FACTS), the signed profile receipts (LB-05 PROFILE-R1) and the ADR-007 envelope (LB-09, LB-10).

**Post-launch:** a second country, institution variant or offline-capable journey each needs its own tuple, evidence cohort, review and receipt; none is inferred from this feature.

### Register standing of each bound requirement

Generated from `PRODUCT_REQUIREMENT_REGISTER.csv` and `FIRST_SCHOOL_PORTAL_V1.md` (sections 3A, 3B, 3C and the control-prerequisite list); the register disposition `APPROVED_REQUIREMENT` is a preparer's label, not approval.

| Requirement | Kind | Register profile | FIRST_SCHOOL_PORTAL_V1 standing |
|---|---|---|---|
| `BP-COUNTRY-PROFILE-EVIDENCE-001` | CONTROL_PREREQUISITE | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in lists A, B or C: full-scope row, disabled |

**Activation blockers from the register (generated).** 1 of the 1 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? This section answers it for this feature without claiming any state the evidence does not yet support.

### 1. Specification integrity

Evidence that this is the correct, current, complete-enough expression: the two PRODUCT_SPEC criteria `BP-COUNTRY-PROFILE-EVIDENCE-AC-001/002`; BLUEPRINT.md 11.8 and 12.10 (`BP-CAND-0333`, `BP-CAND-0356`, both ACCEPTED future specifications); CLAUDE.md rule 7 ("each release profile names and proves its actual subset"); FIRST_SCHOOL_PORTAL_V1 section 1 (the named school's country only); owner decision LB-18 (online-only). Limits we state honestly: the independent Blueprint review is not yet captured, the first-school country is not yet named, and the graph binds only this requirement to the "offline recovery" package name (Blueprint Reconciliation C1).

**Falsifiers (evidence that would prove this specification wrong):**

- A second country or institution variant becomes reachable offline or online on the strength of the first cohort's evidence (this spec is wrong if the tuple model cannot express "denied by absence").
- The owner names a first school whose profile needs offline recovery on day one (then the online-only assumption and the "dark" rollout are wrong and offline admission must be specified before release).
- The graph reconciliation shows that offline repair semantics were intended for this package (the scope split with BPB-API-SYNC would be wrong).
- A deep link, search index or generated SDK still lists an unadmitted operation after the change (the discovery list is incomplete).

### 2. Implementation conformance

Chain, kept whole for every one of the 2 acceptance entries: requirement (FR list) -> acceptance criterion (Gherkin scenario) -> decision (owner decisions and ADRs in Related and Blueprint Reconciliation) -> implementation boundary (graph tasks `PRODUCT-D2..D5-BPA-OFFLINE-RECOVERY` and the write paths in the anchors file) -> independent evidence (the anchor named in the Test Coverage Map, with a revert/restore mutation proof) -> production signal (Observability & Operations) -> recovery control (Failure Modes & Recovery and Rollout). The two fresh-process exact-repeat zeros required for code convergence are taken against the unchanged, content-addressed anchor set `features/anchors/BPA-OFFLINE-RECOVERY.json`; learning may change this contract only before the zero anchor.

Detection: admission-denied and manifest/profile-generation-mismatch metrics, the "operation exists but tuple is absent" alert (must be zero) and the catalogue-freshness gate. Containment: remove the admission tuple (kill switch, effective at the next boundary) or flip enforcement to report-only; queued work moves to attention, never deleted. Reversal: restore the previous generation; expand/contract migrations are reversible and no register row is ever removed.

### 3. Completion path

| State | What makes it true for this feature |
|---|---|
| IMPLEMENTED | All 6 D2/D3/D4/D5 anchor groups exist in the named files, profile-stamped offline/sync primitives and the helper are merged, and migrations are applied. |
| VERIFIED | Every anchor passes in its canonical check (canonical backend verification `run` then `check`, ci-local gates incl. tsc, generated-client diff) with a revert/restore mutation proof per anchor. |
| CODE-CONVERGED | All graph nodes for this feature are IMPLEMENTED/VERIFIED and the engineering-graph `next` reports no open node for it. The INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H; anchor set `features/anchors/BPA-OFFLINE-RECOVERY.json`; no weakened or deleted anchor. |
| RELEASE-READY | Signed profile receipts (PROFILE-R1/R2, TRUST-R1/R2) list the admitted tuples; the profile names this feature's offline operations as disabled; ADR-007 runtime envelope accepted. |
| PRODUCTION-COMPLETE | Critical journeys for the profile pass on the deployed artifact; SLO signals show 0 cross-profile successes and 0 successful offline-recovery operations without an admission tuple during the 28-day observation window counted from S3 (OWNER_DECISIONS_2026-10-07); the first production school's country is recorded as the only supported cohort. |

**Owned follow-ups (nothing here may be FIXED-NOT-LIVE without a named owner action):**

- Owner: name the first school's country (LB-04-FACTS, due 2026-10-16) so the real evidence cohort replaces the Kenyan fixture.
- Owner: sign PROFILE-R1 (LB-05) and TRUST receipts (LB-10) so the "no offline operation admitted" state is a signed fact.
- Release-authority lane: decide whether admission lives in the ADR-007 registry or a separate control-plane table (before LB-09 sizing).
- Engineering lead: confirm at the next graph reconciliation that this package carries only the country-profile requirement.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
