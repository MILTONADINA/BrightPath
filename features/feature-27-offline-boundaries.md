# Feature: Offline Boundaries per Surface

**Feature ID:** 27
**BrightPath feature:** BPA-OFFLINE-BOUNDARIES
**Branch pattern:** `feature/27-offline-boundaries`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Each delivery surface (marketing, portal, PWA fallback, native) retains offline only what its own approved boundary names, so an installed service worker, a draft or an app install can never widen into a general offline promise or cache private data.
**Graph tasks:** PRODUCT-D1-BPA-OFFLINE-BOUNDARIES (spec) · PRODUCT-D2..D5-BPA-OFFLINE-BOUNDARIES (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-09](feature-09-communication-moderation.md) `PRODUCT-D3-BPA-COMMUNICATION-MODERATION` (before this feature's D4/D5); [feature-26](feature-26-native-session-custody.md) `PRODUCT-D3-BPA-NATIVE-SESSION-CUSTODY` (before this feature's D4/D5); [feature-57](feature-57-api-sync.md) `PRODUCT-D3-BPB-API-SYNC` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): [BPB-API-SYNC](feature-57-api-sync.md) (allowlisted operation records and replay); [BPA-NATIVE-SESSION-CUSTODY](feature-26-native-session-custody.md) (feature 26, credential and event-feed custody); [BPA-COMMUNICATION-MODERATION](feature-09-communication-moderation.md) (message classes that must stay online-only until admitted)
**Related:** BP-MARKETING-OFFLINE-BOUNDARY-001, BP-PORTAL-OFFLINE-BOUNDARY-001, BP-PWA-OFFLINE-BOUNDARY-001, BP-NATIVE-OFFLINE-BOUNDARY-001 (one AC each); CLAUDE.md rule 6 and surface table; ADR-005 (BFF cookie, no provider token in browser JavaScript); owner decisions LB-18, J-C23, OWNER-UX-001 (2026-10-07); FIRST_SCHOOL_PORTAL_V1 section 6; OFFLINE_SYNC.md; BLUEPRINT.md 11.1

---

## User Stories

### US-27.1: Marketing retains only public, content-addressed assets
**As a** prospective customer on a poor connection  
**I want** the marketing site to keep only its approved, versioned public assets for offline use  
**So that** repeat visits are cheap on data without any authenticated response or tenant data ever being stored in a browser cache

**Priority:** P2  
**Independent test:** Install the marketing service worker, visit a public page and then an authenticated URL reachable by accident; inspect Cache Storage: only content-addressed public assets are present and nothing from the authenticated response.  
**Acceptance scenarios:** see ### US-27.1 under Acceptance Criteria

### US-27.2: Portal persists business data only under an approved custody class
**As a** school administrator using the web portal  
**I want** the portal to save nothing locally unless one workflow has an explicit custody approval, and then only as a visibly local draft  
**So that** a closed laptop or shared browser never holds school records and a draft can never silently replay as a general mutation after reconnect

**Priority:** P1  
**Independent test:** Disable the network on a portal form without custody approval and type; reload and inspect IndexedDB and localStorage: no business data. Repeat on the one approved draft: it is labelled "saved on this device only" and reconnect does not submit it.  
**Acceptance scenarios:** see ### US-27.2 under Acceptance Criteria

### US-27.3: PWA fallback keeps only the approved projection or intent per journey
**As a** staff member using the PWA fallback where a profile admits it  
**I want** each admitted journey to own its IndexedDB projection or intent and nothing else  
**So that** unrelated routes and signed private file URLs never appear in a cache or replay inventory

**Priority:** P2  
**Independent test:** With one journey admitted, list Cache Storage, IndexedDB and the replay inventory: only that journey's projection/intent appear; a signed file URL visited earlier is absent.  
**Acceptance scenarios:** see ### US-27.3 under Acceptance Criteria

### US-27.4: Native offline support activates only proven daily operations
**As a** teacher or field staff member with the native app  
**I want** only the operations the release profile proves for offline use (for example attendance capture and commit) to work offline  
**So that** installing the app cannot turn on any other offline route, and an unadmitted payment-settlement operation is unavailable both online and offline

**Priority:** P1  
**Independent test:** On a profile that proves attendance only, put the device in airplane mode: attendance capture works and queues; the payment-settlement entry is absent online and offline; a separately admitted settlement entry shows "needs connection" and settles only after authoritative reconciliation.  
**Acceptance scenarios:** see ### US-27.4 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-MARKETING-OFFLINE-BOUNDARY-001): The marketing surface MAY retain offline only versioned, content-addressed public static assets named in an approved asset manifest; its service worker (if any) MUST be scoped to those assets and MUST NOT cache a navigation, API or authenticated response.
- **FR-002** (BP-MARKETING-OFFLINE-BOUNDARY-001): A response that carries a session cookie, an `Authorization` header, tenant data or `Cache-Control: no-store` MUST NOT enter any marketing cache even when reached through an incidental URL (open redirect, deep link, mis-routed path); marketing needs no authenticated offline business data.
- **FR-003** (BP-NATIVE-OFFLINE-BOUNDARY-001): Native offline support MUST activate per named daily operation only after that operation has passed release admission with exact profile evidence; installing the app MUST NOT enable any offline route.
- **FR-004** (BP-NATIVE-OFFLINE-BOUNDARY-001): A payment-settlement (or any other effectful provider) operation that is not admitted MUST be unavailable both online and offline; an operation admitted separately MUST require connectivity and authoritative reconciliation and MUST NOT queue a settlement as if it were done.
- **FR-005** (BP-NATIVE-OFFLINE-BOUNDARY-001): Offline records MUST be generated, allowlisted operation records with durable intent, explicit conflict and indeterminate states and custody-aware quarantine or purge; arbitrary HTTP mutations are never queued.
  - *School binding (ruled 2026-12-23).* Every record the native device queue accepts is bound to a leaf school at creation. A record without one is stamped with the signed-in school when its owner is the signed-in person and tenant; when no school can be confirmed it is refused and nothing is stored. An online action whose operation is in the native operation catalogue MUST NOT depend on the person having a school: when its record cannot be so bound it is still sent, with no journal entry, and if that send fails nothing is queued and the person is told "Could not be sent. Nothing was saved on this device." An operation outside the catalogue stays refused before it is sent: the catalogue is an admission control, and this rule does not widen it. A record already on a device with no school is never sent and never counted or shown as a school's work, and it is never invisible: the signed-in person of its tenant, and nobody else, finds it on "Needs attention" under "Cannot be matched to a school", the sync banner counts it, and it can be copied or, after a confirmation that offers the copy, removed one row at a time. After a send that failed, no message may promise a later send that the release will not make. *Verified by:* `apps/flutter/test/features/sync_repair/school_binding_test.dart`, `online_writers_test.dart`, `unmatched_work_test.dart` and `failed_send_words_test.dart` beside it.
