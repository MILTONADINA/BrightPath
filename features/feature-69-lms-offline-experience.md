# Feature: LMS Offline Experience: bounded caching, honest limits and accessible alternatives

**Feature ID:** 69
**BrightPath feature:** BPB-LMS-OFFLINE-EXPERIENCE
**Branch pattern:** `feature/69-lms-offline-experience`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Learning content and assessments reach low-end phones on poor networks only through bounded, custody-backed, measured and accessible delivery, with every offline promise limited to what is proved, so that no cache, download, SMS, USSD or screen claims more than the release profile and retained evidence support
**Graph tasks:** PRODUCT-D1-BPB-LMS-OFFLINE-EXPERIENCE (spec) · PRODUCT-D2..D5-BPB-LMS-OFFLINE-EXPERIENCE (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-26](feature-26-native-session-custody.md) `PRODUCT-D3-BPA-NATIVE-SESSION-CUSTODY` (before this feature's D3, D4 and D5); [feature-57](feature-57-api-sync.md) `PRODUCT-D3-BPB-API-SYNC` (before this feature's D3, D4 and D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): BPB-API-SYNC (typed operation records, pull and conflict vocabulary); BPA-NATIVE-SESSION-CUSTODY (principal-bound credential and local-store custody); BPB-LMS-CONTENT (publication and audience); BPB-API-FILE-ISSUANCE (reservation limits and capabilities)
**Related:** PRODUCT_SPEC BP-BLUEPRINT-0672, 0675..0683 (each with its -AC-001); BLUEPRINT.md §23 spans BP-SPAN-1155, 1160, 1162, 1164, 1166, 1168, 1170, 1172, 1174, 1175; CLAUDE.md rules 6 and 7; ADR-005, ADR-007; LB-18 (portal online-only), OWNER-UX-001, OWNER-FILE-001, OWNER-PROVIDER-001; sibling BPB-LMS-QUIZ-JOURNEY, BPB-LMS-VIDEO-PROVIDER

---

## User Stories

### US-69.1: Preload only bounded, authorized and recoverable content
**As a** school administrator and learner on a shared low-end phone  
**I want to** LMS content to be cached on a device only when its byte bound, expiry, custody key, data class and revocation and device-loss rules are declared and the exact principal, tenant, school and resource are authorized  
**So that** a successful online read can never leak into another principal, outlive its authority or be unrecoverable after device loss

**Priority:** P1  
**Independent test:** Preload content with no declared byte bound or expiry, and with the wrong principal; both refuse even though the online read succeeds  
**Acceptance scenarios:** see ### US-69.1 under Acceptance Criteria

### US-69.2: Keep offline quizzes behind separate proof
**As a** assessment owner  
**I want to** quizzes to be unavailable offline until the attempt package, anti-replay, answer-key leakage, crash, clock-tamper and reconciliation proofs exist  
**So that** learners get a clear connected recovery path and no timing or key leak is ever shipped on trust

**Priority:** P1  
**Independent test:** Request an offline quiz download in a profile with no leakage or timing proof; it is unavailable with a connected recovery path  
**Acceptance scenarios:** see ### US-69.2 under Acceptance Criteria

### US-69.3: Measure and verify on the real cohort
**As a** product owner  
**I want to** byte, latency, memory, battery and accessibility behavior to be measured on the named obtainable low-end device and adverse network, and every enabled journey to meet its accessibility acceptance  
**So that** no high-end Wi-Fi run, screen render or green test is mistaken for evidence

**Priority:** P1  
**Independent test:** Submit only high-end-Wi-Fi benchmarks; the evidence gate refuses; run a quiz and a forum with screen reader, keyboard/switch and large text  
**Acceptance scenarios:** see ### US-69.3 under Acceptance Criteria

### US-69.4: Choose media, transfer and print honestly
**As a** learner on a metered connection  
**I want to** media representations to be chosen by measured compatibility with accessible alternatives, transfers to respect evidenced limits with a data-cost warning, and private printable content to be available only where authorized  
**So that** video is never mandatory, no unsupported codec is assumed and no resumable promise is made that is not proved

**Priority:** P2  
**Independent test:** Require HEVC on an unsupported device and exceed the single-request limit with resumability unapproved; the system picks a compatible representation or refuses before the costly transfer  
**Acceptance scenarios:** see ### US-69.4 under Acceptance Criteria

### US-69.5: Keep SMS and USSD separately authorized
**As a** school administrator  
**I want to** SMS assignment notices and USSD grade access to be separately authorized, identity-bound and minimal  
**So that** enabling a notice never exposes grades and no sensitive content travels in a message

**Priority:** P3  
**Independent test:** Enable SMS assignment notices then request USSD grades; the grade request is denied by the separate boundary  
**Acceptance scenarios:** see ### US-69.5 under Acceptance Criteria

### US-69.6: Bind capability claims to retained evidence
**As a** release reviewer  
**I want to** LMS screens and workflows to be reported verified, enabled or production-ready only from approved scope and retained evidence, with the recovery boundaries exercised per enabled operation  
**So that** synthetic rendering never counts as readiness and every adverse case has a defined result, signal, containment and recovery

**Priority:** P1  
**Independent test:** Render every LMS screen with synthetic data and check that no workflow is marked verified; run the boundary case matrix per enabled operation  
**Acceptance scenarios:** see ### US-69.6 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-BLUEPRINT-0672-001; control prerequisite; BP-BLUEPRINT-0672-AC-001): Offline support MUST be profile- and journey-specific. Preload authorization, principal/tenant/school partitioning, data classification, byte and item bounds, expiry, revocation, encryption and key custody, integrity and device-loss recovery MUST be specified before content is cached. A successful online read with the wrong principal, tenant, school or resource, data class, integrity proof, revocation rule or recovery contract MUST NOT be preloaded; only the exact bounded permitted projection is stored. In release 1 the portal is online-only (LB-18) and nothing is cached.
- **FR-002** (BP-BLUEPRINT-0675-001; control prerequisite; BP-BLUEPRINT-0675-AC-001): Offline quizzes MUST be a distinct high-risk capability that requires a content-leakage and assessment-integrity threat model, authoritative timing that does not pause on disconnection, bounded attempt packages, anti-replay, crash and clock-tamper cases and reconciliation evidence. Without that proof the quiz MUST remain online-only with a clear connected recovery path; an interruption MUST preserve permissible learner work and MUST NOT pause authoritative timing.
- **FR-003** (BP-BLUEPRINT-0676-001; control prerequisite; BP-BLUEPRINT-0676-AC-001): Byte, latency, memory, battery and accessibility behavior MUST be measured on the exact artifact, on the profile's named obtainable low-end device and adverse-network cohort, including accessibility mode. A missing or breached approved threshold MUST fail the affected journey and expose its declared degradation and recovery path; high-end phone or fast Wi-Fi evidence MUST NOT substitute.
- **FR-004** (BP-BLUEPRINT-0677-001; control prerequisite; BP-BLUEPRINT-0677-AC-001): Media representation MUST be chosen only when measured compatibility, decode cost and byte behavior satisfy the target profile; HEVC support MUST NOT be assumed and streaming MUST NOT be mandatory. Download additionally needs licensing, privacy, expiry and storage authority; otherwise the approved accessible text or transcript alternative is retained.
- **FR-005** (BP-BLUEPRINT-0678-001; control prerequisite; BP-BLUEPRINT-0678-AC-001): Evidence-backed per-category byte limits MUST be enforced identically at NestJS reservation and object-storage policy, with a data-cost warning before a costly transfer. Content beyond the proved single-request envelope MUST stay unavailable unless the exact resumable contract is approved and evidenced; resumability MUST NOT be promised otherwise.
- **FR-006** (BP-BLUEPRINT-0679-001; control prerequisite; BP-BLUEPRINT-0679-AC-001): Each enabled web or native LMS journey MUST be verified against applicable WCAG 2.2 AA criteria including screen reader, keyboard/switch operation, touch targets, reflow, captions or transcripts and accessible assessment alternatives. Unreachable timing, validation or recovery controls MUST fail that journey's accessibility acceptance.
- **FR-007** (BP-BLUEPRINT-0680-001; control prerequisite; BP-BLUEPRINT-0680-AC-001): SMS notices and USSD grade access MUST be separately authorized and privacy bounded: a consented SMS may announce that an assignment exists without sensitive content; USSD grade access is a distinct identity, disclosure, provider and session-security candidate and MUST NOT be enabled by labelling it optional. In release 1 no SMS or USSD provider is enabled (OWNER-PROVIDER-001).
- **FR-008** (BP-BLUEPRINT-0681-001; atomic requirement; BP-BLUEPRINT-0681-AC-001): Private printable content MUST be provided only under an approved offline or printing policy, accessible and privacy-preserving, and essential learning content MUST NOT require watching video: approved text alternatives are provided and printing is separately authorized.
- **FR-009** (BP-BLUEPRINT-0682-001; control prerequisite; BP-BLUEPRINT-0682-AC-001): LMS capability claims MUST be bound to approved scope and actual retained evidence. Rendering every LMS screen with synthetic data MUST NOT make any workflow verified, enabled or production-ready; release scope and conformance come only from the reconciled specification and retained tests.
- **FR-010** (BP-BLUEPRINT-0683-001; control prerequisite; BP-BLUEPRINT-0683-AC-001): LMS anchor, payload, submission, key, scoring, moderation, provider and offline recovery boundaries MUST be exercised independently per enabled operation: wrong tenant/school/audience and conflicting anchors; absent, competing or wrong-type payloads; unaccepted or infected objects; due and availability boundary instants; extension and lateness races; duplicate, partial and lost-response submissions; attempt allocation; crash, clock and network recovery; answer-key leakage; scoring and publication correction; report, moderation, safeguarding and appeal; provider outage, recording withdrawal; cached-data revocation and device loss. Every case defines the authoritative result or denial, a non-sensitive signal, containment and the user or operator recovery; a successful upload, page render or provider receipt is never release evidence.
- **FR-011** (BP-BLUEPRINT-0672-001 .. BP-BLUEPRINT-0683-001; `BP-GLOBAL-AC-013`): Every row of this feature carries register cells `BP_GLOBAL_AC_001` to `012` = `PENDING` and `013` = `APPLIES`; each `PENDING` cell blocks activation in every profile until the LB-06 review records `APPLIES` or `N/A:<decision-receipt-ref>`. The dormant implementation MUST still meet AC-001 to AC-012 (in particular AC-003 isolation, AC-004 one `intent_id` per lease/package/reservation, AC-005 visible draft/pending/locked/indeterminate offline states, AC-007 minimisation, AC-008 WCAG 2.2 AA and 48dp native targets where a native surface is later declared, AC-012 mutation proof).
- **FR-012** (BP-BLUEPRINT-0672-001, BP-BLUEPRINT-0678-001): Preload authorization, lease renewal, package download and transfer reservation MUST be rate-limited per verified principal and per registered device through the shared `PostgresThrottlerStorage` (provisional: 10 preload or package requests and 30 lease renewals per principal per hour, on top of the global tiers; calibrated by LB-34), and the sum of authorized bytes per principal and device MUST NOT exceed the profile's per-partition storage bound, so preload cannot be used to exfiltrate or exhaust storage.
- **FR-013** (OWNER-GRANT-001, provisional 2026-12-23; feature 30 FR-072): The capabilities `lms.offline.preload.authorize`, `lms.offline.lease.renew`, `lms.offline.lease.revoke` and `lms.offline.quiz.package` MUST be held only through the one reader of a school capability: a named grant of that capability at that school to a staff member of that school. No role, administrator status or claim confers any of them. An impersonated request, another tenant, a sibling school, an ended, revoked or absent grant MUST be refused. Offline capabilities that the specs give no holder, or that are a person's own right, stay refused here. **AS-OG1**: each refusal differs from an admission through the real route in one fact.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0672-001`, `BP-BLUEPRINT-0675-001`, `BP-BLUEPRINT-0676-001`, `BP-BLUEPRINT-0677-001`, `BP-BLUEPRINT-0678-001`, `BP-BLUEPRINT-0679-001`, `BP-BLUEPRINT-0680-001`, `BP-BLUEPRINT-0682-001`, `BP-BLUEPRINT-0683-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-BLUEPRINT-0681-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- Existing code: the backend has an offline pack module (`backend/src/offline/offline.controller.ts` with `lms/offline/packs`, `offline-packs.service.ts`) and a preload module (`offline-preload.controller.ts` `GET offline/preload`, `offline-preload.service.ts`); the portal has a generic offline layer (`apps/portal/src/lib/offline/queue-manager.ts`, `offline-replay.ts`, `useOffline.ts`, `indexedDB.ts`) that replays Bearer-token requests. LB-18 decides online-only for release 1: that queue is disabled and purged and one retirement worker is the only service-worker script. This feature specifies the later, bounded model and the release-1 negative proof; it does not claim the current code conforms.
- The `offline-packs` model is a pack record with a mapped view; it carries no custody key, expiry, revocation or integrity proof, so it is treated as non-conformant until migrated.
- Native apps (Drift/SQLite, secure adapter) are the intended offline surface for phones, but no `apps/flutter` path is declared by this feature's graph tasks, so native offline stores are out of this feature's scope and owned by the native offline features (`BPA-NATIVE-OFFLINE-JOURNEYS`, `BPA-TYPED-OFFLINE`).
- Offline is profile- and journey-specific: nothing in this feature enables any offline journey; it supplies the contract, gates and evidence cases.
- Thresholds (bytes, latency, memory, battery) are not invented here: OWNER-UX-001 freezes them from measurement on the named device; transfer limits come from the D3-FILE-FORMATS unactivated ceilings and are not endorsements.
- SMS and USSD providers do not exist in release 1 (OWNER-PROVIDER-001 option A: Resend email only); the SMS/USSD rows are contract-only.
- Anchor test names that do not exist yet are contract names defined by the Test Coverage Map.