- **FR-006** (BP-PORTAL-OFFLINE-BOUNDARY-001): Portal offline behavior MUST be limited to an explicitly approved read projection or retained draft; a workflow with no custody approval MUST persist no business data in IndexedDB, localStorage, Cache Storage or service-worker state.
- **FR-007** (BP-PORTAL-OFFLINE-BOUNDARY-001): An approved draft MUST be visibly labelled as local to this device, MUST be bound to one principal, tenant and school, MUST be purged on sign-out and revocation, and MUST NOT replay a general mutation after reconnect; submission is a new online action through the BFF.
- **FR-008** (BP-PORTAL-OFFLINE-BOUNDARY-001): The portal MUST NOT keep or replay a queue of arbitrary HTTP requests; the generic offline mutation queue, its header-bearing stored entries and the stale service worker MUST be disabled, purged and retired (LB-18).
- **FR-009** (BP-PWA-OFFLINE-BOUNDARY-001): PWA offline support MUST be supplemental and partitioned by approved journey: each admitted journey declares its own IndexedDB stores, projection and intent types, retention and purge rules, and no store is shared across journeys.
- **FR-010** (BP-PWA-OFFLINE-BOUNDARY-001): Cache and replay inventories MUST contain only resources and intents belonging to an admitted journey; unrelated routes, private signed file URLs and generic writes MUST never be cached or replayed.
- **FR-011** (BP-PWA-OFFLINE-BOUNDARY-001): PWA mode MUST be a profile switch that can be turned off; with it off no service worker registers, an already installed worker is unregistered within one visit and all stores are purged.
- **FR-012** (BP-NATIVE-OFFLINE-BOUNDARY-001, BP-PWA-OFFLINE-BOUNDARY-001): While no approved retention rule and lawful basis exist for a surface-boundary row, publishing one MUST refuse with `RELEASE.OPERATION.DISABLED` (reason `COUNSEL_POLICY_REQUIRED`) before any database access; no caller-supplied retention or lawful-basis value can bypass the refusal, and existing profile-bounded reads are unchanged. The publication route (`POST /offline/boundaries`) takes no value and answers this refusal.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-MARKETING-OFFLINE-BOUNDARY-001`, `BP-NATIVE-OFFLINE-BOUNDARY-001`, `BP-PORTAL-OFFLINE-BOUNDARY-001`, `BP-PWA-OFFLINE-BOUNDARY-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- FIRST_SCHOOL_PORTAL_V1 is online-only (LB-18): the offline-capable portion of every enabled journey is none, PWA mode is off, native apps are not in the profile and the portal write queue is disabled and purged. The four boundaries are therefore specified once and proved as "nothing leaks" in this release; any later positive offline journey needs its own profile row, review and receipt.
- The four requirements are control prerequisites (`Kind: CONTROL_PREREQUISITE`); they are never enabled as journeys, only referenced, and each carries one acceptance criterion.
- Existing code that must be retired or proved harmless: `apps/portal/public/service-worker.js`, `apps/portal/public/sw-cleanup.js`, `apps/portal/src/lib/offline/*` (queue-manager, offline-replay, indexedDB), and the Flutter offline modules under `apps/flutter/lib/core/offline/`. This feature does not rewrite them; it fixes the boundary they must satisfy.
- Marketing has no authenticated offline data requirement (CLAUDE.md rule 6); whether it ships any service worker at all is an OWNER-UX-001 decision (an asset-only worker is an allowed alternative).
- Catalogue operation ids are assigned by LB-09; anchors use register ids until then.

## Edge Cases

- A user signs in on a shared device after another principal: stores are keyed to principal, tenant and school and purged on sign-out; the second principal never sees the first one's draft.
- Storage quota exhausted or the browser clears site data mid-draft: the draft is lost visibly (the UI already said "this device only"); no half-written store is trusted.
- A signed private file URL is opened from a cached page: it is never added to a cache or replay inventory and expires on its own.
- A service worker from an older build is still installed: the retirement worker unregisters it, clears caches and stays for at least the longest session lifetime plus 30 days (LB-18).
- A route is moved under a cached path prefix (marketing path collides with an app route): the worker matches exact content-addressed asset URLs, not prefixes.
- The device is rooted/jailbroken, or the user is a minor on a shared phone: native custody follows feature 26; this feature adds no weaker path.
- Settlement result arrives while the app is offline: the result is read after reconnect from the authenticated backend; push or provider acceptance is never treated as read or settled.
- A profile later admits a second native journey: the new journey needs its own admission; the first journey's admission does not extend.

## Success Criteria

- **SC-001**: Marketing: 0 authenticated or tenant-bearing responses in any marketing cache after the incidental-URL test; every cached entry is content-addressed and in the approved manifest (AC-001 marketing).
- **SC-002**: Portal: 0 business-data rows in IndexedDB, localStorage and Cache Storage for a workflow with no custody approval; the one approved draft is labelled local and 0 general mutations replay after reconnect.
- **SC-003**: PWA: the cache and replay inventories list only the admitted journey's stores; 0 private signed URLs and 0 unrelated routes appear.
- **SC-004**: Native: the set of offline-enabled routes equals the set of admitted operations exactly; the unadmitted settlement operation is absent in both online and offline modes.
- **SC-005**: All 4 acceptance entries bound to this feature (one Gherkin scenario per distinct AC id) have an executable anchor in each of the four implementation tasks D2-D5 and a `SPEC-CASE requirement-trace` row in D1; `features/anchors/BPA-OFFLINE-BOUNDARIES.json` and `check_specs.py` agree row for row.
- **SC-006**: No claim of enablement, availability or release-readiness is made by this feature; its Release Status section is the only statement of profile standing, and it is derived from `FIRST_SCHOOL_PORTAL_V1` and the owner decisions of 2026-10-07.

---

## Data Ownership & Isolation

Offline stores are not a second authorization boundary: every replayed intent is re-authorized by NestJS against the current principal, tenant, school and resource predicates.

| Rule | Requirement |
|---|---|
| **Store key** | Each local store is keyed by principal, tenant, leaf school and journey id; a different principal never reads it. |
| **Scope at replay** | Replay re-checks current capability, relationship, scope and profile generation at the server; a revoked or narrowed authority denies replay and moves work to visible attention. |
| **Custody class** | Which data classes may be held locally is an owner/legal decision per journey; absence of an approval means no local storage. |
| **Roles** | Role names grant nothing; rank never lets a user enable an offline surface. |
| **Operator** | The platform operator holds no school-content capability and cannot read any device-held store. |
| **Delegation ceiling** | No grantor can delegate an offline operation outside the school's admitted profile. |

---

## Key Entities

- **Surface boundary**: per-surface rule naming the only resources and intents that may be retained offline.
- **Asset manifest (marketing)**: content-addressed list of public versioned assets.
- **Custody approval (portal)**: reviewed record that one workflow may hold one data class as a local draft or read projection.
- **Journey partition (PWA)**: journey id with its stores, projection/intent types, retention and purge rule.
- **Admitted native operation**: catalogue operation with exact profile evidence for offline use.
- **Allowlisted operation record**: generated record type queued for replay; never an arbitrary request.
- **Cache / replay inventory**: machine-readable list of everything a surface currently retains or can replay.

---

## API Requirements

Target operation classes (paths assigned by LB-09; all enabled operations are online in V1).

| Operation class | Current neighbour | Authorization predicate | Notes |
|---|---|---|---|
| Boundary manifest read (per surface and profile) | to be generated from the release profile | authenticated principal; no data | Lists the admitted offline journeys; empty in V1. |
| Offline pack list/create/download | `GET/POST /lms/offline/packs`, `POST /lms/offline/packs/:id/download` | capability + admission + resource predicate | Disabled in V1; paginated at most 100 per page. |
| Preload | `GET /offline/preload` | capability + admission | Only admitted-journey resources. |
| Allowlisted replay | `POST /sync/:table`, `POST /sync/record/:table` | capability + durable idempotency + re-authorization | Rejects any record type not in the generated allowlist; never replays arbitrary HTTP. |
| PWA install record | `POST /lms/pwa/install` | capability + admission | Returns typed unavailable when PWA mode is off. |
| Authenticated responses | every authenticated route | n/a | Must send `Cache-Control: no-store` (and `Vary` as needed) so no shared or service-worker cache keeps them. |

DTOs are class-validator validated; unknown fields are rejected. Errors use the single error envelope (feature 25). Idempotency follows each operation's declared effect cardinality (the PWA install record and pack download are `ZERO_OR_ONE` keyed by `intent_id`). Rate limits apply to all offline endpoints through the existing named throttler tiers (`short`/`medium`/`long` in `backend/src/app.module.ts`) with the sync/offline class and shared-NAT school budget calibrated by LB-34; the values are profile evidence, and a `429` carries `Retry-After` and is never replayed blindly. Authorization denials are logged with operation id and reason class only, never protected identifiers or payloads (CLAUDE.md rule 8).

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

**Marketing (Next.js + MUI):** no offline-specific screen; the offline fallback page shows only public, static text and a "try again" action. States: loading, offline, error.

**Portal (MUI):** with offline disallowed, an explicit offline banner ("You are offline. Nothing is saved on this device."), disabled submit controls with an accessible explanation, and for the one approved draft a persistent "Saved on this device only" chip with a Discard action and a Submit action that is enabled only online. States: loading, empty, error, offline, denied (no custody approval), purged-on-sign-out notice. WCAG 2.2 AA; banner announced politely to assistive technology; no colour-only state.