## Edge Cases

- Principal switch on a shared phone: the previous partition is locked, not merged; the new principal sees none of it.
- Lease expiry while offline: cached content stays locked after the declared expiry; it is not auto-extended by a clock change.
- Clock moved forward past expiry or back before it: server time is authoritative on reconnect; local time never extends a lease or a deadline.
- Revocation signal missed during an outage: the next reconnect revokes before any further access; the exposure is bounded by the declared expiry.
- Storage full during preload: the preload stops, reports the shortfall and leaves existing content intact; no partial package is marked usable.
- Device lost before sync: the unsynced-data loss is stated with the measured RPO; no recovery of lost bytes is claimed; the partition is remotely lockable on next contact.
- Key or schema corruption on the device: the local store is quarantined and repaired from the server for synced data; unsynced data is reported lost.
- A video offered only as HEVC to a device without it: the alternative representation or text is chosen; the user is never given a blank player.
- A transfer interrupted midway when resumability is unapproved: the transfer is restarted from the start under the single-request limit or refused; no progress bar claims resumption.
- A USSD session started without the separate identity binding: denied with a generic message.
- Disabled operation (profile lists none of these rows): the single registered disabled-operation response (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4) before any domain read; no side effect and no existence leak.

## Success Criteria

- **SC-001**: Every Gherkin scenario has at least one automated test at the anchor named in the Test Coverage Map before merge.
- **SC-002**: In `FIRST_SCHOOL_PORTAL_V1` a fresh browser profile registers no business service worker and writes no business data to IndexedDB or localStorage, and an old registration is removed within one visit (Playwright case).
- **SC-003**: Zero preload requests succeed without a declared byte bound, expiry, custody key, data class, integrity proof and revocation rule (negative matrix, one case per missing input).
- **SC-004**: A canary answer key is found in zero learner API responses, source maps, caches and offline packages.
- **SC-005**: Every enabled journey has retained measurements for bytes, latency, memory, battery and accessibility mode on the named low-end device and constrained network before it is marked verified; a high-end Wi-Fi run is rejected by the gate.
- **SC-006**: Signals `local_lease_expired`, `offline_queue_capacity`, `cache_purge_failure` and `measured_journey_budget_breach` carry opaque identifiers only.

---

## Data Ownership & Isolation

| Rule | Requirement |
|------|-------------|
| **Partitioning** | Local data is partitioned by principal, tenant, school and resource; a package carries all four and refuses to open for any other principal. |
| **Authorization at preload** | The server authorizes the exact projection at preload time from current relationships; client claims are ignored. |
| **Revocation** | A revocation of relationship, grant or device locks the partition at next contact; the declared expiry bounds exposure when contact is lost. |
| **Data classes** | Each cacheable projection has a class; protected classes (answer keys, accommodations, moderation, safeguarding, research) are never cacheable. |
| **Private file URLs** | Signed capabilities are never cached or replayed; only opaque ids and bounded bytes the profile allows are stored. |
| **Cross-scope** | A foreign tenant or school package request answers 404. |
| **SMS/USSD** | Separate identity binding and disclosure authority per channel; the notice carries no sensitive content; grade access needs its own approval. |
| **Evidence records** | Measurement evidence is tenant-neutral platform evidence tied to a profile; it never contains learner data. |

---

## Key Entities

- **Offline profile entry**: which journeys and operations may have an offline portion, with its exact boundaries.
- **Preload authorization**: principal, tenant, school, resource, data class, byte and item bound, expiry, integrity proof, revocation rule, custody key reference, device-loss recovery rule.
- **Local lease**: time-bounded permission to hold a projection; revocable; server-time authoritative.
- **Offline package**: bounded projection plus manifest (version, hashes, expiry); never contains protected partitions.
- **Operation record (later profile)**: allowlisted typed intent with explicit pending, conflicted and indeterminate states.
- **Measurement evidence**: versioned record of bytes, latency, memory, battery and accessibility mode on a named device and network.
- **Media representation**: codec/container variant with measured compatibility, decode cost, licence and byte evidence, plus a text or transcript alternative.
- **Transfer limit**: per-category byte limit enforced at reservation and storage.
- **Channel authorization**: SMS notice or USSD session grant with identity, disclosure and provider boundary.
- **Capability claim**: a statement of verified/enabled/ready bound to scope and retained evidence.

---

## API Requirements

NestJS, capability-guarded, class-validator DTOs, Swagger decorators, lists capped at 100, `Idempotency-Key` on mutations; disabled operations deny at the server. Existing routes today are only `GET /offline/preload`, `GET|POST /lms/offline/packs`, `POST /lms/offline/packs/:id/download`, `POST /lms/pwa/install`, `POST /files/upload-url` and `POST /files/confirm`; every other path below is **proposed (new)** until LB-09 assigns its `catalogue_operation_id`.

| Method | Path | Purpose | Notes |
|--------|------|---------|-------|
| `POST` | `/offline/preload/authorize` | Authorize a bounded projection for preload | 422 `PRELOAD_BOUND_MISSING` etc. per missing input; returns manifest, expiry and custody reference; no content bytes. |
| `GET` | `/offline/preload` | Fetch an authorized preload manifest | Existing route migrates onto the authorization; paginated; at most 100 items. |
| `POST` | `/offline/leases/:id/revoke` | Revoke a lease/partition | Needs the exact revoke capability, or the revocation worker principal; locks at next contact. |
| `POST` | `/offline/leases/:id/renew` | Renew within policy | Denied after revocation or expiry. |
| `GET` | `/lms/quizzes/:id/offline-package` | Offline quiz package | Returns 409 `OFFLINE_QUIZ_UNAVAILABLE` with a connected recovery hint unless all proofs are recorded in the profile. |
| `POST` | `/lms/offline/packs`, `GET /lms/offline/packs`, `POST /lms/offline/packs/:id/download` | Existing pack routes | Migrate onto the authorization model; `POST /lms/pwa/install` is disabled in release 1. |
| `POST` | `/files/reservations` (route contract owned by feature 54; proposed; evolves today's `POST /files/upload-url`, with `POST /files/confirm` kept for confirmation) | Reserve a transfer | Refuses above the per-category limit before any costly transfer; returns the data-cost warning text key. |
| `GET` | `/lms/materials/:id/representations` | List measured representations | Includes the text or transcript alternative; no server fetch of external URLs. |
| `POST` | `/lms/materials/:id/print` | Request a printable output | Needs the separate printing authorization and an approved policy. |
| `GET` | `/release/lms-claims` | Capability claims with their evidence | Read-only; marks nothing verified without retained evidence. |

SMS and USSD routes exist only behind a profile that names their provider; in release 1 they are absent. Error bodies never echo content; rate limits per principal and per device.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI v7) pages `AssignmentsDashboard`, `AssignmentSubmissions`, `DiscussionForums`, `ForumDetail` are the declared surface paths; no native screen is declared.

- **Offline state (release 1):** a persistent banner "You are offline. Nothing is saved on this device; unsaved changes will be lost." Forms keep text in memory only; no queue, no "saved offline" claims.
- **Preload/downloads (later profile):** a list showing each item's size, expiry and status (ready, expired, locked, failed) with a data-cost warning before start; storage-full and repair states with a single next action.
- **Quiz offline unavailable:** a clear "needs a connection" state with the connected recovery path; no timer starts offline.
- **Media:** representation chosen automatically; a "Read the transcript" control always present; never a blank player.
- **Print:** the print action appears only with authorization; the output is accessible and excludes private data unless authorized.
- **Loading/empty/error/denied:** skeletons, neutral empty text, typed error alerts, denial without existence leaks.
- **Accessibility:** WCAG 2.2 AA; large-text reflow; focus management on banner changes; timers are announced politely and can be requested in accommodation settings.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Migrations in `supabase/migrations/`, reversible, RLS enabled, `tenant_id` and `organization_id` on every tenant-scoped table; platform evidence tables are control-plane catalogue classes with server-derived scope and independent review.

| Table | Key columns and rules |
|-------|----------------------|
| `lms_offline_authorizations` | `tenant_id`, `organization_id` (ADR-006 leaf), `principal_id`, `resource_kind`, `resource_id`, `resource_version`, data class, byte bound, item bound, `expires_at` (server instant), integrity hash, revocation rule ref, custody key ref, recovery rule ref, `intent_id`; `unique(tenant_id, organization_id, principal_id, resource_kind, resource_id, resource_version)` and `unique(tenant_id, intent_id)`; CHECK byte bound > 0 and item bound > 0. |
| `lms_offline_leases` | lease id, authorization id, device id, issued/expires (server instants), revoked_at, revoke reason; revoked rows are immutable. |
| `offline_packs` (extend) | add authorization id; remove any column that holds a signed URL. |
| `lms_offline_quiz_proofs` | profile-level receipts for leakage, timing, anti-replay, crash, clock-tamper and reconciliation proofs; no rows means offline quizzes unavailable. |
| `lms_measurement_evidence` (control-plane, no `tenant_id`, closed catalogue class `CONTROL_PLANE` (closed catalogue class proposed by feature 14, BPA-DOMAIN-PERSISTENCE, pending approval) (proposed class name: no closed catalogue class vocabulary exists yet in CLAUDE.md rule 5, PLATFORM_INVARIANTS_SPEC or RBAC.md, so the name is fixed when the class catalogue is approved), append-only) | journey, artifact hash, device spec, network profile, bytes, latency, memory, battery, accessibility mode, thresholds version, pass/fail. |
| `lms_media_representations` | codec/container, measured compatibility, decode cost, byte size, licence/privacy/expiry flags, alternative text or transcript reference. |
| `lms_transfer_limits` | per-category limit and resumability approval flag; same value enforced by the storage policy. |
| `lms_channel_authorizations` | SMS/USSD grants with identity binding, disclosure class and provider reference. |

The proof, limit and channel tables (`lms_offline_quiz_proofs`, `lms_transfer_limits`, `lms_channel_authorizations`) are projections of what the admitted signed release profile lists (ADR-007 is the only authority): a row can never enable an offline quiz, a resumable transfer or an SMS/USSD channel that the signed profile does not list, and no row means disabled.

Generic timestamps are server instants and never authority for expiry or revocation.

---

## Security, Privacy & Offline

- **Threats:** cached content outliving authority; cross-principal leak on a shared phone; answer-key exposure in packages and source maps; replayed or tampered offline attempts; client clock manipulation; signed-URL caching and replay; oversized or costly transfers; unsupported-codec dead ends; USSD or SMS disclosure of grades; "verified" labels from synthetic rendering.
- **PII classes:** cached learner content, local drafts, device identifiers, grades (never over SMS), accommodation settings (never cached). Logs and signals carry opaque ids only.
- **Audit events:** preload authorized/refused, lease issued/revoked/expired, package built, quiz-offline refusal, transfer refusal, channel grant used/denied, claim evaluation.
- **Signals and recovery:** `local_lease_expired`, `offline_queue_capacity`, `cache_purge_failure`, `measured_journey_budget_breach`; recovery: lock revoked partitions, preserve permitted unsynced work, offer explicit sync or storage repair and accessible text or print alternatives with honest physical-loss exposure.
- **Offline portion in release 1:** none. The portal is online-only (LB-18): the generic Bearer-replaying queue is disabled and purged, `VITE_ENABLE_PWA` and `VITE_ENABLE_OFFLINE_MODE` are false, and one self-unregistering retirement worker is the only script. A later profile may allow only allowlisted operation records (never arbitrary HTTP mutations), with pending/conflicted/indeterminate states and custody-aware quarantine or purge.
- **Honest exposure:** a provider-signed URL is a bearer token until expiry; after revocation, issuance and renewal fail, already-issued URLs work until expiry and delivered bytes are never recalled; a lost device keeps its bytes until the partition is locked on next contact.