**PWA fallback:** install prompt only when the profile admits it; per-journey "available offline" badge and storage-used indicator; clear-data control. Absent when PWA mode is off.

**Native (Flutter, Material 3 / Cupertino):** an Offline section listing only admitted operations with their status (ready, queued, needs attention, needs connection); unadmitted operations are absent. A settlement entry (when separately admitted) shows "needs connection" and never "saved". Touch targets at least 48 dp; TalkBack/VoiceOver labels; text scaling; low-end Android memory profile measured.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

- No tenant business table is added by this feature. It adds a control-plane `surface_offline_boundary` projection derived from the release profile: `profile_id`, `surface` (marketing|portal|pwa|native), `journey_id`, `catalogue_operation_id`, `custody_class`, `retention_rule`, `purge_rule`, `effective_from/to`. Closed control-plane class, no `tenant_id`, RLS deny-all for non-service roles, independently reviewed per `INV-AUTHZ-028`.
- Device-side (not Postgres): PWA IndexedDB stores named per journey; Flutter Drift/SQLite tables for allowlisted operation records with `owner_principal`, `tenant_id`, leaf `organization_id` (ADR-006 school scope; not the `schools` profile id), `intent_id`, state (`queued|syncing|conflict|indeterminate|attention`), no raw request bodies or headers, no provider token.
- Migrations only under `supabase/migrations/`; reversible; no hand edits to `supabase/config.toml` or generated Supabase types.

---

## Security, Privacy & Offline

**Threats.** (1) A service worker caches authenticated or tenant data and serves it to the next user. (2) A generic queue replays a stale Bearer-token request. (3) A signed private URL persists in cache. (4) An install enables every offline route. (5) Payment settlement queued offline and presented as done. (6) Shared-device data bleed.

**Controls.** `no-store` on authenticated responses; marketing worker scoped to content-addressed assets; portal queue disabled and purged, retirement worker unregistering old registrations; per-journey stores keyed to principal/tenant/school; allowlisted generated operation records only; purge on sign-out, revocation and profile withdrawal; settlement only online with authoritative reconciliation.

**PII classes.** Learner and staff records are the protected classes; none may be written to a store without a custody approval. Evidence of absence is part of the acceptance tests (inventory dumps).

**Audit events.** Boundary manifest change; queue purge executed; attention state entered; admitted-operation change. No payload content in audit.

**Offline-capable portion.** FIRST_SCHOOL_PORTAL_V1: none. Allowed later only per the four boundaries above and only for allowlisted operations; the portal and PWA never replay a general mutation; native replays allowlisted records and surfaces conflicts instead of overwriting. Recovery point: server-acknowledged writes only; device-held input is lost with the device and the UI says so.

---

## Non-Functional Requirements

**Performance.** Boundary checks are build-time and install-time (manifest comparison) plus a cheap runtime guard; they add no request. Measured budgets (recorded as profile evidence): marketing worker cache under a fixed byte budget declared in the manifest; PWA storage per journey capped and reported to the user; native queue bounded by a profile-declared item/byte limit, after which capture refuses before showing "saved". Cold start and memory are measured on a current, obtainable low-end Android phone on a constrained network (CLAUDE.md rule 7); no number here is a claim.

**Scale.** One school, up to 150 staff devices; queue sizes are per device and bounded.

**Availability / RPO / RTO.** Server RPO per LB-32. Offline stores have no RPO; their loss is surfaced.

**Localisation.** English-only UI in V1; all boundary copy uses keys so later locales add text only.

**Accessibility.** WCAG 2.2 AA for banner, chip and dialogs; native platform guidance.

**Data retention.** Local drafts and queues are purged on sign-out, revocation, profile withdrawal and a profile-declared maximum age; none is kept by default.

---

## Observability & Operations

- **Logs:** client diagnostics are off for the first school (LB-26: browser diagnostics off); backend logs record purge acknowledgements and denied replays with correlation ids, never payloads.
- **Metrics:** `offline_replay_denied_total{reason}`, `offline_queue_attention_total`, `service_worker_registration_total` (should be zero in V1), `authenticated_cacheable_response_total` (should be zero).
- **Alerts:** any authenticated response without `no-store`; any service worker registration seen in V1; replay of a non-allowlisted record type.
- **Runbooks:** "retire a stale service worker", "purge a device queue after revocation", "withdraw an offline journey".
- **Support tooling:** inventory dump commands for QA (cache, IndexedDB, replay) that run locally and never upload content.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Reconciliation | Recovery |
|---|---|---|---|---|
| Network loss on a portal form | `navigator.onLine` plus failed request | Offline banner; nothing saved on device unless approved draft | None needed | Retry online; input lost with the tab, said so |
| Approved draft reconnects | online event | Draft stays local; user presses Submit | One online submission with a new intent id | Discard or submit |
| Stale worker still installed | registration scan on load | Silent unregister and cache clear | n/a | Retirement worker stays through session lifetime + 30 days |
| Duplicate/lost response on allowlisted replay | same `intent_id` | One outcome | Durable idempotency returns same effect set | Status read |
| Revoked access mid-flow | next boundary check | Action removed; replay denied; queue moves to attention | Initiated external effects enter restricted reconciliation | New grant |
| Native settlement attempted offline | operation absent or "needs connection" | No queued settlement | Authoritative reconciliation only | Reconnect and read status |
| Storage exhausted | quota error | Capture refused before "saved" | n/a | Free space; export not offered |

---

## Rollout, Migration & Feature Flags

- **Gating:** each surface boundary is a profile row; V1 ships all four as "nothing retained". Flags: `VITE_ENABLE_PWA=false`, `VITE_ENABLE_OFFLINE_MODE=false` (LB-18); kill-switch is the self-unregistering worker at the old path.
- **Migration order:** (1) ship retirement worker and purge routine; (2) disable queue path; (3) remove stale worker file; (4) add inventory tests; (5) only then consider any positive journey. Expand/contract for the control-plane projection; reversible.
- **Data import:** none.
- **Rollback:** re-enable a flag only with an approved custody record; never re-enable the generic queue.

---

## Dependencies, Risks & Open Questions

**Upstream:** ADR-005 BFF; LB-18 retirement work; feature 26 custody; BPB-API-SYNC allowlist. **Downstream:** any later offline journey (typed offline, tertiary attendance, LMS offline) inherits these four boundaries.

| Risk | Mitigation |
|---|---|
| Old workers keep serving stale code | Retirement worker + load-time purge + test of old-profile registration removal |
| Developers treat "draft" as a mutation queue | Custody approval required per workflow; replay inventory test |
| Install of native app read as enabling everything | Admitted-operation list is the only source; test enumerates routes |
| Incidental URL caches authenticated data | Exact-asset matching; no-store assertions |

**Open questions.** (Each is now answered in "Decisions applied 2026-10-09" at the end of this section, which governs over any older open label or recommended default here; owner-only items stay open.) (0) OPEN, profile approver (PROFILE-R1, 2026-11-06 latest): the numeric budgets this spec refers to (marketing worker byte budget, PWA per-journey storage cap, native queue item/byte limit, retirement-worker purge latency) are profile evidence from measurement on the named low-end Android phone and constrained network (UX_SPEC section 9); recommended default for V1: no budget is needed because nothing is retained, and every later positive journey must record its own measured values before admission. (1) Asset-only marketing worker or none (OWNER-UX-001 q1, owner; recommended default: none, since V1 claims no offline marketing behaviour). (2) Which, if any, portal workflow gets a draft custody approval after V1 (owner/legal, post-launch). (3) Native offline attendance admission evidence cohort (profile, post-launch).

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **O-57-6** (DECIDED). Who anchors the client halves of STATUS-UX, STORAGE-ARCHITECTURE, FOREGROUND-RECOVERY, DOCUMENT-CUSTODY and the service-worker policy BP-BLUEPRINT-0674? **Decided value:** Assign by surface, not by widening feature 57: STATUS-UX client half to feature 41 (UX journeys); STORAGE-ARCHITECTURE, FOREGROUND-RECOVERY and DOCUMENT-CUSTODY native halves to feature 25 (native offline journeys); BP-BLUEPRINT-0674 service-worker policy to feature 27 (offline boundaries). Each owning spec adds the anchors in its next D1 edit; until then those criteria stay unverified and no native profile can cite them.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **OWNER-UX-001-BUDGETS** (DECIDED-PENDING-EVIDENCE). Numeric UX budgets: offline storage/queue/purge budgets (27), native retry/queue/age thresholds (25), native offline envelope values (39), TVET offline bounds (92 Q4), quiz size bounds (O-71-1), numeric performance budgets (40). **Decided value:** No numeric budget is approved now. Provisional targets to measure against: release 1 retains nothing offline, so no storage budget is needed (27); native, when a profile is drafted, at most 500 queued intents per principal per device with the 501st refused visibly, at most 8 automatic attempts with exponential backoff from 5 s capped at 15 min plus full jitter, 72 h to attention, 30 min indeterminate-provider alert (25); TVET at most one plan period of unsynced entries with a hard truthful refusal (92); quiz bounds as stated in feature 71 API Requirements (O-71-1). Values are frozen only from measurement on the named low-end Android phone over the constrained profile (no better than Slow 4G). Evidence that changes it: LB-24 measurements on the purchased device.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-27-2** (DECIDED). Asset-only service worker, portal draft custody, native offline attendance cohort (27, 35 Q3, 40 Q4, 79). **Decided value:** No caching or intercepting service worker; the retirement worker is the only permitted script and caches nothing; no portal draft custody approval in release 1; PWA subset not claimed; the native offline attendance cohort is chosen with the native profile.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

| Layer | What is proved | Anchor home |
|---|---|---|
| Unit (policy helper) | Boundary rules per surface: allowed contents tables, "no custody approval means no storage", unadmitted native operation absent | D2 `graph-offline-boundaries-policy-helper.spec.ts` |
| Integration | Backend allowlist rejects non-generated record types; authenticated responses are `no-store`; PWA install record refused when PWA mode is off | D3 `offline.controller.spec.ts`, `sync-record.controller.spec.ts`, `offline-preload.service.spec.ts`, `sync-offline-authz.spec.ts` |
| Contract | OpenAPI lists no offline operation outside the profile; replay record types equal the generated allowlist | D3 + `sync-generated-contract.integration.spec.ts` (shared with other features, not claimed here) |
| End-to-end (Playwright, chromium) | Marketing cache holds only manifest assets; PWA inventory contains only the admitted journey; old-profile service worker removed within one visit | D4 `service-worker-boundary.spec.ts`, `pwa-offline-boundary.spec.ts`; D5 `pwa-offline-boundary.spec.ts` |
| Component (Vitest) | Portal draft chip, offline banner, purge on sign-out | D4 `portal-offline-custody.test.ts` |
| Device (Flutter) | Offline route list equals admitted operations on a low-end Android device; airplane-mode attendance queues; settlement absent | D4 `native_offline_boundary_test.dart`; D5 `native_offline_boundary_test.dart` (integration_test) |

**Gates:** canonical backend verification `run` then `check`; `bash scripts/ci-local-gates.sh` (tsc gate); coverage 99/99/99/81; `openapi-freshness`; semgrep ratchet; god-file caps; the portal service-worker proof gate already in CI (`pwa-critical-precache.check.ts` stays for a profile that enables PWA, and is replaced by the "no service worker registers" proof for V1); Flutter: `FLUTTER_SUPPRESS_ANALYTICS=true flutter test` and the integration lane on a device.

**Mutation proof** for each boundary: re-enable the cache/queue path, watch the inventory test fail, restore.

---

## DevSecOps & Supply Chain

**STRIDE.** Spoofing: cached page served as another user (store keyed to principal, purge on sign-out). Tampering: injected replay record (allowlist + server re-authorization). Repudiation: purge and attention events audited. Information disclosure: authenticated response cached or signed URL persisted (`no-store`, exact-asset matching, inventory tests). Denial of service: unbounded cache/queue (declared byte and item budgets). Elevation: install enabling routes (admitted-operation list is the only source).

**OWASP mapping.** ASVS V3 session management and V8 data protection (client storage), V14 configuration; API2 broken authentication (no bearer in stored headers), API5 function-level authorization, API9 inventory. Mobile: OWASP MASVS-STORAGE (no sensitive data in plain stores) and MASVS-AUTH.

**Tooling.** Semgrep rules: no `caches.put`/`localStorage.setItem` of business data outside an approved custody module; no `Request` replay with `Authorization`; ratchet may not grow. Secrets: none stored on device except through the platform secure adapter owned by feature 26. Dependencies: no new service-worker library (an asset-only worker, if used, is hand-written and tiny); any proposed Workbox-style dependency needs licence, maintenance and CVE review. SBOM unchanged. Least privilege: service role is not used by any client path.

---

## Code Quality & Consistency

Layering follows controller -> service -> helper with DTOs (class-validator) and the shared error envelope. Reuse and extend, do not duplicate: `apps/portal/src/lib/offline/*` is retired or reduced, not copied; `apps/portal/e2e/offline-service-worker-policy.ts` and `pwa-critical-precache.check.ts` are reused as the proof harness; `apps/flutter/lib/core/offline/*` (sync_enqueue, sync_owner_scope, offline_error) are reused; backend `offline/` and `sync/` modules keep their structure. Names: `*.helper.ts`, `*.service.ts`; Flutter files snake_case. Caps: portal file at most 300 lines, Flutter lib 200, services 200, controllers 150. Generated code untouched. Consistency: boundary vocabulary (`surface`, `journey`, `custody_class`) identical in features 25, 26, 28 and BPB-API-SYNC.

---

## UX Content, Design System & Accessibility

Web: MUI v7 `Alert`, `Chip` ("Saved on this device only"), `Snackbar` (polite live region) styled with the existing theme tokens through `sx`; native: Material 3 `Banner`/`Chip`, Cupertino equivalents on iOS. Information architecture: offline status is a global, non-modal banner; drafts show where they live (form header), not in a hidden menu. Copy examples: "You are offline. Nothing is saved on this device." / "Saved on this device only. Submit when you are online." / "Needs a connection to finish." Errors say what to do. Localisation keys and logical (start/end) layout for RTL readiness. Responsive and low-bandwidth: no offline assets beyond the manifest; the banner has no images. WCAG 2.2 AA: banner announced politely, focus not stolen; keyboard-operable Discard/Submit; 4.5:1 contrast; 48 dp targets; tested with axe (Playwright), screen reader passes (NVDA, TalkBack) and Flutter semantics tests.

---

## Compliance & Data Governance

**Data classes at risk locally:** learner records, staff records, attendance, grades, finance, signed file URLs (all personal or confidential); none may be stored without a custody approval. **Minimisation:** drafts hold only fields of that form; no files; no tokens. **Lawful basis / consent:** local storage of personal data on a user's device is a processing step that the LB-08 matrix must name for any later offline journey; none is approved in V1. **Retention / deletion:** purge on sign-out, revocation, profile withdrawal and a declared maximum age; deletion cannot be claimed for bytes the user exported. **Subject access / export:** device-held drafts are not a system of record; the server record answers access requests. **Cross-border:** device storage follows the user; no cloud sync of stores. **Processor obligations:** no new processor. **Audit trail:** boundary changes and purges recorded (no content). Links: LB-08 legal matrix, LB-18, LB-26 (browser diagnostics off).

---

## Documentation & Support

Update `docs/architecture/OFFLINE_SYNC.md` and `guardrails/SURFACE_GUARDRAILS.md` with the four boundary tables; Swagger decorators on touched endpoints and regenerated OpenAPI; runbooks "retire a stale service worker", "purge a device queue after revocation", "withdraw an offline journey"; teacher/administrator guide section "What works offline" stating plainly that in the first release nothing does; release notes list the retirement of the old service worker and portal queue; support script for "my draft disappeared" (explains local-only drafts and purge on sign-out); QA guide for the inventory dump tests.

---

## Blueprint Reconciliation

BLUEPRINT.md 11.1 (Surface and journey envelope) rows at lines 2394-2398 are the source of the four requirements; all four candidates are `ACCEPTED` future specifications whose canonical Blueprint approval still awaits the captured independent review.

### Source spans