---

## Non-Functional Requirements

- **Performance:** no numeric latency, bundle, memory or battery budget is approved yet (OWNER-UX-001 question 1: thresholds are frozen from measurement, not set in advance). This feature supplies the measurement cases and records the numbers it obtains on the named low-end Android phone (new, at most 3 GB RAM, current Chrome) and on a constrained mobile profile no better than Lighthouse "Slow 4G" (about 1.6 Mbps, 150 ms round trip); any threshold it proposes is a versioned profile value, not a constant in code.
- **Scale and bounds:** every list endpoint paginates with a hard maximum of 100 per page; no unbounded result set; page tokens are opaque and tenant-scoped. Per-school record volumes are measured in the first school, not assumed here.
- **Availability and RPO/RTO:** no new availability promise. Effectful mutations use durable idempotent intents so a retry after a lost response reconciles to the original outcome; the recovery point for committed records follows the platform backup contract and states no tighter figure than the platform evidences. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent.
- **Localisation:** English only in release 1 (OWNER-UX-001); text is externalised so later locales need no code change; dates are school-local with the stored timezone/calendar version; no currency is involved.
- **Accessibility:** WCAG 2.2 AA on every enabled screen; keyboard and screen-reader operable; touch targets at least 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception); text alternatives and captions where media exist.
- **Data retention:** no retention period is invented here. Retention, legal hold and deletion plans come from the counsel-approved matrix (LB-08); this feature only requires that purge executes an approved plan, honors holds and reports completed and excepted copy outcomes.
- **Feature-specific:** the measurement cases cover each enabled journey's initial load bytes, interaction latency, peak memory, battery drain over a defined task and accessibility mode on the named low-end phone and the Slow-4G-or-worse profile; transfers show a data-cost warning before starting; storage use is bounded per partition and reported to the user; repeat-load cost relies on content-hashed long-cache static assets, not a business-caching worker.

---

## Observability & Operations

- **Logging:** structured, redacted logs; identifiers are opaque UUIDs; no learner content, answers, names, tokens, capability URLs or provider secrets are logged. Authorization denials are logged without protected identifiers or payloads (CLAUDE.md rule 8).
- **Audit:** every protected mutation writes its audit fact in the same transaction (`BP-AUDIT-ATOMICITY-001`); audit rows are append-only with UPDATE/DELETE revoked.
- **Signals:** the production signals named below are emitted by the server with tenant-safe, low-cardinality dimensions only; each has a named owner and threshold in the runbook before activation (thresholds are profile values, not invented here).
- **Runbook entries:** one entry per signal giving detection, containment, the authorized correction path and the user-visible state; support staff read opaque ids and states only and never see protected evidence without the separate capability.
- **Kill switch:** release admission (ADR-007) disables the operation at the server; the runbook states how to restrict the tenant without deleting records.
- **Metrics:** `local_lease_expired`, `offline_queue_capacity` (later profile), `cache_purge_failure`, `measured_journey_budget_breach`, preload refusal counts by missing input, transfer-refusal counts by category.
- **Alerts:** any `cache_purge_failure` pages the on-call within 15 minutes in school hours because it breaches the revocation contract; any `measured_journey_budget_breach` opens a ticket for the journey owner within one working day and marks the journey unverified; `local_lease_expired` above 3 times its trailing 7-day daily median warns (expiry policy or clock problem); preload refusals by missing input above 50 per tenant per day warn (misconfigured client or probing).
- **Evidence retention:** measurement evidence records are retained with the artifact hash so a breach can be traced to a release.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behavior | Reconciliation and recovery |
|---|---|---|---|
| Network loss (release 1) | client connectivity check | offline banner; nothing saved; unsaved input lost and the UI says so | user retries online; mutations use intent ids and reconcile to one outcome |
| Lease expiry or revocation | server lease check at contact | partition locked with a clear message | reconnect to renew or request access; permitted unsynced work preserved (later profile) |
| Storage full | local quota check | preload stops with shortfall message | free space or choose smaller scope; existing content intact |
| Provider/object-store outage during transfer | reservation or confirm error | typed refusal before costly transfer | retry later; no resumable claim unless approved |
| Duplicate request | idempotency key | same outcome | no duplicate package or lease |
| Concurrent edit of an offline pack | base-version mismatch | 409 | reload and re-apply |
| Lost device | user report or no contact | not visible to the user | lock partition on next contact; state the RPO for unsynced data |
| Key or schema corruption | integrity failure on open | local store quarantined with repair action | re-sync from server; unsynced data reported lost |
| Revoked access mid-flow | relationship check on each server call | typed denial | restore the relationship; cached content stays locked until renewal |
| Unsupported codec | device probe | alternative representation or text shown | none needed; evidence recorded |

---

## Rollout, Migration & Feature Flags

- **Release-profile gating:** nothing here is reachable until an approved release profile lists the operation and the ADR-007 catalogue assigns its `catalogue_operation_id` (none exists today). In `FIRST_SCHOOL_PORTAL_V1` the rows are not listed, so the routes are absent or deny at the server and the portal shows no navigation to them.
- **Migrations:** expand/contract only. Step 1 adds new tables and nullable columns (expand); step 2 dual-reads old and new on a non-enabled path; step 3 backfills with a resumable, idempotent job that reports counts; step 4 switches the enabled path; step 5 drops legacy columns in a later release after a recorded zero-read period (contract). Every migration has a tested down-path or a documented forward-only reason, and RLS is enabled on every new table.
- **Data import:** no import from an external LMS is in scope; the first school's existing records enter by the typed/pasted route the owner chose (OWNER-FILE-001), not by file upload.
- **Rollback:** removing the operation from the release profile restores the previous behavior; data written under the new tables is retained (never dropped on rollback); mixed-version rollout is proved in the D5 acceptance (old and new readers over the same rows).
- **Feature-specific order:** (1) ship the release-1 negative proof (no worker, no local business data, queue purge, retirement worker) before anything else; (2) add the authorization, lease, proof, measurement, representation, limit and channel tables; (3) migrate `offline_packs` onto authorizations and remove any stored signed URL; (4) keep every offline route denied by profile until a profile names an offline journey with its evidence; (5) enable per journey, never globally. Rollback: remove the journey from the profile; leases then expire or are revoked and the client purge runs on load.

---

## Dependencies, Risks & Open Questions