| Candidate | BLUEPRINT.md lines | Section | Owning requirement | Reviewed outcome | Disposition |
|---|---|---|---|---|---|
| `BP-CAND-0304` | 2394-2394 | 11. Offline & Degraded Operation > 11.1 Surface and journey envelope > Independent proof | `BP-MARKETING-OFFLINE-BOUNDARY-001` | Marketing offline retention contains only public versioned assets. | ACCEPTED |
| `BP-CAND-0305` | 2395-2395 | 11. Offline & Degraded Operation > 11.1 Surface and journey envelope > Independent proof | `BP-PORTAL-OFFLINE-BOUNDARY-001` | Portal offline behavior is an explicitly approved limited projection or draft. | ACCEPTED |
| `BP-CAND-0306` | 2396-2396 | 11. Offline & Degraded Operation > 11.1 Surface and journey envelope > Independent proof | `BP-PWA-OFFLINE-BOUNDARY-001` | PWA offline support is supplemental and partitioned by approved journey. | ACCEPTED |
| `BP-CAND-0307` | 2397-2398 | 11. Offline & Degraded Operation > 11.1 Surface and journey envelope > Independent proof | `BP-NATIVE-OFFLINE-BOUNDARY-001` | Native offline support activates only proven daily operations. | ACCEPTED |

### Contradictions and resolutions

| # | BLUEPRINT.md / source statement | Conflicts with | Resolution | Status |
|---|---|---|---|---|
| C1 | BLUEPRINT.md 11.1 portal row: "optional, explicitly approved read projections or retained drafts" | LB-18 and FIRST_SCHOOL_PORTAL_V1 section 6: portal is online-only; queue disabled and purged | Blueprint row is the ceiling for a later profile; V1 enables none. Retained drafts need a per-workflow custody approval | Resolved (LB-18, J-C23) |
| C2 | BLUEPRINT.md 11.1 PWA row: supplemental IndexedDB support | Profile section 6: PWA mode off, no service worker | Same: ceiling, not V1 behavior | Resolved (LB-18) |
| C3 | BLUEPRINT.md 11.1 Flutter row: offline-first for named daily journeys | FIRST_SCHOOL_PORTAL_V1 section 4: native not part of the profile; attendance runs in the portal online-only | Offline-first applies only after a native profile admits a journey | Resolved (OWNER-UX-001-Q2, LB-06-F16) |
| C4 | CLAUDE.md surface table routes daily attendance to the native app | Owner decision: attendance in the portal, online-only, for this cohort | Interim portal exception recorded; native stays the target surface and its offline admission is post-launch | Resolved (OWNER-UX-001-Q2) |
| C5 | Repo state: `apps/portal/public/service-worker.js` and `src/lib/offline/queue-manager.ts` replay requests with provider Bearer tokens | ADR-005 and CLAUDE.md rule 3/6: no provider token in browser JavaScript; never queue arbitrary HTTP mutations | Retire per LB-18 before activation; this feature adds the inventory proof | OPEN until implemented (decision LB-18) |
| C6 | Declared graph write paths for this package are `backend/src/offline/**` and `backend/src/sync/**` only | Marketing, portal, Playwright, Vitest, Dart and device tests are outside them, and so are `supabase/migrations` and `backend/prisma/schema.prisma` (needed for the `surface_offline_boundary` projection), `backend/openapi.json` and `packages/*` (regenerated clients), `apps/portal/public/service-worker.js` and `apps/portal/src/lib/offline/*` (the LB-18 retirement) | Declared `new_paths` for those anchors; catalogue boundary amendment | ADDRESSED IN CANDIDATE (candidate catalogue rebind on `feature/catalogue-rebind-2026-10-09`, effective only once installed with graph package 1d: D4 and D5 name Playwright, Vitest, Dart and device cases, which the backend-only recipe cannot execute, so both are declared `CANONICAL-MULTISURFACE-V1` and own the marketing, portal and Flutter test files and their subjects as their own write paths; schema, migration and OpenAPI paths are on D3; owner: engineering lead) |
| C7 | AC (native): unadmitted payment-settlement is unavailable online and offline | Flutter has `lib/features/payments` code today; profile has no payment provider (section 8) | Surface stays dark: operation absent by profile, not by build flag alone | Resolved (profile section 8); implementation check OPEN (decision LB-18; profile section 8) |

---

## Acceptance Criteria (Gherkin)

### US-27.1 — Marketing retains only public, content-addressed assets

#### Scenario: BP-MARKETING-OFFLINE-BOUNDARY-AC-001: A marketing service worker may retain approved content-addressed public assets but cannot cache

*   **Given** the marketing site with an approved manifest of content-addressed public assets and its service worker installed
*   **When** a visitor loads public pages and then reaches an authenticated or tenant-bearing URL through an incidental link
*   **Then** Cache Storage holds approved content-addressed public assets and nothing else
*   **And** no authenticated response and no tenant data is cached, and a repeat offline visit serves only public assets
*   **And** the outcome is recorded against `BP-MARKETING-OFFLINE-BOUNDARY-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: Authenticated response reached through an incidental URL is never cached (`BP-MARKETING-OFFLINE-BOUNDARY-AC-001`)

*   **Given** a marketing page link that redirects to an authenticated portal URL
*   **When** the visitor follows it while the marketing service worker is active
*   **Then** the response carries `no-store`, is not written to Cache Storage and is not served from cache on a repeat visit
*   **And** the inventory dump lists only manifest assets

---

### US-27.2 — Portal persists business data only under an approved custody class

#### Scenario: BP-PORTAL-OFFLINE-BOUNDARY-AC-001: A portal workflow without a custody approval cannot persist business data

*   **Given** a portal workflow with no custody approval and a second workflow with one approved draft class
*   **When** the network is lost and the user enters data in both, then the connection returns
*   **Then** the first workflow persists no business data in any browser store
*   **And** the approved draft is visibly labelled as saved on this device only
*   **And** after reconnect the draft is not submitted and no general mutation is replayed; submission is a new online action
*   **And** the outcome is recorded against `BP-PORTAL-OFFLINE-BOUNDARY-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: Sign-out and revocation purge the approved draft (`BP-PORTAL-OFFLINE-BOUNDARY-AC-001`)

*   **Given** one approved local draft for principal A
*   **When** principal A signs out, or A's relationship is revoked from another session
*   **Then** the draft store is purged at the next boundary and principal B on the same browser sees nothing of it
*   **And** a retirement worker removes any old-profile registration within one visit and the purge routine runs on load

#### Scenario: Retired generic queue cannot replay a Bearer request (`BP-PORTAL-OFFLINE-BOUNDARY-AC-001`)

*   **Given** a browser profile that still holds entries from the old generic queue
*   **When** the portal loads after the LB-18 release
*   **Then** the entries are purged from IndexedDB without being sent and no request is replayed with a provider token
*   **And** no business data is written to IndexedDB or localStorage by a workflow without a custody approval

---

### US-27.3 — PWA fallback keeps only the approved projection or intent per journey

#### Scenario: BP-PWA-OFFLINE-BOUNDARY-AC-001: An admitted PWA journey retains only its approved IndexedDB projection/intent

*   **Given** a profile that admits one PWA journey with a declared IndexedDB projection or intent type
*   **When** the journey is used offline and the user earlier opened unrelated routes and a signed private file URL
*   **Then** only the admitted journey's projection or intent is retained in IndexedDB
*   **And** unrelated routes and signed private URLs are absent from the cache inventory and from the replay inventory
*   **And** the outcome is recorded against `BP-PWA-OFFLINE-BOUNDARY-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: PWA mode off registers no service worker (`BP-PWA-OFFLINE-BOUNDARY-AC-001`)

*   **Given** FIRST_SCHOOL_PORTAL_V1 with PWA mode off
*   **When** a fresh browser profile loads the portal, and separately an old-profile registration exists
*   **Then** a fresh profile registers no service worker and the old registration is removed within one visit
*   **And** Cache Storage and IndexedDB hold no business data

---

### US-27.4 — Native offline support activates only proven daily operations

#### Scenario: BP-NATIVE-OFFLINE-BOUNDARY-AC-001: Flutter installation cannot enable every offline route

*   **Given** a native install on a profile whose exact evidence proves attendance capture and commit offline and admits no payment settlement
*   **When** the app is installed and used in airplane mode
*   **Then** attendance works offline and queues an allowlisted operation record
*   **And** installing the app enables no other offline route
*   **And** the unadmitted payment-settlement operation is unavailable both online and offline
*   **And** a separately admitted settlement operation requires connectivity and authoritative reconciliation, and installing Flutter activates neither it nor any other unadmitted offline journey
*   **And** the outcome is recorded against `BP-NATIVE-OFFLINE-BOUNDARY-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: Settlement result read only after authoritative reconciliation (`BP-NATIVE-OFFLINE-BOUNDARY-AC-001`)