- **Upstream:** BPB-API-SYNC, BPA-NATIVE-SESSION-CUSTODY, BPB-LMS-CONTENT, BPB-API-FILE-ISSUANCE, BPA-SESSION-CUSTODY (ADR-005 session boundary).
- **Downstream:** native offline features; BPB-LMS-QUIZ-JOURNEY (offline quiz decision); BPB-LMS-ANALYTICS-RECOGNITION.
- **Owner decisions:** LB-18 (online-only, decided), OWNER-UX-001 (device, networks, no business worker; thresholds from measurement), OWNER-FILE-001 and D3-FILE-FORMATS, OWNER-PROVIDER-001, LB-08 (device-loss and retention statements).
- **Risks:** (1) the legacy portal queue still exists in code; mitigated by the purge routine, the retirement worker and the SC-002 case. (2) Teams may add convenient caching; mitigated by semgrep rules and the shared guard. (3) The named low-end device is not yet purchased (owner action by 2026-11-06), so measurements cannot start before then.
- **Open questions:** (OPEN, decision id `OWNER-UX-001-Q1`, owner) the named device and school network sample; (OPEN, decision ids `DECISION::BP-BLUEPRINT-0678-001` and `API-FILE-002`, engineering) whether `API-FILE-002` closes for any later profile; (OPEN, decision ids `LB-08` and `DECISION::BP-BLUEPRINT-0672-001`, counsel) wording of the device-loss exposure statement. (OPEN, engineering lead with LB-34) the FR-012 preload, renewal and reservation rate limits; recommended defaults 10 preload/package requests and 30 renewals per principal per hour, due before D3. (OPEN, graph lane) the closed catalogue class `CONTROL_PLANE` (closed catalogue class proposed by feature 14, BPA-DOMAIN-PERSISTENCE, pending approval) for `lms_measurement_evidence` and its independent reviewer, due before the first migration.

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **STRUCT-CLOSED-CLASS** (DECIDED). Approve feature 14's closed catalogue class vocabulary for tables without tenant_id, and classify the control-plane tables proposed by features 35, 40 (ux_evidence_records), 61 (census evidence), 69 (lms_measurement_evidence) and 79 (three header/CSP tables). **Decided value:** Approve exactly three closed classes: PLATFORM_CATALOGUE (global reference data, read-only to tenants), PROVISIONING (tenant creation/activation control records, operator-only) and CONTROL_PLANE (release, evidence and security-operation records, release-tooling or operator write role only, no tenant route). Every such table must declare its class in the migration header and in docs/database-schema.md, name an owner, carry server-derived scope, enable RLS with deny-by-default for tenant roles, and pass an independent authorization review before its first migration; omission of tenant_id without a declared class fails review. Classifications: ux_evidence_records CONTROL_PLANE (release-tooling write only); lms_measurement_evidence CONTROL_PLANE; feature 79 tables CONTROL_PLANE; feature 35 uses signed files for the first profile (no table); feature 61 census evidence stays in the repository as content-addressed files until a later profile needs a table.
- **DC-4** (DECIDED). Consistency-pass change 4: CONTROL_PLANE_GLOBAL folded into feature 14's class vocabulary. **Decided value:** Confirmed. CONTROL_PLANE_GLOBAL is retired as a name; every former use is CONTROL_PLANE under STRUCT-CLOSED-CLASS.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-08-MATRIX-QUESTIONS** (DECIDED-PENDING-EVIDENCE). Jurisdiction-specific legal questions raised across specs: lawful basis and minors' data (04, 06, 07, 21, 50), consent/assent for health data and statutory emergency notification (07), confidentiality exceptions and mandatory reporting (10, 60), cross-border processing (11), employment notice/consultation/appeal and lawful applicant fields (16, 17, 29, 32), communication and marketing-mail consent (09, 47, 62), guardian custody and recipient verification (38), mentee age and guardian rules, guest minors, media consent for minors (45, 46, 48), recording lawful basis (72), device-loss exposure wording (69), irreversible-disclosure wording (74), webhook payload data classes (76), IP/user-agent pseudonymisation (78), valuation/tax treatment (18, 19, 44), conduct jurisdiction rules (60). **Decided value:** Default binding until counsel's matrix answers each: the dependent operation stays disabled and absent; no field beyond the minimum list of LB-06-F01 is collected; BrightPath never reports to an authority automatically (07); no minor is discoverable, mentored, photographed into published media or admitted as an event guest; no consent is inferred from legacy flags (is_contactable, can_pickup); no marketing mail; no recording; no payload beyond the minimised event schema leaves BrightPath; IP and user-agent are pseudonymised at write; BrightPath computes no tax. Each answer enters as a versioned matrix row that the policy-version gate reads. Evidence that changes it: the corresponding matrix row.
- **LB-34** (DECIDED-PENDING-EVIDENCE). Rate-limit calibration: every provisional per-operation throttle a spec introduces (04, 08, 24, 28, 29 FR-032, 44, 54, 59, 64, 68, 69 FR-012, 75, 84, 89) plus the live tiers. **Decided value:** Adopt each spec's stated value as the provisional planning value, implemented as a per-route @Throttle override read from configuration, on the shared PostgresThrottlerStorage across Vercel instances, fail-closed on counter-store failure, answering 429 with Retry-After and a neutral body. Live tiers stay short 5/1 s, medium 30/10 s, long 120/60 s. Calibration rule: after the LB-34 staging load run a value may be lowered freely and raised only by a recorded decision citing the measurement; final values are frozen in the release receipt. Named values: alumni writes 20/min per principal and 300/h per tenant (44); payroll 10/10/5 per principal per hour (29); LMS offline preload 10/h and renewals 30/h per principal (69); provider prompts 3 per payer per 10 min, 30 per tenant per min, payouts/mandates 10 per approver per hour (75); barcode lookups 60/min per principal (59). Evidence that changes it: the LB-34 staging load run (150 staff on one address, credential-stuffing test).
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **OWNER-EXPORT-FILE-SUCCESSORS** (DECIDED). Successors to OWNER-EXPORT-001 and OWNER-FILE-001 (README), including 15 formats/scanner, 17 contract-proof classes, 23 digital resources, 33 Q7 incident attachments, 52 Q1/54 Q3 shared table, 54 Q1 immutability, 60 Q4 evidence types, 69 API-FILE-002, 73 scanner vendor, 74 Q1, 81 O-81-1. **Decided value:** No successor in release 1: no uploads, downloads, attachments, exports, report cards or tenant-facing /backup/* routes, all absent from the build. Evidence and provenance fields are typed references, not attachments (17 contract proof = typed reference class plus issuer and date; 33 incident evidence and 60 evidence = text plus typed references with custody events). A later profile may add files or exports only after (a) a named scanner/malware policy version or a written sig-v1-only risk acceptance, (b) D3-FILE ingestion finished, (c) the G-23 eTag check, (d) counsel-approved recipients and retention, and (e) its own LB-06 cells. Design for that later profile: one shared artifact store (bytes, digest, expiry, retrieval capability) with separate export and issued-document state machines referencing it (52/54); immutability by promotion to an address the issuing capability cannot write, otherwise the object stays quarantined (54 Q1); API-FILE-002 stays open for every profile until then (69). Report cards (Option B) are considered only under the OWNER-EXPORT-001 trigger.
- **OWNER-UX-001-DEVICE** (OWNER-ONLY). Which named low-end Android phone (11, 40 Q1, 41 b, 69). **Decided value:** Owner purchase: a new Android phone sold in the school's country, at most 3 GB RAM, bought by 2026-11-06 (provisional by 2026-10-30), with full specification recorded with the LB-24 results; if the principal names staff phones, the lowest-spec of the top three. Stays open, owner-only.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

- **Test pyramid.** Unit (Jest) at the D2 policy-input boundary (`backend/src/common/graph-lms-offline-experience-policy-helper.spec.ts`) and the D3 server primitives (the existing LMS/domain specs named in the Test Coverage Map); integration against real PostgreSQL through the canonical backend runner (RLS, CHECK constraints, unique keys, append-only revokes are proved at SQL level, not mocked); contract tests for the OpenAPI document and the generated TypeScript and Dart projections; portal component tests (Vitest) for the named pages where the journey has a screen; end-to-end (Playwright) only for enabled journeys, so release 1 has a disabled-state check, not a journey; device (Flutter integration) is not declared by this feature's tasks; load/performance cases are measurement cases on the named low-end phone and constrained profile (thresholds frozen from measurement); security cases cover IDOR, cross-tenant and cross-school access, capability-denied, replay and stale-version.
- **Anchor discipline.** D1 is `SPEC-CASE requirement-trace`; D2 anchors live in the policy-helper spec; D3 anchors extend existing specs under a top-level `BPB-LMS-OFFLINE-EXPERIENCE D3 server primitives` describe; D4 anchors prove the joined journey; D5 anchors live in `backend/src/common/graph-lms-offline-experience-acceptance.spec.ts` and cover adverse cases, mutation and mixed-version recovery. A case is never skipped, todo, duplicated or substituted.
- **Mutation proof.** For each clause, revert the guarded behavior, watch the named anchor fail, restore, watch it pass (INV-VERIFY); record the proof in the round entry.
- **Coverage and static gates.** Backend coverage gate 99/99/99/81 (lines/statements/functions/branches); `tsc` build gate (ts-jest is transpile-only, so type errors are caught only by the gate); lint zero; god-file caps (services 200, controllers 150, portal 300, specs exempt); semgrep invariants ratchet (`.semgrep-baseline` may not grow); `openapi-freshness` (regenerate `backend/openapi.json` with `npm run swagger:export`).
- **Canonical battery.** `docker info` first (a dead daemon gives a false green), then `node scripts/canonical-backend-verification.mjs run`, then `check` immediately before reporting; `bash scripts/ci-local-gates.sh` for the fast mirror; portal `pnpm --filter @brightpath/portal test`.
- **Feature-specific cases.** Lease expiry, revocation, principal switch, device-loss and key-recovery cases against a local-store test double; a storage/transfer-bound test; a no-private-URL-replay test; an answer-key canary scan of every learner payload and package; a low-end-device measurement run (bytes, latency, memory, battery, accessibility mode) recorded as versioned evidence; Playwright cases proving the release-1 online-only state (no service worker, no business data in IndexedDB or localStorage, queue purged).

---

## DevSecOps & Supply Chain

- **STRIDE per operation.**

| Threat | Operation | Mitigation |
|---|---|---|
| Spoofing | preload, pull | principal, tenant and school bound to the package; principal switch locks the partition |
| Tampering | local store, clock | integrity proofs; authoritative server deadlines; replay protection |
| Repudiation | sync, reconcile | operation identity and explicit pending/conflicted/indeterminate states |
| Information disclosure | cache, package, device loss | bounded classified projections; encryption and key custody; no answer keys; no signed-URL caching |
| Denial of service | preload, transfer | per-category byte limits enforced at reservation and storage; data-cost warning before costly transfer |
| Elevation of privilege | cached grants | revocation checked at reconnect; stale proof never unlocks |

- **OWASP API Top 10 (2023) mapping.** API1 object-level authorization: explicit tenant, school and resource predicates plus 404-not-403; API2 broken authentication: ADR-005 BFF session, no browser provider token; API3 object property level: DTO allowlists and response projections that omit protected partitions; API4 resource consumption: pagination at most 100, body-size bounds, rate limits per principal; API5 function-level authorization: one catalogue operation per effect (ADR-007); API6 sensitive business flows: idempotent intents and race tests; API7 SSRF: no server-side fetch of user-supplied URLs; API8 misconfiguration: Helmet headers, no wildcard CORS; API9 inventory: OpenAPI regenerated and diffed; API10 unsafe consumption: provider callbacks authenticated and reconciled.
- **Feature-specific.** API4: transfer limits enforced twice (NestJS reservation and object storage); API8: the retirement worker is the only service worker script in release 1 and caches nothing.
- **SAST/DAST.** Add the feature's invariants to `.claude/semgrep/brightpath-invariants.yml` (not to one-off scripts) and keep the ratchet non-increasing; the authenticated DAST profile covers the enabled routes only, and disabled routes are asserted to deny.
- **Rules to add.** Flag `localStorage`/`IndexedDB` writes of business data in the portal, flag any `caches.put`/`Cache` use of authenticated responses, and flag generic request queues that replay Bearer-token requests.
- **Secrets.** None in code, tests or fixtures; provider and signing material live only in the matching environment secret store with per-environment keys and rotation; test doubles use synthetic values; the Supabase service role never reaches a client.
- **Dependencies.** This feature adds no new runtime dependency by design. Any proposed addition needs licence, maintenance and CVE review, a lockfile change in the same PR and an SBOM entry (once feature 80, BPB-SECURITY-KEYS-SUPPLY-CHAIN, delivers the SBOM generator; none exists in `scripts/` or `.github/workflows/` today, only `scripts/check-production-licenses.mjs`); the signed-release workflow (ADR-007) includes the change.
- **Least privilege.** The backend uses `service_role`, so authorization is code-level; worker principals (retention, reconciliation) receive only their own capability; no operator routine access to school content.

---

## Code Quality & Consistency

- **Layering.** controller (validation, guards, no logic) -> service (orchestration, transactions) -> helper/guard (pure rules, one concern per file). DTOs use class-validator with explicit allowlists and bounds; errors use the registered error envelope and typed codes (see BPB-API-DTO-ERRORS); no ad-hoc error strings.
- **Reuse before new code.** Extend the existing modules named in this spec and in the Test Coverage Map rather than adding parallel ones; reuse the durable-intent and idempotency primitive (BPA-DURABLE-PROCESS), the capability guards (BPA-PRINCIPAL-CAPABILITIES) and the audit writer (`BP-AUDIT-WRITE-001`).
- **Naming.** Files follow `<domain>-<thing>.<role>.ts` (`.service`, `.controller`, `.helper`, `-guard`, `.dto`); specs sit beside their subjects; graph-owned files are `backend/src/common/graph-lms-<name>-policy-helper.ts` and `-acceptance.spec.ts`.
- **File-size caps.** Backend services at most 200 lines, controllers at most 150, portal source at most 300, Flutter lib at most 200; over the cap means extracting a new `-helper.ts`/`-guard.ts` (uncapped), never growing the file (the `god-files-guard` hook enforces it).
- **Generated code.** Never hand-edit `apps/portal/src/integrations/supabase/types.ts`, `client.ts`, `supabase/config.toml` or generated OpenAPI clients; regenerate only through the pinned scripts and review the whole diff.
- **Consistency with siblings.** The sibling LMS features share one transition engine, one anchor-validation helper and one capability-profile guard; this feature uses them instead of re-implementing.
- **Reuse.** Extend `backend/src/offline/*` and `backend/src/files/*`; reuse the BPB-API-SYNC operation vocabulary; the portal's generic offline queue is disabled, not extended.

---

## UX Content, Design System & Accessibility

- **Design system.** MUI v7 only on web: theme tokens for colour, spacing and typography, `sx`/`styled()` for styling, no Tailwind in new code; native uses Material 3 / Cupertino and is not declared by this feature.
- **Information architecture.** LMS screens live under the portal's role-scoped areas; navigation entries render only when the server returns the capability; a disabled operation has no entry and a direct URL shows a neutral "not available" state.
- **Copy and microcopy.** Plain language; every error says what happened and what to do next, never blames the user, never echoes submitted content and never confirms that a hidden object exists. English only in release 1 (OWNER-UX-001); strings are externalised for later locales; no hard-coded date formats (school-local dates and times with the school's timezone).
- **Localisation and RTL readiness.** Logical CSS properties (`marginInlineStart`), no text baked into images, expansion room for longer translations, bidirectional text isolated in user content.
- **Responsive and low bandwidth.** Mobile-first layouts, no layout shift on the named low-end phone, content-hashed long-cache assets (no service worker business caching in release 1), media opt-in with a data-cost note, no auto-playing media.
- **WCAG 2.2 AA checks and how they are tested.** Keyboard-only walkthrough of each enabled screen; screen-reader names and roles via component tests (`getByRole`) and the existing `apps/portal/e2e/accessibility.spec.ts` pattern for enabled routes; contrast against theme tokens; touch targets at least 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception); focus management after dialogs; error summaries with programmatic focus; no timing traps (an authoritative timer always has an accessible announcement and an accommodation route).
- **Copy examples.** "You are offline. Nothing is saved on this device; unsaved changes will be lost." "This quiz needs a connection. Connect to start." "This download is about 12 MB and may use mobile data." (sizes are shown from the actual object). Text and transcript alternatives are always offered; printing is separate and authorized.

---

## Compliance & Data Governance

- **Data classes and minimisation.** Collect only what each operation needs; the classes touched are listed in Security, Privacy & Offline. Learner records are education records of children and receive the strictest handling; analytics and telemetry are minimised, bounded and never carry content.
- **Lawful basis and consent.** The school is the controller and BrightPath the processor for school content; lawful basis, consent and notice wording are counsel decisions under LB-08. This spec claims none; features that need consent (recording, SMS, guardian access) stay disabled until it is recorded.
- **Retention and deletion.** No retention period is invented here. Deletion and purge execute an approved plan (LB-08), honor legal holds, keep immutable evidence the plan requires, and report completed and excepted copy outcomes; backups age out under the platform backup contract.
- **Subject access, correction and export.** Release 1 handles rights requests manually through the school (`BP-RIGHTS-*` rows are list B, handled by runbook); this feature keeps its records addressable by subject through opaque ids so a later rights operation can find them.
- **Cross-border transfer.** None is claimed. The first school's country is the only supported country (`BP-COUNTRY-PROFILE-EVIDENCE-001`); hosting and subprocessors (Vercel, Supabase, Resend) are listed in the LB-08 matrix; any provider listed in this spec as a candidate is not a subprocessor until enabled.
- **Processor obligations.** Subprocessor changes go through the LB-08 register; provider credentials are custodied per environment; the incident runbook names the notification route.
- **Audit trail.** Append-only audit facts with actor, authority, reason and authoritative time for every protected mutation; denials are logged without protected identifiers; audit export stays disabled in release 1 (`BP-AUDIT-EXPORT-001` is list C).
- **Feature data classes.** Cached learner content projections, local drafts, device identifiers. On-device data is purgeable on revocation, expiry, principal switch and recovery; the physical-loss exposure is stated honestly (bytes already on a lost device cannot be recalled).

---

## Documentation & Support

- **API documentation.** Swagger decorators on every endpoint with error codes and examples that contain no real data; `backend/openapi.json` regenerated; the TypeScript and Dart projections regenerated through the pinned scripts.
- **Living references.** Update `docs/architecture/ROUTE_CLASSIFICATION.md` (routes and surface ownership), `docs/architecture/RBAC.md` (capabilities introduced), `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` (any new clause, written before or with its fix) and `scripts/masterpiece/state.json` (round record with `spec_clauses`).
- **Guides.** Teacher/administrator guides for the enabled screens are written only when a profile enables them; release 1 ships none for this feature and states "not available in this release".
- **Runbooks.** One entry per production signal listed in Observability & Operations, including the non-recall boundary for delivered bytes and the manual route when a provider or store is unavailable.
- **Release notes and training.** Dated release-note entries per manifest revision state exactly what is and is not enabled; staff training material is deferred to the enabling profile.
- **Support routes.** Support reads opaque ids and states only; escalation to the owner role for safeguarding or legal matters follows the incident runbook (LB-08).
- **Feature docs.** Offline boundary table per journey, device-loss runbook, storage repair guide and an honest RPO statement for unsynced data.

---

## Blueprint Reconciliation

BLUEPRINT.md section 23.7 (Offline Access for LMS), section 23.8 (African Context for LMS) and the closing capability and acceptance paragraphs of section 23 hold the ten spans behind this feature. They are reconciled as the ten ACCEPTED candidates below (`BLUEPRINT_RECONCILIATION.json`, all NORMATIVE, `owner_decision` null). Canonical Blueprint admission (`INV-VERIFY-056`) is still pending, so nothing here is canonically admitted.

The spans are already consistent with PRODUCT_SPEC: span 1162 says the techniques are "candidate techniques, not performance claims", span 1166 says resumable transfer is promised only when `API-FILE-002` is closed, and span 1174 says the section "is not evidence" of implementation. The conflicts below are therefore between those statements and the surrounding Blueprint candidates, the live code, and the release profile and owner decisions.

| Candidate | Reviewed outcome | Blueprint spans | Disposition | Requirement in this feature |
|---|---|---|---|---|
| BP-CAND-0672 | Authorize bounded LMS cache custody, expiry, revocation and key recovery before preload. | BP-SPAN-1155 (BLUEPRINT.md L6619-6623, 23.7 Offline Access for LMS / Downloadable Content) | ACCEPTED | `BP-BLUEPRINT-0672-001` |
| BP-CAND-0675 | Keep offline quizzes behind separate timing, leakage, replay and recovery proof. | BP-SPAN-1160 (BLUEPRINT.md L6644-6649, 23.7 Offline Access for LMS / Downloadable Content) | ACCEPTED | `BP-BLUEPRINT-0675-001` |
| BP-CAND-0676 | Measure LMS byte, latency, memory, battery and accessibility behavior on the target cohort. | BP-SPAN-1162 (BLUEPRINT.md L6656-6660, 23.8 African Context for LMS / Low-Bandwidth Optimizations) | ACCEPTED | `BP-BLUEPRINT-0676-001` |
| BP-CAND-0677 | Choose media representations by measured compatibility and preserve accessible text alternatives. | BP-SPAN-1164 (BLUEPRINT.md L6663-6669, 23.8 African Context for LMS / Low-Bandwidth Optimizations) | ACCEPTED | `BP-BLUEPRINT-0677-001` |
| BP-CAND-0678 | Enforce evidenced transfer limits and avoid promising unavailable resumability. | BP-SPAN-1166 (BLUEPRINT.md L6680-6685, 23.8 African Context for LMS / Low-Bandwidth Optimizations) | ACCEPTED | `BP-BLUEPRINT-0678-001` |
| BP-CAND-0679 | Verify accessible web/native LMS interaction and assessment alternatives. | BP-SPAN-1168 (BLUEPRINT.md L6688-6691, 23.8 African Context for LMS / Accessibility) | ACCEPTED | `BP-BLUEPRINT-0679-001` |
| BP-CAND-0680 | Keep SMS notices and USSD grade access separately authorized and privacy bounded. | BP-SPAN-1170 (BLUEPRINT.md L6694-6698, 23.8 African Context for LMS / Accessibility) | ACCEPTED | `BP-BLUEPRINT-0680-001` |
| BP-CAND-0681 | Provide approved private printable content and alternatives to mandatory video. | BP-SPAN-1172 (BLUEPRINT.md L6701-6704, 23.8 African Context for LMS / Accessibility) | ACCEPTED | `BP-BLUEPRINT-0681-001` |
| BP-CAND-0682 | Keep LMS capability claims bound to approved scope and actual retained evidence. | BP-SPAN-1174 (BLUEPRINT.md L6707-6710, 23.8 African Context for LMS / Accessibility) | ACCEPTED | `BP-BLUEPRINT-0682-001` |
| BP-CAND-0683 | Verify LMS anchor, payload, submission, key, scoring, moderation, provider and offline recovery boundaries. | BP-SPAN-1175 (BLUEPRINT.md L6711-6721, 23.8 African Context for LMS / Accessibility) | ACCEPTED | `BP-BLUEPRINT-0683-001` |

### Contradictions and resolutions

| # | BLUEPRINT.md statement / PRODUCT_SPEC position | Conflict with | Resolution | Status |
|---|---|---|---|---|
| 1 | Span 1155: offline support is profile- and journey-specific; preload authorization, partitioning, classification, bounds, expiry, revocation, key custody, integrity and device-loss recovery are specified before content is cached. | FIRST_SCHOOL_PORTAL_V1 has no offline portion and disables the `BP-OFFLINE-*` rows; LB-18 decides online-only for release 1. | Release 1: online-only; this feature is the dormant later-profile contract plus the release-1 negative proof (no business worker, no local business data). | RESOLVED (release 1) |
| 2 | Section 23.7 "Flutter native candidate": download authorized course/assignment versions into the encrypted SQLite store, retain typed idempotent submission intent, and permit offline display while a signed authorization lease is valid. | No `apps/flutter` path is declared by this feature's graph tasks, and the native release profile is disabled pending the session-custody ADR (CLAUDE.md rule 3). | The native store and queue belong to the native offline features; this feature owns only the server-side bounds, the lease and revocation contract and the evidence gates. | RESOLVED (scope); OPEN for the native profile: decision ids `DECISION::BP-BLUEPRINT-0672-001` and `LB-18` |
| 3 | Section 23.7 "PWA fallback candidate": a service worker and IndexedDB may cache an explicitly approved PWA projection. | LB-18/J-C23 and OWNER-UX-001 (Option A): no caching or intercepting service worker; one self-unregistering retirement worker is the single permitted script; Option D (asset-only worker) is not chosen. | Release 1 registers no business worker and stores no business data; the Playwright online-only case is the proof. A later profile may propose an asset-only worker, never business data. | RESOLVED (release 1) / OPEN: decision id `OWNER-UX-001-Q1` |
| 4 | Span 1160: offline quizzes need a threat model, authoritative timing, bounded packages, anti-replay, crash and clock-tamper cases; "otherwise quizzes remain online only". | Live `offline-packs` is a pack record with a mapped view and carries no custody key, expiry, revocation or integrity proof, so it cannot carry quiz packages. | Offline quiz packages are unavailable unless the profile holds the proof receipts; the pack model is non-conformant until migrated. | RESOLVED (design); implementation pending D3 |
| 5 | Span 1162: candidate techniques, not performance claims; activation requires retained evidence on the named low-end device and adverse network. | The named device is not yet purchased (OWNER-UX-001-Q1: bought by 2026-11-06) and no numeric budget is approved. | No numeric budget is set here; the gate rejects high-end or Wi-Fi evidence; measurements start when the device exists. | RESOLVED (design) / OPEN: owner action, decision id `OWNER-UX-001-Q1` |
| 6 | Span 1164: codec/container variants chosen by measured compatibility, "rather than assuming H.265/HEVC support"; streaming is not mandatory. | A reader could take the section's earlier "Video Streaming" heading as an adaptive-streaming requirement. | 0677: compatibility is measured; HEVC is never assumed; the text/transcript alternative always remains. | RESOLVED |
| 7 | Span 1166: resumable transfer is promised only when `API-FILE-002` is closed for the profile's exact boundary. | Files are disabled in release 1 (OWNER-FILE-001), so `API-FILE-002` is moot for the first profile. | Release 1: not applicable. For any later profile the single-request limit applies unless the resumable contract is evidenced. | RESOLVED (release 1) / OPEN: decision ids `DECISION::BP-BLUEPRINT-0678-001`, `API-FILE-002`, `D3-FILE-FORMATS` |
| 8 | Span 1170: consented SMS may announce that an assignment exists; USSD grade access is a separate identity, disclosure, provider and session-security candidate. | OWNER-PROVIDER-001 decided Option A: Resend email only, no SMS or other provider in release 1. | Contract-only and dormant; every SMS and USSD path denies at the server. | RESOLVED (release 1) |
| 9 | Span 1172: printable documents "where an approved offline/printing policy permits them" and no mandatory video. | Printing can expose private data; no printing policy exists. | Printing is separately authorized, accessible and privacy-preserving; text alternatives are always available. | RESOLVED (design) / OPEN: printing policy value, decision ids `LB-08` and `DECISION::BP-BLUEPRINT-0681-001` |
| 10 | Span 1174 and span 1175: the section records the capability target and is not evidence of readiness; a successful page render or provider receipt is never release evidence. | A synthetic-data render run could be mistaken for readiness. | Readiness derives only from approved scope plus retained conformance tests (0682, 0683). | RESOLVED |
| 11 | Section 23.8 mentions "Mobile-optimized quizzes", "Progressive loading" and "Lazy load images" with no evidence requirement. | Span 1162 says such techniques are not claims. | Treated as candidates; each becomes a requirement only with measured evidence on the named device. | RESOLVED (principle) |

---

## Acceptance Criteria (Gherkin)

### US-69.1 — Preload only bounded, authorized and recoverable content

#### Scenario: Preload content without a declared byte bound, expiry or custody key (BP-BLUEPRINT-0672-AC-001; BP-BLUEPRINT-0672-001)
*   **Given** a learner is authorized to read a material online and the preload request names no byte bound, expiry or custody key
*   **When** the client requests preload
*   **Then** the server refuses to preload even though the online read succeeds
*   **And** a preload for the wrong principal, tenant, school or resource, an unclassified data class, a missing integrity proof, or a missing revocation or device-loss rule is refused the same way
*   **And** a complete request stores only the exact bounded permitted projection with its declared expiry, exposure and custody

#### Scenario: Release 1 stores nothing on the device (BP-BLUEPRINT-0672-AC-001, continued)
*   **Given** FIRST_SCHOOL_PORTAL_V1 is online-only and the stale service worker and queue were retired
*   **When** a fresh browser profile loads the portal and an old profile with a registered worker visits once
*   **Then** no service worker registers for business caching, no business data is in IndexedDB or localStorage, and the old registration is removed within one visit

---

### US-69.2 — Keep offline quizzes behind separate proof

#### Scenario: Attempt an offline quiz download before leakage and timing proofs exist (BP-BLUEPRINT-0675-AC-001; BP-BLUEPRINT-0675-001)
*   **Given** the release profile lists no offline-quiz proof receipts
*   **When** a learner requests the quiz package for offline use
*   **Then** the quiz is unavailable offline and the screen states how to continue when connected
*   **And** with the proofs present the package is bounded, replay-protected, free of answer keys and reconciles crash, clock-tamper and reconnect cases
*   **And** an interruption preserves permissible learner work and the authoritative deadline keeps running

---

### US-69.3 — Measure and verify on the real cohort

#### Scenario: Benchmark only a high-end phone on fast Wi-Fi (BP-BLUEPRINT-0676-AC-001; BP-BLUEPRINT-0676-001)
*   **Given** the evidence record names a high-end phone on fast Wi-Fi and the profile names a low-end Android phone and a constrained network
*   **When** the evidence gate evaluates the journey
*   **Then** the gate refuses the evidence for the named cohort and the journey stays unverified
*   **And** a missing threshold or a breach fails the affected journey and shows its degradation and recovery path
*   **And** measurements for the exact artifact include accessibility mode, bytes, latency, memory and battery

#### Scenario: Complete a quiz or forum with screen reader, keyboard or switch and large text (BP-BLUEPRINT-0679-AC-001; BP-BLUEPRINT-0679-001)
*   **Given** an enabled quiz journey and an enabled forum journey are available in a test profile
*   **When** I complete each using a screen reader, keyboard-only or switch access, and 200 percent text size
*   **Then** all timing, validation and recovery controls are reachable and operable
*   **And** touch targets, reflow, captions or transcripts and the accessible assessment alternative are present
*   **And** any unreachable control fails that journey's accessibility acceptance

---

### US-69.4 — Choose media, transfer and print honestly

#### Scenario: Require HEVC decoding or mandatory streaming on an unsupported device (BP-BLUEPRINT-0677-AC-001; BP-BLUEPRINT-0677-001)
*   **Given** a video material has an HEVC representation and an H.264 representation and the device probe reports no HEVC decoder
*   **When** the learner opens the material on that device
*   **Then** the compatible measured representation is chosen and no HEVC support is assumed
*   **And** download is offered only when licensing, privacy, expiry and storage authority exist
*   **And** otherwise the approved text or transcript alternative remains available without mandatory streaming

#### Scenario: Exceed the measured single-request transfer limit while resumability is unapproved (BP-BLUEPRINT-0678-AC-001; BP-BLUEPRINT-0678-001)
*   **Given** the category limit is L bytes and resumable transfer is not approved for the profile
*   **When** a client reserves a transfer larger than L
*   **Then** the reservation is refused before any costly transfer and no resumable progress is claimed
*   **And** a transfer within L shows the approved data-cost warning first
*   **And** the same limit is enforced by the object-storage policy so a direct upload above L fails

#### Scenario: Require video to access essential content or print private data without policy (BP-BLUEPRINT-0681-AC-001; BP-BLUEPRINT-0681-001)
*   **Given** a lesson has a video and an approved text alternative, and no printing policy covers its private data
*   **When** a learner opens the lesson and requests a printable version
*   **Then** the essential content is reachable through the text alternative without watching the video
*   **And** the print request is denied without an approved printing policy and succeeds only with separate authorization and a privacy-preserving, accessible document

---

### US-69.5 — Keep SMS and USSD separately authorized

#### Scenario: Enable SMS assignment notices and request USSD grades (BP-BLUEPRINT-0680-AC-001; BP-BLUEPRINT-0680-001)
*   **Given** a test profile enables consented SMS assignment notices but not USSD grade access
*   **When** an SMS notice is sent and a USSD session requests a learner's grades
*   **Then** the SMS payload states only that an assignment exists and carries no score, answer or free-text content
*   **And** the USSD grade request is denied by the separate identity, disclosure and provider boundary
*   **And** in the first-school profile neither channel has a provider and both deny at the server

---

### US-69.6 — Bind capability claims to retained evidence

#### Scenario: Render every LMS screen with synthetic data (BP-BLUEPRINT-0682-AC-001; BP-BLUEPRINT-0682-001)
*   **Given** a screen-render run of all LMS screens with synthetic data passes
*   **When** the release-status generator evaluates workflow readiness
*   **Then** no workflow is marked verified, enabled or production-ready from the render evidence alone
*   **And** readiness requires the approved scope plus retained conformance evidence for that exact operation

#### Scenario: Scope, payload and object denials refuse before publication or disclosure (BP-BLUEPRINT-0683-AC-001; BP-BLUEPRINT-0683-001)
*   **Given** an enabled LMS operation and requests with a wrong tenant, school or audience, conflicting anchors, absent or competing or wrong-type payloads, and an unaccepted or infected object
*   **When** each request is executed
*   **Then** every request is refused before publication, submission or disclosure
*   **And** a scope, payload or object denial signal is emitted without sensitive data
*   **And** an allowed draft or the quarantined evidence is retained and the authorized correction path is shown

#### Scenario: Boundary races and lost responses reconcile the same attempt (BP-BLUEPRINT-0683-AC-001, continued)
*   **Given** an assignment or quiz with a due boundary, an extension and a lateness rule
*   **When** work crosses the due or availability boundary, an extension races a lateness decision, a submission is duplicated or partially sent and its response is lost
*   **Then** attempts are allocated only once under current policy and original receipts are preserved
*   **And** pending, conflicted or indeterminate states are explicit and the same attempt reconciles
*   **And** network delay is never treated as misconduct

#### Scenario: Timed attempt crash, clock tamper and key leak are contained (BP-BLUEPRINT-0683-AC-001, continued)
*   **Given** a timed attempt and a canary answer key seeded into a build
*   **When** the app crashes, the device clock is tampered with, the network disconnects, and the canary is searched for in learner payloads and packages
*   **Then** authorized durable answers are preserved without extending the authoritative deadline
*   **And** any protected-key serialization is refused and the affected package is contained
*   **And** a save, timing or leakage signal routes approved technical or accommodation recovery

#### Scenario: Scoring, moderation and provider boundaries hold (BP-BLUEPRINT-0683-AC-001, continued)
*   **Given** a published result, a reported contribution, an interrupted provider operation, a withdrawn recording consent, a revoked cache grant and a lost device
*   **When** a scoring correction races publication, moderation and appeal transitions run, the provider operation is interrupted, consent is withdrawn and cached authority is revoked
*   **Then** the immutable result and minimum protected evidence are retained and unauthorized or conflicted actions are refused
*   **And** no second provider effect, no published quarantined recording and no exposed revoked partition result
*   **And** truthful pending and loss states are shown and the original identity or the approved lock and purge recovery is used without claiming recall of disclosed bytes

---

#### J188 — Review retained measurements (BP-LMS-MEASUREMENT-REVIEW-001, pending)

* BP-LMS-MEASUREMENT-REVIEW-AC-001: In a non-release build, a holder of the stored `lms.measurement.evidence.record` school grant selects an assigned run from the menu and records a reason without typing identifiers. Retry an uncertain response with the identical intent.
* GET and POST `/lms/measurement-evidence` require the live grant at the acting school and a release-tooling assignment for this tenant, school and reviewer. Refuse support, revoked grants, other scopes, self-review and browser-supplied measurements or verdicts. Recheck the grant when appending; corrections supersede, never replace.
* A grant requiring a second factor needs live session proof on both routes, including retries. A successful challenge retries once with the original intent. Refuse a lost grant or proof before appending.
* PROVISIONAL: refuse without a trusted immutable run bundle. A receipt is not activation. No release until named-device, adverse-network, bytes, latency, memory, battery, accessibility and threshold evidence exists for the exact artifact and journey.
* Proof: `lms-measurement.http.spec.ts`, `lms-measurement-evidence-lifecycle.spec.ts`, `MeasurementReview.test.tsx`.

## Test Coverage Map

One row per `ac_map` entry of every graph task; the same rows are in `features/anchors/BPB-LMS-OFFLINE-EXPERIENCE.json`. A case named here that does not exist yet is the contract name the implementer creates (describe + test title); it is not a claim that the case exists today.

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| Preload content without a declared byte bound, expiry or custody key | PRODUCT-D1-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0672-001 | BP-BLUEPRINT-0672-AC-001 | `SPEC-CASE requirement-trace` |
| Attempt an offline quiz download before leakage and timing proofs exist | PRODUCT-D1-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0675-001 | BP-BLUEPRINT-0675-AC-001 | `SPEC-CASE requirement-trace` |
| Benchmark only a high-end phone on fast Wi-Fi | PRODUCT-D1-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0676-001 | BP-BLUEPRINT-0676-AC-001 | `SPEC-CASE requirement-trace` |
| Require HEVC decoding or mandatory streaming on an unsupported device | PRODUCT-D1-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0677-001 | BP-BLUEPRINT-0677-AC-001 | `SPEC-CASE requirement-trace` |
| Exceed the measured single-request transfer limit while resumability is unapproved | PRODUCT-D1-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0678-001 | BP-BLUEPRINT-0678-AC-001 | `SPEC-CASE requirement-trace` |
| Complete a quiz or forum with screen reader, keyboard or switch and large text | PRODUCT-D1-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0679-001 | BP-BLUEPRINT-0679-AC-001 | `SPEC-CASE requirement-trace` |
| Enable SMS assignment notices and request USSD grades | PRODUCT-D1-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0680-001 | BP-BLUEPRINT-0680-AC-001 | `SPEC-CASE requirement-trace` |
| Require video to access essential content or print private data without policy | PRODUCT-D1-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0681-001 | BP-BLUEPRINT-0681-AC-001 | `SPEC-CASE requirement-trace` |
| Render every LMS screen with synthetic data | PRODUCT-D1-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0682-001 | BP-BLUEPRINT-0682-AC-001 | `SPEC-CASE requirement-trace` |
| Scope, payload and object denials refuse before publication or disclosure | PRODUCT-D1-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0683-001 | BP-BLUEPRINT-0683-AC-001 | `SPEC-CASE requirement-trace` |
| Preload content without a declared byte bound, expiry or custody key | PRODUCT-D2-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0672-001 | BP-BLUEPRINT-0672-AC-001 | `JEST-CASE backend/src/common/graph-lms-offline-experience-policy-helper.spec.ts::graph-lms-offline-experience policy helper BP-BLUEPRINT-0672-AC-001: Preload content without a declared byte bound, expiry or custody key` |
| Attempt an offline quiz download before leakage and timing proofs exist | PRODUCT-D2-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0675-001 | BP-BLUEPRINT-0675-AC-001 | `JEST-CASE backend/src/common/graph-lms-offline-experience-policy-helper.spec.ts::graph-lms-offline-experience policy helper BP-BLUEPRINT-0675-AC-001: Attempt an offline quiz download before leakage and timing proofs exist` |
| Benchmark only a high-end phone on fast Wi-Fi | PRODUCT-D2-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0676-001 | BP-BLUEPRINT-0676-AC-001 | `JEST-CASE backend/src/common/graph-lms-offline-experience-policy-helper.spec.ts::graph-lms-offline-experience policy helper BP-BLUEPRINT-0676-AC-001: Benchmark only a high-end phone on fast Wi-Fi` |
| Require HEVC decoding or mandatory streaming on an unsupported device | PRODUCT-D2-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0677-001 | BP-BLUEPRINT-0677-AC-001 | `JEST-CASE backend/src/common/graph-lms-offline-experience-policy-helper.spec.ts::graph-lms-offline-experience policy helper BP-BLUEPRINT-0677-AC-001: Require HEVC decoding or mandatory streaming on an unsupported device` |
| Exceed the measured single-request transfer limit while resumability is unapproved | PRODUCT-D2-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0678-001 | BP-BLUEPRINT-0678-AC-001 | `JEST-CASE backend/src/common/graph-lms-offline-experience-policy-helper.spec.ts::graph-lms-offline-experience policy helper BP-BLUEPRINT-0678-AC-001: Exceed the measured single-request transfer limit while resumability is unapproved` |
| Complete a quiz or forum with screen reader, keyboard or switch and large text | PRODUCT-D2-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0679-001 | BP-BLUEPRINT-0679-AC-001 | `JEST-CASE backend/src/common/graph-lms-offline-experience-policy-helper.spec.ts::graph-lms-offline-experience policy helper BP-BLUEPRINT-0679-AC-001: Complete a quiz or forum with screen reader, keyboard or switch and large text` |
| Enable SMS assignment notices and request USSD grades | PRODUCT-D2-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0680-001 | BP-BLUEPRINT-0680-AC-001 | `JEST-CASE backend/src/common/graph-lms-offline-experience-policy-helper.spec.ts::graph-lms-offline-experience policy helper BP-BLUEPRINT-0680-AC-001: Enable SMS assignment notices and request USSD grades` |
| Require video to access essential content or print private data without policy | PRODUCT-D2-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0681-001 | BP-BLUEPRINT-0681-AC-001 | `JEST-CASE backend/src/common/graph-lms-offline-experience-policy-helper.spec.ts::graph-lms-offline-experience policy helper BP-BLUEPRINT-0681-AC-001: Require video to access essential content or print private data without policy` |
| Render every LMS screen with synthetic data | PRODUCT-D2-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0682-001 | BP-BLUEPRINT-0682-AC-001 | `JEST-CASE backend/src/common/graph-lms-offline-experience-policy-helper.spec.ts::graph-lms-offline-experience policy helper BP-BLUEPRINT-0682-AC-001: Render every LMS screen with synthetic data` |
| Scope, payload and object denials refuse before publication or disclosure | PRODUCT-D2-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0683-001 | BP-BLUEPRINT-0683-AC-001 | `JEST-CASE backend/src/common/graph-lms-offline-experience-policy-helper.spec.ts::graph-lms-offline-experience policy helper BP-BLUEPRINT-0683-AC-001: Scope, payload and object denials refuse before publication or disclosure` |
| Preload content without a declared byte bound, expiry or custody key | PRODUCT-D3-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0672-001 | BP-BLUEPRINT-0672-AC-001 | `JEST-CASE backend/src/offline/offline-preload.service.spec.ts::BPB-LMS-OFFLINE-EXPERIENCE D3 server primitives BP-BLUEPRINT-0672-AC-001: Preload content without a declared byte bound, expiry or custody key` |
| Attempt an offline quiz download before leakage and timing proofs exist | PRODUCT-D3-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0675-001 | BP-BLUEPRINT-0675-AC-001 | `JEST-CASE backend/src/offline/offline-packs.service.spec.ts::BPB-LMS-OFFLINE-EXPERIENCE D3 server primitives BP-BLUEPRINT-0675-AC-001: Attempt an offline quiz download before leakage and timing proofs exist` |
| Benchmark only a high-end phone on fast Wi-Fi | PRODUCT-D3-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0676-001 | BP-BLUEPRINT-0676-AC-001 | `JEST-CASE backend/src/offline/offline.controller.spec.ts::BPB-LMS-OFFLINE-EXPERIENCE D3 server primitives BP-BLUEPRINT-0676-AC-001: Benchmark only a high-end phone on fast Wi-Fi` |
| Require HEVC decoding or mandatory streaming on an unsupported device | PRODUCT-D3-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0677-001 | BP-BLUEPRINT-0677-AC-001 | `JEST-CASE backend/src/files/files-storage.service.spec.ts::BPB-LMS-OFFLINE-EXPERIENCE D3 server primitives BP-BLUEPRINT-0677-AC-001: Require HEVC decoding or mandatory streaming on an unsupported device` |
| Exceed the measured single-request transfer limit while resumability is unapproved | PRODUCT-D3-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0678-001 | BP-BLUEPRINT-0678-AC-001 | `JEST-CASE backend/src/files/files-upload.service.spec.ts::BPB-LMS-OFFLINE-EXPERIENCE D3 server primitives BP-BLUEPRINT-0678-AC-001: Exceed the measured single-request transfer limit while resumability is unapproved` |
| Complete a quiz or forum with screen reader, keyboard or switch and large text | PRODUCT-D3-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0679-001 | BP-BLUEPRINT-0679-AC-001 | `JEST-CASE backend/src/lms/lms-coverage-gaps.spec.ts::BPB-LMS-OFFLINE-EXPERIENCE D3 server primitives BP-BLUEPRINT-0679-AC-001: Complete a quiz or forum with screen reader, keyboard or switch and large text` |
| Enable SMS assignment notices and request USSD grades | PRODUCT-D3-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0680-001 | BP-BLUEPRINT-0680-AC-001 | `JEST-CASE backend/src/lms/lms-reads.service.spec.ts::BPB-LMS-OFFLINE-EXPERIENCE D3 server primitives BP-BLUEPRINT-0680-AC-001: Enable SMS assignment notices and request USSD grades` |
| Require video to access essential content or print private data without policy | PRODUCT-D3-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0681-001 | BP-BLUEPRINT-0681-AC-001 | `JEST-CASE backend/src/lms/lms-materials-query.service.spec.ts::BPB-LMS-OFFLINE-EXPERIENCE D3 server primitives BP-BLUEPRINT-0681-AC-001: Require video to access essential content or print private data without policy` |
| Render every LMS screen with synthetic data | PRODUCT-D3-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0682-001 | BP-BLUEPRINT-0682-AC-001 | `JEST-CASE backend/src/lms/lms-coverage-gaps.spec.ts::BPB-LMS-OFFLINE-EXPERIENCE D3 server primitives BP-BLUEPRINT-0682-AC-001: Render every LMS screen with synthetic data` |
| Scope, payload and object denials refuse before publication or disclosure | PRODUCT-D3-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0683-001 | BP-BLUEPRINT-0683-AC-001 | `JEST-CASE backend/src/lms/lms-library-authorization-boundary.spec.ts::BPB-LMS-OFFLINE-EXPERIENCE D3 server primitives BP-BLUEPRINT-0683-AC-001: Scope, payload and object denials refuse before publication or disclosure` |
| Preload content without a declared byte bound, expiry or custody key | PRODUCT-D4-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0672-001 | BP-BLUEPRINT-0672-AC-001 | `JEST-CASE backend/src/offline/offline-preload.controller.spec.ts::BPB-LMS-OFFLINE-EXPERIENCE D4 joined journey BP-BLUEPRINT-0672-AC-001: Preload content without a declared byte bound, expiry or custody key` |
| Attempt an offline quiz download before leakage and timing proofs exist | PRODUCT-D4-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0675-001 | BP-BLUEPRINT-0675-AC-001 | `JEST-CASE backend/src/offline/offline.controller.spec.ts::BPB-LMS-OFFLINE-EXPERIENCE D4 joined journey BP-BLUEPRINT-0675-AC-001: Attempt an offline quiz download before leakage and timing proofs exist` |
| Benchmark only a high-end phone on fast Wi-Fi | PRODUCT-D4-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0676-001 | BP-BLUEPRINT-0676-AC-001 | `JEST-CASE backend/src/offline/offline-preload.controller.spec.ts::BPB-LMS-OFFLINE-EXPERIENCE D4 joined journey BP-BLUEPRINT-0676-AC-001: Benchmark only a high-end phone on fast Wi-Fi` |
| Require HEVC decoding or mandatory streaming on an unsupported device | PRODUCT-D4-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0677-001 | BP-BLUEPRINT-0677-AC-001 | `JEST-CASE backend/src/lms/lms-materials-write.controller.spec.ts::BPB-LMS-OFFLINE-EXPERIENCE D4 joined journey BP-BLUEPRINT-0677-AC-001: Require HEVC decoding or mandatory streaming on an unsupported device` |
| Exceed the measured single-request transfer limit while resumability is unapproved | PRODUCT-D4-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0678-001 | BP-BLUEPRINT-0678-AC-001 | `JEST-CASE backend/src/files/files.controller.spec.ts::BPB-LMS-OFFLINE-EXPERIENCE D4 joined journey BP-BLUEPRINT-0678-AC-001: Exceed the measured single-request transfer limit while resumability is unapproved` |
| Complete a quiz or forum with screen reader, keyboard or switch and large text | PRODUCT-D4-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0679-001 | BP-BLUEPRINT-0679-AC-001 | `VITEST-CASE apps/portal/src/pages/lms/ForumDetail.test.tsx::BPB-LMS-OFFLINE-EXPERIENCE D4 joined journey BP-BLUEPRINT-0679-AC-001: Complete a quiz or forum with screen reader, keyboard or switch and large text` |
| Enable SMS assignment notices and request USSD grades | PRODUCT-D4-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0680-001 | BP-BLUEPRINT-0680-AC-001 | `JEST-CASE backend/src/lms/lms-reads.controller.spec.ts::BPB-LMS-OFFLINE-EXPERIENCE D4 joined journey BP-BLUEPRINT-0680-AC-001: Enable SMS assignment notices and request USSD grades` |
| Require video to access essential content or print private data without policy | PRODUCT-D4-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0681-001 | BP-BLUEPRINT-0681-AC-001 | `JEST-CASE backend/src/lms/lms-materials-write.controller.spec.ts::BPB-LMS-OFFLINE-EXPERIENCE D4 joined journey BP-BLUEPRINT-0681-AC-001: Require video to access essential content or print private data without policy` |
| Render every LMS screen with synthetic data | PRODUCT-D4-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0682-001 | BP-BLUEPRINT-0682-AC-001 | `JEST-CASE backend/src/lms/lms.controller.spec.ts::BPB-LMS-OFFLINE-EXPERIENCE D4 joined journey BP-BLUEPRINT-0682-AC-001: Render every LMS screen with synthetic data` |
| Scope, payload and object denials refuse before publication or disclosure | PRODUCT-D4-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0683-001 | BP-BLUEPRINT-0683-AC-001 | `JEST-CASE backend/src/lms/lms-coverage-gaps.spec.ts::BPB-LMS-OFFLINE-EXPERIENCE D4 joined journey BP-BLUEPRINT-0683-AC-001: Scope, payload and object denials refuse before publication or disclosure` |
| Preload content without a declared byte bound, expiry or custody key | PRODUCT-D5-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0672-001 | BP-BLUEPRINT-0672-AC-001 | `PLAYWRIGHT-CASE apps/portal/e2e/lms-offline-boundary.spec.ts::chromium::graph-lms-offline-experience acceptance BP-BLUEPRINT-0672-AC-001: Preload content without a declared byte bound, expiry or custody key` |
| Attempt an offline quiz download before leakage and timing proofs exist | PRODUCT-D5-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0675-001 | BP-BLUEPRINT-0675-AC-001 | `PLAYWRIGHT-CASE apps/portal/e2e/lms-offline-boundary.spec.ts::chromium::graph-lms-offline-experience acceptance BP-BLUEPRINT-0675-AC-001: Attempt an offline quiz download before leakage and timing proofs exist` |
| Benchmark only a high-end phone on fast Wi-Fi | PRODUCT-D5-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0676-001 | BP-BLUEPRINT-0676-AC-001 | `JEST-CASE backend/src/common/graph-lms-offline-experience-acceptance.spec.ts::graph-lms-offline-experience acceptance BP-BLUEPRINT-0676-AC-001: Benchmark only a high-end phone on fast Wi-Fi` |
| Require HEVC decoding or mandatory streaming on an unsupported device | PRODUCT-D5-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0677-001 | BP-BLUEPRINT-0677-AC-001 | `JEST-CASE backend/src/common/graph-lms-offline-experience-acceptance.spec.ts::graph-lms-offline-experience acceptance BP-BLUEPRINT-0677-AC-001: Require HEVC decoding or mandatory streaming on an unsupported device` |
| Exceed the measured single-request transfer limit while resumability is unapproved | PRODUCT-D5-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0678-001 | BP-BLUEPRINT-0678-AC-001 | `JEST-CASE backend/src/common/graph-lms-offline-experience-acceptance.spec.ts::graph-lms-offline-experience acceptance BP-BLUEPRINT-0678-AC-001: Exceed the measured single-request transfer limit while resumability is unapproved` |
| Complete a quiz or forum with screen reader, keyboard or switch and large text | PRODUCT-D5-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0679-001 | BP-BLUEPRINT-0679-AC-001 | `PLAYWRIGHT-CASE apps/portal/e2e/lms-accessibility.spec.ts::chromium::graph-lms-offline-experience acceptance BP-BLUEPRINT-0679-AC-001: Complete a quiz or forum with screen reader, keyboard or switch and large text` |
| Enable SMS assignment notices and request USSD grades | PRODUCT-D5-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0680-001 | BP-BLUEPRINT-0680-AC-001 | `JEST-CASE backend/src/common/graph-lms-offline-experience-acceptance.spec.ts::graph-lms-offline-experience acceptance BP-BLUEPRINT-0680-AC-001: Enable SMS assignment notices and request USSD grades` |
| Require video to access essential content or print private data without policy | PRODUCT-D5-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0681-001 | BP-BLUEPRINT-0681-AC-001 | `JEST-CASE backend/src/common/graph-lms-offline-experience-acceptance.spec.ts::graph-lms-offline-experience acceptance BP-BLUEPRINT-0681-AC-001: Require video to access essential content or print private data without policy` |
| Render every LMS screen with synthetic data | PRODUCT-D5-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0682-001 | BP-BLUEPRINT-0682-AC-001 | `JEST-CASE backend/src/common/graph-lms-offline-experience-acceptance.spec.ts::graph-lms-offline-experience acceptance BP-BLUEPRINT-0682-AC-001: Render every LMS screen with synthetic data` |
| Scope, payload and object denials refuse before publication or disclosure | PRODUCT-D5-BPB-LMS-OFFLINE-EXPERIENCE | BP-BLUEPRINT-0683-001 | BP-BLUEPRINT-0683-AC-001 | `JEST-CASE backend/src/common/graph-lms-offline-experience-acceptance.spec.ts::graph-lms-offline-experience acceptance BP-BLUEPRINT-0683-AC-001: Scope, payload and object denials refuse before publication or disclosure` |

Anchor sufficiency rule: one anchor proves one AC in full. Where an AC has several sentences, the named test asserts every sentence through the Gherkin scenarios that cite it (including the "continued" scenarios); a test that proves only one half does not satisfy the anchor. Existing specs named in D3/D4 anchors are baseline patterns only, and every anchored case is created or extended with its contract title.

---

## Agent implementation request

Copy when asking the implementing agent to build this feature (`@` this file):

```text
Implement Feature 69 (BPB-LMS-OFFLINE-EXPERIENCE) from @features/feature-69-lms-offline-experience.md on branch `feature/69-lms-offline-experience`.

For release 1 implement the negative proof first: confirm the portal registers no business worker and writes no business data locally, purge legacy queue entries, and keep every LMS offline route denied by profile. Then build the dormant authorization, lease, proof-gate, measurement-gate and transfer-limit primitives under `backend/src/offline` and `backend/src/files` using the shared transition and capability guards. Do not add any client store or service worker business caching. Never hand-edit generated clients.

Layer order: D2 policy-input boundary (backend/src/common/graph-lms-offline-experience-policy-helper.ts) -> D3 server primitives -> D4 joined journey -> D5 acceptance (backend/src/common/graph-lms-offline-experience-acceptance.spec.ts).
Map every Gherkin scenario in the Test Coverage Map to the exact anchor named there; create each named case; run the canonical checks (never skip or todo a case).
Backend verification: docker info first, then node scripts/canonical-backend-verification.mjs run, then check. Portal: pnpm --filter @brightpath/portal test. Regenerate OpenAPI (cd backend && npm run swagger:export) and the TS/Dart client projections only through the pinned generation scripts.
Obey CLAUDE.md: tenant plus school/resource predicate on every backend query, DTO validation on every endpoint, MUI v7 for web, no Supabase business calls from clients, god-file caps (services 200, controllers 150, portal 300).
Every operation stays disabled unless an approved release profile lists it; the first-school profile lists none of this feature (see Release Status).
Do not implement behavior that is not in this spec. If the spec is wrong, stop and report the contradiction with its requirement id.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-LMS-OFFLINE-EXPERIENCE.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPB-LMS-OFFLINE-EXPERIENCE`: `backend/src/lms/lms-offline-experience.controller.ts`, `backend/src/lms/lms-offline-experience.helper.ts`, `backend/src/lms/dto/lms-offline-experience.dto.ts`

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated
- [ ] isolation / authorization negative tests pass
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] a Playwright case proves the release-1 online-only state (no business worker, no business IndexedDB/localStorage data, queue purged, old registration removed)
- [ ] an answer-key canary scan covers learner APIs, source maps, caches and packages
- [ ] measurement evidence records for each enabled journey name the exact artifact, device and network; high-end evidence is rejected by the gate

---

## Out of Scope

- Native Flutter offline stores, Drift schemas and sync engines: the native offline features `BPA-NATIVE-OFFLINE-JOURNEYS`, `BPA-TYPED-OFFLINE`, `BPA-OFFLINE-BOUNDARIES` and `BPA-OFFLINE-RECOVERY`.
- Generic sync protocol, conflict vocabulary and replay: `BPB-API-SYNC`, `BPB-API-REPLAY`.
- Quiz attempt state machine and timing: `BPB-LMS-QUIZ-JOURNEY`; answer-key partitions: `BPB-LMS-QUIZ-MODEL`.
- Provider video scheduling and recording: `BPB-LMS-VIDEO-PROVIDER`.
- File lifecycle, scanning and storage: `BPB-API-FILE-ISSUANCE`, `BPB-WORKFLOW-FILES-OFFLINE-JOBS`.
- SMS/USSD provider onboarding and messaging features.
- A numeric performance budget, a device model, a byte limit or a retention period (profile values from measurement and LB-08).
- Peer-to-peer or bluetooth content sharing; background auto-download; resumable transfer unless separately approved.

---

## Release Status

- **FIRST_SCHOOL_PORTAL_V1 (draft profile):** none of this feature's requirement rows is listed. The profile's 141 pilot-template atomic rows are partitioned 46 proposed ENABLED (draft, unapproved) (list A), 45 owner-decision candidates (list B) and 50 disabled (list C); the 614 `FULL_SCOPE_PROPOSAL_UNAPPROVED` rows, which hold every `BP-BLUEPRINT-06xx` LMS row cited here, stay disabled. The profile cohort is staff only (no learner or guardian access), web portal only, and online-only (LB-18).
- **Waiting on owner decisions:** the rows become candidates only through a later release profile that names its learner and guardian actors (LB-04, LB-08), its file policy (OWNER-FILE-001 option C and the D3-FILE-FORMATS scanner policy) and each provider (OWNER-PROVIDER-001 decided Option A, Resend email only; any other provider needs a reopened decision and a separate profile). The decisions of 2026-10-07 were made under the owner's delegation and are not owner-approved until the owner signs the receipts.
- **Post-launch:** this feature is to be delivered as dormant, non-activating contracts and server primitives (the intended design, not a statement of what exists today; none of it is enabled). Nothing here may be reachable in the first-school build; disabled routes answer the single registered disabled-operation response at the server (today `503 RELEASE_AUTHORITY_UNAVAILABLE`; target `404 RELEASE.OPERATION.DISABLED`, decided O-53-4; `BP-RELEASE-AC-001`) and knowing a URL does not bypass that.
- **Rows in this feature:** `BP-BLUEPRINT-0672`, `0675`, `0676`, `0677`, `0678`, `0679`, `0680`, `0681`, `0682`, `0683` (full-scope proposal, disabled). The related `BP-OFFLINE-*` atomic rows are in list C (disabled) of the profile. What is enabled: only the release-1 online-only behavior (no worker, no local business data), proved by the SC-002 case.

**Activation blockers from the register (generated).** 10 of the 10 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? For this feature the honest answer is: it produces a VERIFIED, dormant, non-activating implementation; it cannot produce PRODUCTION-COMPLETE for `FIRST_SCHOOL_PORTAL_V1`, because none of its rows is listed there, and this spec does not pretend otherwise.

**1. Specification integrity.** Evidence that this is the correct, current, complete-enough expression of the intended outcome:
- Every requirement and acceptance criterion of the five graph tasks appears in Functional Requirements, the Gherkin section and the Test Coverage Map; `features/check_specs.py` and the anchor file (`features/anchors/BPB-LMS-OFFLINE-EXPERIENCE.json`) prove one anchor per `ac_map` entry per task.
- Each statement traces to its Blueprint span(s) through `docs/architecture/BLUEPRINT_RECONCILIATION.json` (all ACCEPTED, `owner_decision` null) and to the owner decisions and draft profile named under Blueprint Reconciliation; every contradiction there is RESOLVED with its reason or OPEN with an owner.
- Falsifiers (evidence that would prove this specification wrong): an independent LB-06 review that finds an AC outside the feature's intent or a missing AC; a school or counsel decision (LB-04, LB-07, LB-08) that contradicts an assumption stated here; a retained measurement on the named device showing a stated behavior is infeasible; an owner decision that enables a row differently from the Release Status section; a new ADR (for example the module aggregate or the transition engine) that changes a stated boundary. Any of these reopens the spec before the zero anchor.
- **Feature falsifiers.** Measurement showing repeat loads on the constrained link are unusable without an asset-only worker (OWNER-UX-001 option D); the school requiring offline quizzes for the first cohort; failure of the LB-18 evidence (no worker, no local business data).

**2. Implementation conformance.** The chain requirement -> AC -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control:

| Requirement | AC | Decision | Implementation boundary | Independent evidence |
|---|---|---|---|---|
| BP-BLUEPRINT-0672-001 | BP-BLUEPRINT-0672-AC-001 | DECISION-c6d78a4bdac20f9824cc, DECISION-5774bf5861c9643e035d | PRODUCT-D2..D5-BPB-LMS-OFFLINE-EXPERIENCE | BP-CAND-0672; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0675-001 | BP-BLUEPRINT-0675-AC-001 | DECISION-c6d78a4bdac20f9824cc, DECISION-5774bf5861c9643e035d | PRODUCT-D2..D5-BPB-LMS-OFFLINE-EXPERIENCE | BP-CAND-0675; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0676-001 | BP-BLUEPRINT-0676-AC-001 | DECISION-c6d78a4bdac20f9824cc, DECISION-5774bf5861c9643e035d | PRODUCT-D2..D5-BPB-LMS-OFFLINE-EXPERIENCE | BP-CAND-0676; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0677-001 | BP-BLUEPRINT-0677-AC-001 | DECISION-c6d78a4bdac20f9824cc, DECISION-5774bf5861c9643e035d | PRODUCT-D2..D5-BPB-LMS-OFFLINE-EXPERIENCE | BP-CAND-0677; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0678-001 | BP-BLUEPRINT-0678-AC-001 | DECISION-c6d78a4bdac20f9824cc, DECISION-5774bf5861c9643e035d | PRODUCT-D2..D5-BPB-LMS-OFFLINE-EXPERIENCE | BP-CAND-0678; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0679-001 | BP-BLUEPRINT-0679-AC-001 | DECISION-c6d78a4bdac20f9824cc, DECISION-5774bf5861c9643e035d | PRODUCT-D2..D5-BPB-LMS-OFFLINE-EXPERIENCE | BP-CAND-0679; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0680-001 | BP-BLUEPRINT-0680-AC-001 | DECISION-c6d78a4bdac20f9824cc, DECISION-5774bf5861c9643e035d | PRODUCT-D2..D5-BPB-LMS-OFFLINE-EXPERIENCE | BP-CAND-0680; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0681-001 | BP-BLUEPRINT-0681-AC-001 | DECISION-c6d78a4bdac20f9824cc, DECISION-5774bf5861c9643e035d | PRODUCT-D2..D5-BPB-LMS-OFFLINE-EXPERIENCE | BP-CAND-0681; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0682-001 | BP-BLUEPRINT-0682-AC-001 | DECISION-c6d78a4bdac20f9824cc, DECISION-5774bf5861c9643e035d | PRODUCT-D2..D5-BPB-LMS-OFFLINE-EXPERIENCE | BP-CAND-0682; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0683-001 | BP-BLUEPRINT-0683-AC-001 | DECISION-c6d78a4bdac20f9824cc, DECISION-5774bf5861c9643e035d | PRODUCT-D2..D5-BPB-LMS-OFFLINE-EXPERIENCE | BP-CAND-0683; anchors in the Test Coverage Map |

- **Production signals:** local_lease_expired, offline_queue_capacity, cache_purge_failure and measured_journey_budget_breach.
- **Recovery control:** Lock revoked partitions, preserve permitted unsynced work, offer explicit sync/storage repair and accessible text/print alternatives with honest physical-loss exposure.
- **Verification statement (plan):** Expire/revoke local leases, switch principal, lose device, exceed storage/transfer bounds and test low-end screen-reader/network behavior; assert no private URL replay, hidden answer keys or unsupported offline/resume promise.
- **Detected:** the signals above plus the D5 acceptance cases (`backend/src/common/graph-lms-offline-experience-acceptance.spec.ts`). **Contained:** release-profile gating and the ADR-007 kill switch deny the operation at the server; disabled routes answer the single registered disabled-operation response (`RELEASE.OPERATION.DISABLED`, feature 53 O-53-4 (decided 2026-10-09); today `503 RELEASE_AUTHORITY_UNAVAILABLE`). **Reversed:** remove the operation from the profile; retained records are never dropped; compensating records (supersession, correction) repair state without rewriting history.

**3. Completion path.**
- **IMPLEMENTED:** D2 policy-input boundary, D3 server primitives and D4 journey code merged through a PR to `dev`.
- **VERIFIED:** every anchor in the Test Coverage Map is green in its canonical check on the exact tree (canonical backend battery, portal tests, OpenAPI freshness).
- **CODE-CONVERGED:** the frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H (MASTERPIECE_WORKFLOW).
- **RELEASE-READY:** not claimable for `FIRST_SCHOOL_PORTAL_V1` (rows not listed). It becomes possible only when a later release profile lists the rows and the artifact, migration, configuration, recovery, security and operational evidence for that profile are ready.
- **PRODUCTION-COMPLETE:** only after deployment of such a profile, with the critical journey and the signals above healthy through an observation window of at least 28 days from that profile's activation (the OWNER-OPS-001 convention), zero `cache_purge_failure`, every `PENDING` cell of FR-011 settled, and follow-ups owned.
- **FIXED-NOT-LIVE until then, with named owner actions:** (a) the owner signs the profile receipts and approves a later profile that lists these rows; (b) the school names the actors and policy values it owns (LB-04, LB-07); (c) counsel approves the privacy, consent and retention values (LB-08); (d) where a file or provider is involved, the owner decisions OWNER-FILE-001 / OWNER-PROVIDER-001 are reopened for that profile. Nothing here is called deployed or closed before those actions.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

#### Two-person media representations (engineering sub-clause, no new requirement or Blueprint id)

- **FR-004.a media representation versions** (under FR-004; J189): a representation is drafted under `lms.media.representation.draft` and published or withdrawn under `lms.media.representation.record` by a different person, under the conditions of feature 67 FR-014.c. Its size and profile come from a passed, current retained measurement and its text alternative is a material of the same school. Only the newest version of a chain is offered. PROVISIONAL (owner question): no download authority exists, so no version permits a download.