*   **Given** a separately admitted settlement operation and a device that went offline after initiation
*   **When** the device reconnects and a push or provider acceptance arrives first
*   **Then** the screen shows "pending reconciliation" until the authenticated read proves settled, returned or indeterminate
*   **And** push, interface-online and provider acceptance never stand in for reachability, read or settlement

---

## Test Coverage Map

One row per `ac_map` entry of every graph task; the same rows, in the same order, are in `features/anchors/BPA-OFFLINE-BOUNDARIES.json`. D1 rows are specification traces; D2-D5 rows are executable. Anchors whose file is not in the task's declared write paths are listed under `new_paths` in the anchors file and in the open items of this feature.

| Scenario | Task | Requirement | AC | Executable anchor |
|---|---|---|---|---|
| BP-MARKETING-OFFLINE-BOUNDARY-AC-001: A marketing service worker may retain approved content-addressed public assets but cannot cache | D1 | `BP-MARKETING-OFFLINE-BOUNDARY-001` | `BP-MARKETING-OFFLINE-BOUNDARY-AC-001` | `SPEC-CASE requirement-trace` |
| BP-NATIVE-OFFLINE-BOUNDARY-AC-001: Flutter installation cannot enable every offline route | D1 | `BP-NATIVE-OFFLINE-BOUNDARY-001` | `BP-NATIVE-OFFLINE-BOUNDARY-AC-001` | `SPEC-CASE requirement-trace` |
| BP-PORTAL-OFFLINE-BOUNDARY-AC-001: A portal workflow without a custody approval cannot persist business data | D1 | `BP-PORTAL-OFFLINE-BOUNDARY-001` | `BP-PORTAL-OFFLINE-BOUNDARY-AC-001` | `SPEC-CASE requirement-trace` |
| BP-PWA-OFFLINE-BOUNDARY-AC-001: An admitted PWA journey retains only its approved IndexedDB projection/intent | D1 | `BP-PWA-OFFLINE-BOUNDARY-001` | `BP-PWA-OFFLINE-BOUNDARY-AC-001` | `SPEC-CASE requirement-trace` |
| BP-MARKETING-OFFLINE-BOUNDARY-AC-001: A marketing service worker may retain approved content-addressed public assets but cannot cache | D2 | `BP-MARKETING-OFFLINE-BOUNDARY-001` | `BP-MARKETING-OFFLINE-BOUNDARY-AC-001` | `JEST-CASE backend/src/common/graph-offline-boundaries-policy-helper.spec.ts::policy: BP-MARKETING-OFFLINE-BOUNDARY-AC-001: A marketing service worker may retain approved content-addressed public assets but cannot cache` |
| BP-NATIVE-OFFLINE-BOUNDARY-AC-001: Flutter installation cannot enable every offline route | D2 | `BP-NATIVE-OFFLINE-BOUNDARY-001` | `BP-NATIVE-OFFLINE-BOUNDARY-AC-001` | `JEST-CASE backend/src/common/graph-offline-boundaries-policy-helper.spec.ts::policy: BP-NATIVE-OFFLINE-BOUNDARY-AC-001: Flutter installation cannot enable every offline route` |
| BP-PORTAL-OFFLINE-BOUNDARY-AC-001: A portal workflow without a custody approval cannot persist business data | D2 | `BP-PORTAL-OFFLINE-BOUNDARY-001` | `BP-PORTAL-OFFLINE-BOUNDARY-AC-001` | `JEST-CASE backend/src/common/graph-offline-boundaries-policy-helper.spec.ts::policy: BP-PORTAL-OFFLINE-BOUNDARY-AC-001: A portal workflow without a custody approval cannot persist business data` |
| BP-PWA-OFFLINE-BOUNDARY-AC-001: An admitted PWA journey retains only its approved IndexedDB projection/intent | D2 | `BP-PWA-OFFLINE-BOUNDARY-001` | `BP-PWA-OFFLINE-BOUNDARY-AC-001` | `JEST-CASE backend/src/common/graph-offline-boundaries-policy-helper.spec.ts::policy: BP-PWA-OFFLINE-BOUNDARY-AC-001: An admitted PWA journey retains only its approved IndexedDB projection/intent` |
| BP-MARKETING-OFFLINE-BOUNDARY-AC-001: A marketing service worker may retain approved content-addressed public assets but cannot cache | D3 | `BP-MARKETING-OFFLINE-BOUNDARY-001` | `BP-MARKETING-OFFLINE-BOUNDARY-AC-001` | `JEST-CASE backend/src/offline/offline.controller.spec.ts::primitive: BP-MARKETING-OFFLINE-BOUNDARY-AC-001: A marketing service worker may retain approved content-addressed public assets but cannot cache` |
| BP-NATIVE-OFFLINE-BOUNDARY-AC-001: Flutter installation cannot enable every offline route | D3 | `BP-NATIVE-OFFLINE-BOUNDARY-001` | `BP-NATIVE-OFFLINE-BOUNDARY-AC-001` | `JEST-CASE backend/src/sync/sync-offline-authz.spec.ts::primitive: BP-NATIVE-OFFLINE-BOUNDARY-AC-001: Flutter installation cannot enable every offline route` |
| BP-PORTAL-OFFLINE-BOUNDARY-AC-001: A portal workflow without a custody approval cannot persist business data | D3 | `BP-PORTAL-OFFLINE-BOUNDARY-001` | `BP-PORTAL-OFFLINE-BOUNDARY-AC-001` | `JEST-CASE backend/src/sync/sync-record.controller.spec.ts::primitive: BP-PORTAL-OFFLINE-BOUNDARY-AC-001: A portal workflow without a custody approval cannot persist business data` |
| BP-PWA-OFFLINE-BOUNDARY-AC-001: An admitted PWA journey retains only its approved IndexedDB projection/intent | D3 | `BP-PWA-OFFLINE-BOUNDARY-001` | `BP-PWA-OFFLINE-BOUNDARY-AC-001` | `JEST-CASE backend/src/offline/offline-preload.service.spec.ts::primitive: BP-PWA-OFFLINE-BOUNDARY-AC-001: An admitted PWA journey retains only its approved IndexedDB projection/intent` |
| BP-MARKETING-OFFLINE-BOUNDARY-AC-001: A marketing service worker may retain approved content-addressed public assets but cannot cache | D4 | `BP-MARKETING-OFFLINE-BOUNDARY-001` | `BP-MARKETING-OFFLINE-BOUNDARY-AC-001` | `PLAYWRIGHT-CASE apps/marketing/e2e/service-worker-boundary.spec.ts::chromium::journey: BP-MARKETING-OFFLINE-BOUNDARY-AC-001: A marketing service worker may retain approved content-addressed public assets but cannot cache` |
| BP-NATIVE-OFFLINE-BOUNDARY-AC-001: Flutter installation cannot enable every offline route | D4 | `BP-NATIVE-OFFLINE-BOUNDARY-001` | `BP-NATIVE-OFFLINE-BOUNDARY-AC-001` | `DART-CASE apps/flutter/test/core/offline/native_offline_boundary_test.dart::journey: BP-NATIVE-OFFLINE-BOUNDARY-AC-001: Flutter installation cannot enable every offline route` |
| BP-PORTAL-OFFLINE-BOUNDARY-AC-001: A portal workflow without a custody approval cannot persist business data | D4 | `BP-PORTAL-OFFLINE-BOUNDARY-001` | `BP-PORTAL-OFFLINE-BOUNDARY-AC-001` | `VITEST-CASE apps/portal/src/tests/lib/offline/portal-offline-custody.test.ts::journey: BP-PORTAL-OFFLINE-BOUNDARY-AC-001: A portal workflow without a custody approval cannot persist business data` |
| BP-PWA-OFFLINE-BOUNDARY-AC-001: An admitted PWA journey retains only its approved IndexedDB projection/intent | D4 | `BP-PWA-OFFLINE-BOUNDARY-001` | `BP-PWA-OFFLINE-BOUNDARY-AC-001` | `PLAYWRIGHT-CASE apps/portal/e2e/pwa-offline-boundary.spec.ts::chromium::journey: BP-PWA-OFFLINE-BOUNDARY-AC-001: An admitted PWA journey retains only its approved IndexedDB projection/intent` |
| BP-MARKETING-OFFLINE-BOUNDARY-AC-001: A marketing service worker may retain approved content-addressed public assets but cannot cache | D5 | `BP-MARKETING-OFFLINE-BOUNDARY-001` | `BP-MARKETING-OFFLINE-BOUNDARY-AC-001` | `JEST-CASE backend/src/common/graph-offline-boundaries-acceptance.spec.ts::acceptance: BP-MARKETING-OFFLINE-BOUNDARY-AC-001: A marketing service worker may retain approved content-addressed public assets but cannot cache` |
| BP-NATIVE-OFFLINE-BOUNDARY-AC-001: Flutter installation cannot enable every offline route | D5 | `BP-NATIVE-OFFLINE-BOUNDARY-001` | `BP-NATIVE-OFFLINE-BOUNDARY-AC-001` | `DEVICE-CASE apps/flutter/integration_test/native_offline_boundary_test.dart::acceptance: BP-NATIVE-OFFLINE-BOUNDARY-AC-001: Flutter installation cannot enable every offline route` |
| BP-PORTAL-OFFLINE-BOUNDARY-AC-001: A portal workflow without a custody approval cannot persist business data | D5 | `BP-PORTAL-OFFLINE-BOUNDARY-001` | `BP-PORTAL-OFFLINE-BOUNDARY-AC-001` | `JEST-CASE backend/src/common/graph-offline-boundaries-acceptance.spec.ts::acceptance: BP-PORTAL-OFFLINE-BOUNDARY-AC-001: A portal workflow without a custody approval cannot persist business data` |
| BP-PWA-OFFLINE-BOUNDARY-AC-001: An admitted PWA journey retains only its approved IndexedDB projection/intent | D5 | `BP-PWA-OFFLINE-BOUNDARY-001` | `BP-PWA-OFFLINE-BOUNDARY-AC-001` | `PLAYWRIGHT-CASE apps/portal/e2e/pwa-offline-boundary.spec.ts::chromium::acceptance: BP-PWA-OFFLINE-BOUNDARY-AC-001: An admitted PWA journey retains only its approved IndexedDB projection/intent` |

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file and its anchors file):

```text
Implement Feature 27 from @features/feature-27-offline-boundaries.md on branch `feature/27-offline-boundaries`.

Use @features/anchors/BPA-OFFLINE-BOUNDARIES.json as the executable contract: every row is a test to create or extend, in the named file, with exactly the quoted case name. New files are declared under `new_paths`.
Order: policy helper (D2) -> backend allowlist/no-store/replay primitives (D3) -> marketing, portal, PWA and Flutter journey checks (D4) -> acceptance incl. device lane (D5).
Retire, do not extend, the generic portal queue and the stale service worker (LB-18). Never queue arbitrary HTTP mutations; never call Supabase business APIs from clients.
Regenerate OpenAPI and client projections only via the pinned scripts; run the canonical backend verification then its `check`; for Flutter set FLUTTER_SUPPRESS_ANALYTICS=true.
Do not implement behavior not in this spec.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPA-OFFLINE-BOUNDARIES.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPA-OFFLINE-BOUNDARIES`: `backend/src/offline/offline-boundaries.controller.ts`, `backend/src/offline/offline-boundaries.helper.ts`, `backend/src/offline/dto/offline-boundaries.dto.ts`
- `PRODUCT-D4-BPA-OFFLINE-BOUNDARIES`: `apps/flutter/lib/core/offline/native_offline_boundary.dart`, `apps/portal/src/lib/offline/portal-offline-custody.ts`

---

## Definition of Done

- [ ] every anchor in `features/anchors/BPA-OFFLINE-BOUNDARIES.json` implemented and passing in its canonical check (D2 helper spec, D3 primitives, D4 journeys, D5 acceptance); no anchor weakened to pass
- [ ] migrations applied and reversible; OpenAPI + generated TypeScript and Dart clients regenerated through the pinned scripts and the whole diff reviewed
- [ ] isolation / authorization negative tests pass (two tenants, two sibling leaves, separately constructed authorized and forbidden actors)
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] inventory dump tests (Cache Storage, IndexedDB, localStorage, replay list) show exactly the allowed contents for each surface, with a mutation proof for each boundary
- [ ] stale service worker and generic portal queue retired; old-profile registration is removed within one visit (LB-18 evidence)
- [ ] native offline-route list equals the admitted operation list; settlement operation absent online and offline
- [ ] write-path reconciliation (Blueprint Reconciliation C6, including migrations, schema, OpenAPI, generated clients and the LB-18 portal files) recorded in the task catalogue before D3 starts, or the affected anchors stay labelled as placement

---

## Out of Scope

- Positive offline journeys for portal, PWA or native (typed offline, LMS offline, tertiary attendance capture): features [BPA-TYPED-OFFLINE](feature-39-typed-offline.md), [BPB-LMS-OFFLINE-EXPERIENCE](feature-69-lms-offline-experience.md), [BPB-TERTIARY-ATTENDANCE-CAPTURE](feature-85-tertiary-attendance-capture.md).
- Conflict, repair, intent and pull semantics: [BPB-API-SYNC](feature-57-api-sync.md).
- Error envelope and attention states: feature 25 [BPA-NATIVE-OFFLINE-JOURNEYS](feature-25-native-offline-journeys.md).
- Country-profile bounding of offline operations: feature 28 [BPA-OFFLINE-RECOVERY](feature-28-offline-recovery.md).
- Native credential custody, push wake and event-feed catch-up: feature 26 [BPA-NATIVE-SESSION-CUSTODY](feature-26-native-session-custody.md).
- Payment provider settlement itself: [BPA-FINANCE-COLLECTION](feature-19-finance-collection.md).
- Whether marketing ships a service worker at all (owner decision OWNER-UX-001).

---

## Release Status

| Row | Standing in FIRST_SCHOOL_PORTAL_V1 | Evidence |
|---|---|---|
| `BP-MARKETING-OFFLINE-BOUNDARY-001`, `BP-PORTAL-OFFLINE-BOUNDARY-001`, `BP-PWA-OFFLINE-BOUNDARY-001`, `BP-NATIVE-OFFLINE-BOUNDARY-001` | Full-scope control prerequisites (register profile FULL_SCOPE_PROPOSAL_UNAPPROVED), not in lists A, B or C or the profile's control list; their V1 content is "nothing retained", stated by profile section 6 | Profile section 6; LB-18; register |
| `BP-OFFLINE-PRELOAD-001`, `BP-OFFLINE-INTENT-001`, `BP-OFFLINE-PULL-001`, `BP-OFFLINE-SEND-001`, `BP-OFFLINE-CONFLICT-001`, `BP-OFFLINE-REPAIR-001` | Disabled (list C) | Profile section 3C |
| Native app, PWA mode, portal write queue | Not in profile / off / disabled and purged | Profile sections 4 and 6; LB-18 |

**Waiting on owner decisions:** marketing service worker (OWNER-UX-001 q1); signed profile receipts (LB-05); ADR-007 envelope. **Post-launch:** every positive offline journey, each with its own admission, evidence cohort and receipt.

### Register standing of each bound requirement

Generated from `PRODUCT_REQUIREMENT_REGISTER.csv` and `FIRST_SCHOOL_PORTAL_V1.md` (sections 3A, 3B, 3C and the control-prerequisite list); the register disposition `APPROVED_REQUIREMENT` is a preparer's label, not approval.

| Requirement | Kind | Register profile | FIRST_SCHOOL_PORTAL_V1 standing |
|---|---|---|---|
| `BP-MARKETING-OFFLINE-BOUNDARY-001` | CONTROL_PREREQUISITE | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in lists A, B or C: full-scope row, disabled |
| `BP-NATIVE-OFFLINE-BOUNDARY-001` | CONTROL_PREREQUISITE | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in lists A, B or C: full-scope row, disabled |
| `BP-PORTAL-OFFLINE-BOUNDARY-001` | CONTROL_PREREQUISITE | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in lists A, B or C: full-scope row, disabled |
| `BP-PWA-OFFLINE-BOUNDARY-001` | CONTROL_PREREQUISITE | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in lists A, B or C: full-scope row, disabled |

**Activation blockers from the register (generated).** 4 of the 4 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? This section answers it for this feature without claiming any state the evidence does not yet support.

### 1. Specification integrity

Evidence: PRODUCT_SPEC criteria `BP-MARKETING/PORTAL/PWA/NATIVE-OFFLINE-BOUNDARY-AC-001`; BLUEPRINT.md 11.1 rows (`BP-CAND-0304..0307`, ACCEPTED); CLAUDE.md rule 6 and the surface table; owner decisions LB-18 (online-only, retire queue and stale worker), J-C23 (retirement-worker test wording), OWNER-UX-001 q1/q2; FIRST_SCHOOL_PORTAL_V1 sections 4 and 6; the observed repo state (`service-worker.js`, `queue-manager.ts` replaying Bearer tokens). The criteria are purely about what is retained, so the correct expression is an inventory of allowed contents per surface.

**Falsifiers (evidence that would prove this specification wrong):**

- An inventory dump after the incidental-URL, sign-out or shared-device tests still contains an authenticated response, a business-data row, a private signed URL or another principal's draft.
- The owner decides a first-release journey needs a portal draft or PWA support (then the per-workflow custody approval and journey partition must be specified before release; this spec treats them as post-launch).
- Installing the native app enables any route not in the admitted-operation list (the enumeration test fails).
- An old-profile service worker survives more than one visit (the retirement design is wrong).

### 2. Implementation conformance

Chain, kept whole for every one of the 4 acceptance entries: requirement (FR list) -> acceptance criterion (Gherkin scenario) -> decision (owner decisions and ADRs in Related and Blueprint Reconciliation) -> implementation boundary (graph tasks `PRODUCT-D2..D5-BPA-OFFLINE-BOUNDARIES` and the write paths in the anchors file) -> independent evidence (the anchor named in the Test Coverage Map, with a revert/restore mutation proof) -> production signal (Observability & Operations) -> recovery control (Failure Modes & Recovery and Rollout). The two fresh-process exact-repeat zeros required for code convergence are taken against the unchanged, content-addressed anchor set `features/anchors/BPA-OFFLINE-BOUNDARIES.json`; learning may change this contract only before the zero anchor.

Detection: `authenticated_cacheable_response_total` and `service_worker_registration_total` must be zero in V1; replay of a non-allowlisted record type alerts. Containment: self-unregistering worker, purge routine on load, profile flag off, server-side allowlist rejection. Reversal: re-enable a surface only with an approved custody record and a new profile row; never re-enable the generic queue.

### 3. Completion path

| State | What makes it true for this feature |
|---|---|
| IMPLEMENTED | Retirement worker, purge routine, no-store headers, allowlist rejection and the four inventory tests are merged; stale worker file removed. |
| VERIFIED | All 16 anchors (4 requirements x D2-D5, incl. Playwright, Vitest, Dart and device cases) pass with revert/restore proofs and the Flutter lane run with FLUTTER_SUPPRESS_ANALYTICS=true on a low-end Android device. |
| CODE-CONVERGED | Engineering-graph `next` reports no open node for the feature. The INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H; anchor set `features/anchors/BPA-OFFLINE-BOUNDARIES.json`; no weakened or deleted anchor. |
| RELEASE-READY | LB-18 evidence attached to the release receipt (fresh profile registers no worker; old registration removed within one visit; no business data in IndexedDB or localStorage). |
| PRODUCTION-COMPLETE | Through the controlled-release observation window (S3 to S3+28 days, OWNER_DECISIONS_2026-10-07 schedule) the deployed first-school artifact shows zero service-worker registrations and zero cacheable authenticated responses; support has handled "my draft disappeared" with the documented answer. |

**Owned follow-ups (nothing here may be FIXED-NOT-LIVE without a named owner action):**

- Owner: decide asset-only marketing worker or none (OWNER-UX-001 q1).
- Release lane: ship the retirement worker at the old path and keep it through the longest session lifetime plus 30 days (LB-18).
- Owner/legal: any future portal draft or PWA journey requires a named custody approval (post-launch).
- Engineering lead: install the candidate catalogue rebind on `feature/catalogue-rebind-2026-10-09`, effective only once installed with graph package 1d, which declares D4/D5 `CANONICAL-MULTISURFACE-V1` with the portal/marketing/Flutter test files inside their own write paths.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

## PROVISIONAL 2026-12-29: offline boundary writer (J166)

- **FR-012** (PROVISIONAL): A platform operator holding a live grant, with second factor, MAY add a `surface_offline_boundary` row, list rows (100 at most) and end an open row once; a changed rule is a new row. The compiled release profile still bounds every read.

### J166 published offline versions (PROVISIONAL 2026-12-30, CTO defaults)

A boundary row is one **version**. It is published while its window is open and withdrawn once `effective_to` has passed. No new table and no migration: FR-012's row is the version (PROVISIONAL).

- **FR-013** (PROVISIONAL): The operations a version may name are a closed server list, deny by default. The list holds one operation, `attendance.capture.commit` (native). Money, permission, publication and erasure operations can never be named. Surface, journey, custody class, retention rule and purge rule come from the list; the operator types none of them.
- **FR-014** (PROVISIONAL): At most one open version per operation. Publication takes effect at the server time of the request. Withdrawal ends every open version of that operation at the server time of the request; a caller never chooses the time.
- **FR-015** (PROVISIONAL): A queued offline record of an operation the compiled release profile lets a device queue (FR-003) also needs a published version naming that operation. This rule only refuses; a row never admits anything by itself. The refusal is `RELEASE.OPERATION.DISABLED`, under which the native client keeps the record for a person (quarantine, never dropped). Today the rule covers `attendance_records.upsert` (`attendance.capture.commit`), and it reads nothing while the profile admits no queued operation. Grade, security-round and delete intents keep their feature-57 admission. A withdrawn version also leaves the offline boundary manifest at once, so no new offline work starts.
- **FR-016** (PROVISIONAL): The platform routes require a live platform-operator grant and a second factor, refuse a support session, and are listed in the release catalogue on no release list, citing the pending requirement `BP-OFFLINE-VERSION-001` (criterion `BP-OFFLINE-VERSION-AC-001`). Publication and withdrawal each write one control-plane audit fact in the same transaction.

**Retention periods (PROVISIONAL, FOR COUNSEL):** a queued attendance record is kept on the device until the server acknowledges it, at most 7 days before it needs a person; it is purged only after acknowledgement; a withdrawn version quarantines it and never drops it. Counsel confirms the period before any profile admits the operation.

| Id | Criterion | Test |
|----|-----------|------|
| AC-J166-1 | Only a listed operation can be published; money, permission, publication and erasure ids are refused; typed custody or retention fields are refused | `backend/src/offline/offline-boundary-admin.route.spec.ts` |
| AC-J166-2 | Publication fixes the row server-side; a second open version of an operation is refused | same |
| AC-J166-3 | Withdrawal takes effect at once and ends every open version | same |
| AC-J166-4 | No grant, a school-scoped grant and a support session are refused on all four routes; publish and withdraw audit | same |
| AC-J166-5 | Under an admitting profile a queued record with no published version is refused with `RELEASE.OPERATION.DISABLED`; a published one goes on to the existing checks; a withdrawn row leaves the manifest at once | `backend/src/sync/offline-published-version.spec.ts` |
| AC-J166-6 | Release rows exist, cite the pending id, sit on no release list and are refused in a release-restricted runtime | `backend/src/release-catalogue/fragments/offline-boundary.entries.spec.ts` |
| AC-J166-7 | The operator screen is reached from the menu, publishes from a list and withdraws | `apps/portal/src/pages/platform/offline-boundaries/OfflineBoundariesPage.test.tsx` |
