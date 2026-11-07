# Feature: LMS Forum Model: scoped forums, versioned topics and replies

**Feature ID:** 68
**BrightPath feature:** BPB-LMS-FORUM-MODEL
**Branch pattern:** `feature/68-lms-forum-model`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Course and class forums exist as exactly-anchored, non-active-by-default records whose topics and replies are versioned, safely rendered rich text with attributable transitions, so that no forum is unscoped or silently live and no counter, title or stored markup can grant access or run code
**Graph tasks:** PRODUCT-D1-BPB-LMS-FORUM-MODEL (spec) · PRODUCT-D2..D5-BPB-LMS-FORUM-MODEL (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): no cross-feature edge; always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): BPA-ACADEMIC-STRUCTURE and BPA-LEARNER-MEMBERSHIP (course offering, class, enrolment relationships); BPA-COMMUNICATION-MODERATION (moderation and safeguarding primitives); BPA-PRINCIPAL-CAPABILITIES (capability checks)
**Related:** PRODUCT_SPEC BP-BLUEPRINT-0650, 0651, 0652 (each with its -AC-001); BLUEPRINT.md §23 spans BP-SPAN-1111, 1113, 1115; ADR-006, ADR-007; LB-08; siblings BPB-LMS-DISCUSSION-UNLOCKING (operations), BPB-LMS-CONTENT

---

## User Stories

### US-68.1: Create a forum on one exact anchor in a non-active state
**As a** teacher or lecturer with a current staff assignment  
**I want to** create a forum anchored to exactly one course offering or class in my school that stays an undiscoverable draft until an authorized review and publication activates it  
**So that** a created forum is never live by accident and optional anchors can never yield unscoped or cross-school access

**Priority:** P1  
**Independent test:** Create a forum and read it back as a participant: it is not discoverable; only the review and publish transitions activate it; suspend, close, supersede and correct each keep actor, reason, base version and time  
**Acceptance scenarios:** see ### US-68.1 under Acceptance Criteria

### US-68.2: Version topics safely and moderate them by capability
**As a** author and moderator  
**I want to** topics to be versioned rich text that renders safely, with pin/unpin and lock/unlock as attributable transitions and counters kept as bounded telemetry  
**So that** spoofed authorship, hostile markup or a view count can never grant access or execute content

**Priority:** P1  
**Independent test:** Create a topic whose body contains script markup and a spoofed audience claim; it renders inert and the audience derives from the current relationship; a view count never opens a hidden topic  
**Acceptance scenarios:** see ### US-68.2 under Acceptance Criteria

### US-68.3: Endorse answers and reveal safeguarding only by distinct capability
**As a** academic contributor and safeguarding lead  
**I want to** replies and endorsed answers to have distinct moderation, safeguarding and appeal states with their own capabilities  
**So that** a teacher title can never endorse an answer or reveal a safeguarding report

**Priority:** P1  
**Independent test:** Try to endorse an answer and to open a safeguarding report with only a teacher title; both are denied until the distinct capability and protected partition are used  
**Acceptance scenarios:** see ### US-68.3 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-BLUEPRINT-0650-001; atomic requirement; BP-BLUEPRINT-0650-AC-001): A forum MUST be published through exactly one scoped anchor (a course offering or a class) and an initial non-active lifecycle. Creation alone MUST NOT activate it: only a current authorized review/publication transition may. Suspend, close, supersede and correct MUST preserve actor, authority, base version, reason and authoritative time, and an invalid or replayed transition MUST return a refusal or the existing outcome without exposing draft or withdrawn content. Optional anchors MUST NOT yield unscoped access.
- **FR-002** (BP-BLUEPRINT-0651-001; atomic requirement; BP-BLUEPRINT-0651-AC-001): A topic MUST be versioned rich text that is safely parsed and rendered, and its author, audience and relationship version MUST be bound at creation. Pin/unpin and lock/unlock MUST be attributable transitions requiring a current scoped capability, not mutable Booleans. View and reply counters MUST remain bounded telemetry and MUST NOT grant content access; a spoofed author audience MUST NOT confer access.
- **FR-003** (BP-BLUEPRINT-0652-001; control prerequisite; BP-BLUEPRINT-0652-AC-001): Replies and endorsed answers MUST have distinct moderation, safeguarding and appeal states. A teacher title MUST NOT endorse an answer or reveal a safeguarding report; each requires its distinct current capability and the protected evidence partition. Blocking, deletion/retention, safeguarding, harassment/abuse and appeal behaviors MUST be approved before activation.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0650-001`, `BP-BLUEPRINT-0651-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-BLUEPRINT-0652-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- Existing code: baseline tables `discussion_forums` (anchor columns `course_id`, `subject_id`, `class_id` all nullable; mutable `is_locked`; no lifecycle), `forum_topics`, `forum_posts`, `forum_replies`; `lms-forums.service.ts` uses raw `$queryRaw`; these tables are created by the baseline migration and are not modelled in `schema.prisma`. There is no draft state, review/publish transition, rich-text safety pipeline, moderation state or endorsement. This feature specifies the target and does not claim current conformance.
- Baseline evidence that is partial only: `lms-library-authorization-boundary.spec.ts` ("r123-000427 binds assignment, material, and forum creates to the referenced class school").
- Rich text is stored as a structured, schema-validated document (not raw HTML) and rendered by an allowlist renderer; the exact allowlist and size/depth bounds are profile values this spec does not invent.
- Behaviors that the Blueprint says "must be approved before activation" (blocking, deletion/retention, safeguarding, harassment/abuse, appeal) stay disabled until LB-08 and the school policy approve them; this feature builds the states, not the policy values.
- Transition operations themselves (report, quarantine, block, escalate, correct, appeal, pin, lock, endorse) are owned by BPB-LMS-DISCUSSION-UNLOCKING; this feature owns the records and invariants they act on.
- Backend queries bypass RLS: every query has tenant, leaf-school, forum, topic and audience predicates.
- Anchor test names that do not exist yet are contract names defined by the Test Coverage Map.

## Edge Cases

- Forum anchored to a class that is later archived: the forum becomes read-only through a transition; history stays.
- Two staff create a forum with the same name concurrently: both succeed as distinct drafts (name is not unique authority); publication is per forum.
- Draft forum referenced by a topic id guess: 404, never a draft leak.
- Topic body of exactly the maximum size is accepted; one byte over is refused; nesting beyond the depth bound is refused.
- Right-to-left, emoji and mixed-script titles render safely and sort stably.
- Pin attempted on a locked topic: policy states whether allowed; the transition is refused with a typed error when not.
- Replay of a lock request: existing outcome returned; no duplicate transition.
- Counter overflow or inflated view counts by a script: counters are clamped to the declared bound and rate-limited; they never feed any authorization or completion decision.
- Reply to a deleted/retention-purged parent: refused with a typed error; lineage placeholder shown.
- Endorsed answer whose author loses the class relationship: endorsement stays as history; the projection follows the current-audience rule.
- Disabled operation (profile lists none of these rows): the single registered disabled-operation response (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4) before any domain read; no side effect and no existence leak.

## Success Criteria

- **SC-001**: Every Gherkin scenario has at least one automated test at the anchor named in the Test Coverage Map before merge.
- **SC-002**: No forum can exist active without a recorded publish transition; creation always yields a draft (invariant test over all creation paths).
- **SC-003**: A corpus of at least 50 hostile rich-text payloads (script, handler attributes, protocol links, nested and oversized structures) renders with zero executable output.
- **SC-004**: No authorization code path reads a view or reply counter, an author-claimed audience or a role title (static check plus negative tests).
- **SC-005**: 100 percent of lifecycle and pin/lock transitions record actor, authority version, base version, reason and authoritative time.
- **SC-006**: Signals `forum_scope_denied`, `content_quarantined` and `moderation_transition_denied` carry opaque identifiers only.

---

## Data Ownership & Isolation

| Rule | Requirement |
|------|-------------|
| **Anchor scope** | Exactly one course offering or class; the forum's tenant and leaf school are re-derived from the anchor and compared to the caller's grant (ADR-006). |
| **Discoverability** | Only an active forum is listed, and only to its current audience; drafts are visible to the author and holders of the review capability. |
| **Topic author** | Stored with the audience relationship version at creation; later reads recompute the current relationship; the stored version is provenance, not authority. |
| **Moderation capabilities** | Pin, lock, endorse, report-review and safeguarding-read are distinct capabilities; none follows from a title. |
| **Protected partitions** | Safeguarding and moderation evidence live outside the forum rows with their own RLS and capability. |
| **Cross-scope** | Foreign tenant/school/forum answers 404. |
| **Counters** | Derived telemetry; excluded from every authorization predicate. |

---

## Key Entities

- **Forum**: anchored container with name, optional description and a versioned lifecycle (draft, reviewed, active, suspended, closed, superseded).
- **Forum lifecycle transition**: review, publish, suspend, close, supersede or correct with provenance.
- **Topic**: versioned rich-text discussion starter with author, audience relationship version and moderation transitions.
- **Reply**: versioned rich-text answer bound to a topic version and parent reply.
- **Endorsed-answer transition**: optional attributable endorsement or revocation of a reply version.
- **Moderation/reporting state**: per-contribution state with edit and supersession history.
- **Counters**: derived, bounded telemetry (views, replies).
- **Protected evidence reference**: opaque id into the safeguarding/moderation partition.

---

## API Requirements

NestJS, capability-guarded, class-validator DTOs, Swagger decorators, lists capped at 100, `Idempotency-Key` plus a stable `intent_id` on mutations, disabled operations deny at the server. Only `POST /lms/forums` and `POST /lms/forums/:forumId/posts` exist in `backend/openapi.json` today (verified 2026-10-09); every other row is **proposed** and is added through DTOs, Swagger decorators and a regenerated OpenAPI document.

| Method | Path | Purpose | Notes |
|--------|------|---------|-------|
| `POST` | `/lms/forums` | Create a draft forum | 400 `FORUM_ANCHOR_INVALID` only for a structurally invalid request (no anchor or both anchors); an anchor id that is foreign, cross-school, archived-for-the-caller or nonexistent answers the uniform 404 so the response never confirms that another school's class or offering exists (INV-AUTHZ-025); always yields a draft. |
| `POST` | `/lms/forums/:id/review`, `/publish`, `/suspend`, `/close`, `/supersede`, `/correct` | Lifecycle transitions | Reason and base version required; replay returns the existing outcome; invalid transition 409. |
| `GET` | `/lms/forums` | List active forums for the caller | Draft/withdrawn never returned to participants; `limit` at most 100. |
| `POST` | `/lms/forums/:id/topics` | Create a topic version | Body is a schema-validated rich-text document; author audience from the server. |
| `POST` | `/lms/topics/:id/pin`, `/unpin`, `/lock`, `/unlock` | Topic moderation transitions | Distinct capabilities; attributable. |
| `POST` | `/lms/topics/:id/replies` | Create a reply version | Parent must match topic and school. |
| `POST` | `/lms/replies/:id/endorse`, `/endorse/revoke` | Endorsement transitions | Distinct capability; exact reply version. |
| `GET` | `/lms/topics/:id` | Read a topic | Visibility decided by current relationship and moderation state; counters returned as telemetry only. |

Existing `POST /lms/forums` and `POST /lms/forums/:forumId/posts` migrate onto these resources; until then they are denied in FIRST_SCHOOL_PORTAL_V1 and may not remain a second write path once the replacing rows are admitted. Error codes: `FORUM_ANCHOR_INVALID`, `FORUM_NOT_ACTIVE`, `TOPIC_LOCKED`, `CAPABILITY_REQUIRED` (working labels, registered in `backend/src/common/errors/error-codes.ts` in its `DOMAIN.CATEGORY.SPECIFIC` form before an anchor asserts them). Error bodies never echo content.

**Bounds and rate limits (provisional values per SECURITY_SPEC 1.2; the profile replaces them with measured values).** Rich-text documents are rejected above the profile's size and depth bounds; until the profile sets them the recommended defaults are 64 KiB serialized document, nesting depth 8 and 200 nodes per document (OPEN item below), checked by the DTO before parsing so an oversized body costs no parse work. Counters live in the shared `PostgresThrottlerStorage` and fail closed; over-limit answers `429` with `Retry-After`. Per principal: topic and reply creation `@Throttle({ long: { limit: 10, ttl: 60_000 } })`; lifecycle and moderation transitions `@Throttle({ long: { limit: 20, ttl: 60_000 } })`; reads use the global tiers of `backend/src/app.module.ts`. View-counter increments are deduplicated per principal and topic per 10 minutes, so a script cannot inflate them.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI v7) pages `DiscussionForums` and `ForumDetail`; no native screen is declared.

- **Forum list:** loading skeleton; empty "No forums yet."; error `Alert`; draft forums appear only to authors/reviewers with a "Draft" chip and an activation action when permitted.
- **Topic composer:** rich-text editor limited to the allowlist, with a visible size counter; preview renders through the same safe renderer the readers use.
- **Thread:** pin and lock shown only when the server returns the capability; endorsed answers show a badge naming the version; a revoked endorsement shows nothing.
- **Denied:** neutral state, no existence leak. **Offline:** online-only in release 1; unsaved drafts are lost and the UI says so.
- **Accessibility:** WCAG 2.2 AA; editor toolbar keyboard operable with labels; headings and landmarks; live announcements for lock/pin changes.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Migrations in `supabase/migrations/`, reversible, RLS enabled, `tenant_id` and `organization_id` on every table.

| Table | Key columns and rules |
|-------|----------------------|
| `discussion_forums` (extend) | live table has no `organization_id` and no `course_offering_id`: add both (leaf school required after backfill); CHECK exactly one anchor (`course_offering_id` XOR `class_id`; `course_id` and `subject_id` are not anchors and leave the enabled path); `lifecycle_state` default `draft`; composite FK for school equality; `is_locked` unused on the enabled path. |
| `lms_forum_transitions` | append-only lifecycle events with actor, authority version, base version, reason, authoritative time. |
| `forum_topics`, `forum_replies`, `forum_posts` (legacy) | live `forum_topics` and `forum_replies` have only a nullable `tenant_id` and no `organization_id`; `forum_posts` (written by the live service) has `tenant_id`, no `organization_id` and `attachments JSONB`. They become read-only legacy projections; no enabled path reads their Booleans, counters or attachments. |
| `lms_topic_versions` / `lms_reply_versions` | immutable rich-text documents (jsonb with schema CHECK), author principal, audience relationship version at creation, supersession links. |
| `lms_contribution_transitions` | pin/unpin, lock/unlock, endorse/revoke, moderation states (shared with BPB-LMS-DISCUSSION-UNLOCKING). |
| `lms_topic_counters` | derived bounded counters (views, replies); no FK use in any predicate. |
| protected partition | safeguarding/moderation evidence tables with their own RLS and capability. |

Generic timestamps are server instants and never authority for publication.

---

## Security, Privacy & Offline

- **Threats:** stored XSS in rich text; unscoped or cross-school forums; draft leak by id guessing; counter-based or claim-based access; title-based endorsement or safeguarding disclosure; thread-lineage forgery; forum activation by creation.
- **PII classes:** learner identity (minors), contribution text, moderation reasons, safeguarding evidence (highest).
- **Audit events:** forum created/reviewed/published/suspended/closed/superseded/corrected; topic and reply versions; pin/lock/endorse; denials without payloads; safeguarding reads.
- **Signals and recovery:** `forum_scope_denied`, `content_quarantined`, `moderation_transition_denied`; recovery: quarantine the affected content, retain minimal evidence and route current moderators and appeals without exposing safeguarding records.
- **Offline:** online-only in release 1 (LB-18); a later offline profile may cache only read projections that a custody-aware key can purge; no queued arbitrary mutations.
- **Rendering:** the server stores the parsed document; the portal renders it through one shared allowlist renderer; unknown node types are dropped, not escaped into HTML.

---

## Non-Functional Requirements

- **Performance:** no numeric latency, bundle, memory or battery budget is approved yet (OWNER-UX-001 question 1: thresholds are frozen from measurement, not set in advance). This feature supplies the measurement cases and records the numbers it obtains on the named low-end Android phone (new, at most 3 GB RAM, current Chrome) and on a constrained mobile profile no better than Lighthouse "Slow 4G" (about 1.6 Mbps, 150 ms round trip); any threshold it proposes is a versioned profile value, not a constant in code.
- **Scale and bounds:** every list endpoint paginates with a hard maximum of 100 per page; no unbounded result set; page tokens are opaque and tenant-scoped. Per-school record volumes are measured in the first school, not assumed here.
- **Availability and RPO/RTO:** no new availability promise. Effectful mutations use durable idempotent intents so a retry after a lost response reconciles to the original outcome; the recovery point for committed records follows the platform backup contract and states no tighter figure than the platform evidences. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent.
- **Localisation:** English only in release 1 (OWNER-UX-001); text is externalised so later locales need no code change; dates are school-local with the stored timezone/calendar version; no currency is involved.
- **Accessibility:** WCAG 2.2 AA on every enabled screen; keyboard and screen-reader operable; touch targets at least 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception); text alternatives and captions where media exist.
- **Data retention:** no retention period is invented here. Retention, legal hold and deletion plans come from the counsel-approved matrix (LB-08); this feature only requires that purge executes an approved plan, honors holds and reports completed and excepted copy outcomes.
- **Feature-specific:** topic lists and reply lists page at no more than 100 rows; the rich-text editor must stay usable on the named low-end phone (measured, thresholds frozen from measurement); document size and nesting depth are bounded by profile values.

---

## Observability & Operations

- **Logging:** structured, redacted logs; identifiers are opaque UUIDs; no learner content, answers, names, tokens, capability URLs or provider secrets are logged. Authorization denials are logged without protected identifiers or payloads (CLAUDE.md rule 8).
- **Audit:** every protected mutation writes its audit fact in the same transaction (`BP-AUDIT-ATOMICITY-001`); audit rows are append-only with UPDATE/DELETE revoked.
- **Signals:** the production signals named below are emitted by the server with tenant-safe, low-cardinality dimensions only; each has a named owner and threshold in the runbook before activation (thresholds are profile values, not invented here).
- **Runbook entries:** one entry per signal giving detection, containment, the authorized correction path and the user-visible state; support staff read opaque ids and states only and never see protected evidence without the separate capability.
- **Kill switch:** release admission (ADR-007) disables the operation at the server; the runbook states how to restrict the tenant without deleting records.
- **Metrics:** `forum_scope_denied`, `content_quarantined`, `moderation_transition_denied` (by reason), lifecycle transition counts, renderer-dropped-node counts (to detect hostile input).
- **Alerts:** hostile-payload rejections from one principal above 5 in 10 minutes raise a support ticket, and more than 10 quarantines in one forum within 1 hour notify the moderator role (recommended defaults until the runbook owner sets thresholds before activation; OPEN item below).

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behavior | Reconciliation and recovery |
|---|---|---|---|
| Lost response on forum creation or a transition | idempotent intent replay | action shows as done on reload | replay returns the existing outcome |
| Concurrent lifecycle changes | `base_version` mismatch | 409 with current state | reload and decide again |
| Hostile content submitted | schema/renderer validation | submission refused or rendered inert | quarantine path and `content_quarantined` signal |
| Moderator capability revoked mid-action | authority version check | action denied | another moderator acts; history retained |
| Anchor entity archived | anchor state check | forum becomes read-only by transition | history retained; reopen by authorized transition |
| Safeguarding partition unavailable | read/write error | evidence shown as "unavailable", never as empty | retry; runbook manual route |
| Partial write | transaction rollback | no half-created forum/topic | audit and state in one transaction |
| Counter drift | periodic reconciliation | counters may lag | rebuild from versions; no access impact |

---

## Rollout, Migration & Feature Flags

- **Release-profile gating:** nothing here is reachable until an approved release profile lists the operation and the ADR-007 catalogue assigns its `catalogue_operation_id` (none exists today). In `FIRST_SCHOOL_PORTAL_V1` the rows are not listed, so the routes are absent or deny at the server and the portal shows no navigation to them.
- **Migrations:** expand/contract only. Step 1 adds new tables and nullable columns (expand); step 2 dual-reads old and new on a non-enabled path; step 3 backfills with a resumable, idempotent job that reports counts; step 4 switches the enabled path; step 5 drops legacy columns in a later release after a recorded zero-read period (contract). Every migration has a tested down-path or a documented forward-only reason, and RLS is enabled on every new table.
- **Data import:** no import from an external LMS is in scope; the first school's existing records enter by the typed/pasted route the owner chose (OWNER-FILE-001), not by file upload.
- **Rollback:** removing the operation from the release profile restores the previous behavior; data written under the new tables is retained (never dropped on rollback); mixed-version rollout is proved in the D5 acceptance (old and new readers over the same rows).
- **Feature-specific order:** (1) add lifecycle, transition and version tables; (2) backfill existing forums as `active` only where they are currently visible to learners and record a system transition so nothing disappears unexpectedly, and list forums with invalid anchors for repair; (3) switch creation to draft-first; (4) move rendering to the safe pipeline and re-render stored content; (5) retire `is_locked` and the raw-SQL reads in a later release.

---

## Dependencies, Risks & Open Questions

- **Upstream:** BPA-ACADEMIC-STRUCTURE, BPA-LEARNER-MEMBERSHIP, BPA-COMMUNICATION-MODERATION, BPA-PRINCIPAL-CAPABILITIES.
- **Downstream:** BPB-LMS-DISCUSSION-UNLOCKING (operations over these records), BPB-LMS-ANALYTICS-RECOGNITION, BPB-LMS-OFFLINE-EXPERIENCE.
- **Owner decisions:** LB-08 (safeguarding, retention, privacy), LB-07 (moderation policy), LB-04 (actors), OWNER-UX-001 (device and accessibility).
- **Risks:** (1) legacy forum content is raw `TEXT` that may contain HTML and must be re-parsed; mitigated by a conversion that drops unknown nodes and a diff report. (2) A school may expect forums live immediately; mitigated by the draft-first design and an explicit publish step. (3) Rich-text editor accessibility.
- **Open questions:** (OPEN, decision ids `LB-08` and `DECISION::BP-BLUEPRINT-0652-001`, counsel) blocking, retention and safeguarding handling; (OPEN, decision id `LB-07`) appeal windows; (OPEN, decision id `DECISION::BP-BLUEPRINT-0651-001`, engineering) the exact allowlist of rich-text nodes; (OPEN, same decision id, engineering, before D3) document size, depth and node bounds, recommended default 64 KiB / depth 8 / 200 nodes; (OPEN, OWNER-OPS-001, before activation) hostile-payload and quarantine alert thresholds, recommended default more than 5 rejections per principal in 10 minutes and more than 10 quarantines per forum per hour; (OPEN, release-profile approver via LB-34, before activation) the provisional rate limits in API Requirements.

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-08-RETENTION** (DECIDED-PENDING-EVIDENCE). Retention and legal-hold periods across 40+ specs (audit facts, operational logs, files, messages, tickets, membership history, reading history, visitor/round/incident evidence, archived tenants, events, receipts, job rows, error reports, signals, outbox payloads, consumed-invitation hashes). **Decided value:** Counsel sets every period in the LB-08 matrix; no retention period is defaulted in code (convention 14) and nothing is collected for real before the matrix exists. Provisional planning targets handed to counsel as the brief: platform audit facts and denial facts referencing restricted domains never shorter than the longest case retention the matrix sets (feature 10); visitor entries and round observations 12 months, incident evidence per matrix with legal hold (feature 33); non-financial provider receipts 13 months, financial receipts kept with the financial record they settle (feature 55); job rows 30 days completed and 90 days failed/blocked/cancelled with payloads nulled at completion (feature 95); backend error reports at most 30 days (LB-26, feature 83); event feed: no promised horizon, full resync beyond the watermark (feature 26); tertiary signal/evidence per feature 85 NFR; archived-tenant deletion after confirmed data return within counsel's period, with backup age-out shorter than the deletion promise or purge-on-request (LB-06-F12, LB-08-RIGHTS-INCIDENT). Every implementation reads the period from a versioned policy row and refuses to purge or to promise retention when the row is absent. Evidence that changes it: counsel's signed matrix (draft 2026-11-13, final 2026-11-27).
- **LB-07-VALUES** (DECIDED-PENDING-EVIDENCE). School policy values needed by many specs (README: LB-07 in 8 specs; plus every spec item owned by 'school via LB-07'): assessment moderation/appeal (01), eligibility/recognition (03), admission policy and states (04), safeguarding/placement/handover and clinical protocols (06, 07), emergency authority (09), fee schedule, cash custody, allocation, discounts, due policy (18, 19), promotion/repeat/graduation (22), curriculum, calendar and levels (24), library fines (23), attendance registers/statuses/correction window (31), vehicle safety evidence (38), event holds/waitlists (46), quiet hours (47), alumni fund catalogue (48), asset approval thresholds and accounting fields (58, 59), independent safety reviewer (60), cue reviewer and window (63), review rules (64), late/missing work and text ceiling (65), content categories (66), topic publishers and appeal windows (67, 68), quiz policy and categories (70, 71), timetable values (89). **Decided value:** LB-07 Option A governs: the school's own written policies are encoded as versioned configuration the school signs off; BrightPath invents no policy value. Product-safety defaults that bind until a signed version exists: every dependent operation is disabled (absent); no default-present attendance, no mark-all; no self-approval of grades, no preparer-approver overlap in finance; corrections append with a reason; allocation is an explicit preparer act; no fine, penalty, waitlist, hold, appeal window or category exists until the school supplies it (create is refused, not defaulted); quiz post-deadline saves are not authorised; late/missing treatment is the explicit value 'none'. Dates: assessment policy 2026-11-06 (else the eight grade rows leave the profile), attendance and finance 2026-11-13. Evidence that changes it: the school's signed policy version for that domain.
- **LB-34** (DECIDED-PENDING-EVIDENCE). Rate-limit calibration: every provisional per-operation throttle a spec introduces (04, 08, 24, 28, 29 FR-032, 44, 54, 59, 64, 68, 69 FR-012, 75, 84, 89) plus the live tiers. **Decided value:** Adopt each spec's stated value as the provisional planning value, implemented as a per-route @Throttle override read from configuration, on the shared PostgresThrottlerStorage across Vercel instances, fail-closed on counter-store failure, answering 429 with Retry-After and a neutral body. Live tiers stay short 5/1 s, medium 30/10 s, long 120/60 s. Calibration rule: after the LB-34 staging load run a value may be lowered freely and raised only by a recorded decision citing the measurement; final values are frozen in the release receipt. Named values: alumni writes 20/min per principal and 300/h per tenant (44); payroll 10/10/5 per principal per hour (29); LMS offline preload 10/h and renewals 30/h per principal (69); provider prompts 3 per payer per 10 min, 30 per tenant per min, payouts/mandates 10 per approver per hour (75); barcode lookups 60/min per principal (59). Evidence that changes it: the LB-34 staging load run (150 staff on one address, credential-stuffing test).
- **OPS-ALERTING-THRESHOLDS** (DECIDED-PENDING-EVIDENCE). Alert thresholds and on-call routes introduced by specs (README item 'alert thresholds under OPS-ALERTING-001'): 03, 05, 09, 16, 23, 28, 29, 33, 36, 38, 55, 56, 63, 64, 66, 68, 73, 78, 82, 83, 86, 91, 93, 95, 96. **Decided value:** Adopt each spec's stated recommended default as the provisional threshold, routed through the OPS-ALERTING-001 stack (Checkly plus Pushover default, Better Stack fallback) to the solo on-call owner. Invariant breaches page at a threshold of one and are never tuned away: publication without consent read or public projection without PUBLISHED record (03), double open loan for one copy (23), any job_effect_duplicate_total increment (95), any admission without a capability owner or impersonation row without expires_at (82), any committed audit-write failure (03). Age/ratio alerts start at the spec defaults (for example 09: 1 h/24 h indeterminate, 10 min outbox, 2 school days untriaged; 56: provider-effect indeterminate ticket 15 min, page 4 h, payment-class 1 h; 95: pending > 10 min, 3 lease losses in 1 h, lag > 2x interval; 96: accept failures > 5 per invitation per hour or 3x trailing rate; 82: cross-scope denials > 5x trailing 7-day hourly mean, minimum 20/h; 28: > 20 denials per class in 15 min or 3x median after a generation change; 38: open uncertain handover 10 min; 63: stale cue 5 school days; 91: conflicted component 10 school days as a rule value). Evidence that changes it: alert volume and false-positive rate over staging and the 28-day observation window (only age/ratio thresholds may move; invariant pages stay at one).
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-68-3** (DECIDED). Rich-text node allowlist and document bounds (68). **Decided value:** Minimal allowlist: paragraph, text, bold, italic, ordered and bulleted lists, line break, and link only to registry-approved destinations; unknown nodes are dropped with a diff report on conversion. Bounds 64 KiB, depth 8, 200 nodes, enforced server-side; may be lowered after measurement, raised only by recorded decision.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

- **Test pyramid.** Unit (Jest) at the D2 policy-input boundary (`backend/src/common/graph-lms-forum-model-policy-helper.spec.ts`) and the D3 server primitives (the existing LMS/domain specs named in the Test Coverage Map); integration against real PostgreSQL through the canonical backend runner (RLS, CHECK constraints, unique keys, append-only revokes are proved at SQL level, not mocked); contract tests for the OpenAPI document and the generated TypeScript and Dart projections; portal component tests (Vitest) for the named pages where the journey has a screen; end-to-end (Playwright) only for enabled journeys, so release 1 has a disabled-state check, not a journey; device (Flutter integration) is not declared by this feature's tasks; load/performance cases are measurement cases on the named low-end phone and constrained profile (thresholds frozen from measurement); security cases cover IDOR, cross-tenant and cross-school access, capability-denied, replay and stale-version.
- **Anchor discipline.** D1 is `SPEC-CASE requirement-trace`; D2 anchors live in the policy-helper spec; D3 anchors extend existing specs under a top-level `BPB-LMS-FORUM-MODEL D3 server primitives` describe; D4 anchors prove the joined journey; D5 anchors live in `backend/src/common/graph-lms-forum-model-acceptance.spec.ts` and cover adverse cases, mutation and mixed-version recovery. A case is never skipped, todo, duplicated or substituted.
- **Mutation proof.** For each clause, revert the guarded behavior, watch the named anchor fail, restore, watch it pass (INV-VERIFY); record the proof in the round entry.
- **Coverage and static gates.** Backend coverage gate 99/99/99/81 (lines/statements/functions/branches); `tsc` build gate (ts-jest is transpile-only, so type errors are caught only by the gate); lint zero; god-file caps (services 200, controllers 150, portal 300, specs exempt); semgrep invariants ratchet (`.semgrep-baseline` may not grow); `openapi-freshness` (regenerate `backend/openapi.json` with `npm run swagger:export`).
- **Canonical battery.** `docker info` first (a dead daemon gives a false green), then `node scripts/canonical-backend-verification.mjs run`, then `check` immediately before reporting; `bash scripts/ci-local-gates.sh` for the fast mirror; portal `pnpm --filter @brightpath/portal test`.
- **Feature-specific cases.** A hostile rich-text corpus (at least 50 payloads) run through the parser and the renderer in backend and portal suites; an invariant test that every creation path yields a draft; a draft-leak test by id guessing; a static check that no predicate reads counters, claimed audiences or titles.

---

## DevSecOps & Supply Chain

- **STRIDE per operation.**

| Threat | Operation | Mitigation |
|---|---|---|
| Spoofing | create topic, endorse | author from the principal; claimed audiences ignored |
| Tampering | topic and reply versions | immutable versions; supersession links; transitions append-only |
| Repudiation | lifecycle and moderation | actor, authority, base version, reason and time on every transition |
| Information disclosure | list, read | drafts hidden; 404-not-403; safe renderer; protected evidence partition |
| Denial of service | create, read | size and depth bounds, throttles, bounded counters |
| Elevation of privilege | activate, pin, lock, endorse | creation never activates; distinct capabilities; title is not authority |

- **OWASP API Top 10 (2023) mapping.** API1 object-level authorization: explicit tenant, school and resource predicates plus 404-not-403; API2 broken authentication: ADR-005 BFF session, no browser provider token; API3 object property level: DTO allowlists and response projections that omit protected partitions; API4 resource consumption: pagination at most 100, body-size bounds, rate limits per principal; API5 function-level authorization: one catalogue operation per effect (ADR-007); API6 sensitive business flows: idempotent intents and race tests; API7 SSRF: no server-side fetch of user-supplied URLs; API8 misconfiguration: Helmet headers, no wildcard CORS; API9 inventory: OpenAPI regenerated and diffed; API10 unsafe consumption: provider callbacks authenticated and reconciled.
- **Feature-specific.** API3: reads project only permitted fields (no moderator or safeguarding detail); API4: payload size/depth limits on rich text.
- **SAST/DAST.** Add the feature's invariants to `.claude/semgrep/brightpath-invariants.yml` (not to one-off scripts) and keep the ratchet non-increasing; the authenticated DAST profile covers the enabled routes only, and disabled routes are asserted to deny.
- **Rules to add.** Flag `dangerouslySetInnerHTML` and raw HTML rendering of forum content in the portal, flag `$queryRaw` forum reads lacking `tenant_id`, and flag any lifecycle write that sets `active` outside the publish transition.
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
- **Reuse.** Share the rich-text pipeline and transition engine with BPB-LMS-DISCUSSION-UNLOCKING; extend `lms-forums.*`; keep renderer and parser in separate helper files.

---

## UX Content, Design System & Accessibility

- **Design system.** MUI v7 only on web: theme tokens for colour, spacing and typography, `sx`/`styled()` for styling, no Tailwind in new code; native uses Material 3 / Cupertino and is not declared by this feature.
- **Information architecture.** LMS screens live under the portal's role-scoped areas; navigation entries render only when the server returns the capability; a disabled operation has no entry and a direct URL shows a neutral "not available" state.
- **Copy and microcopy.** Plain language; every error says what happened and what to do next, never blames the user, never echoes submitted content and never confirms that a hidden object exists. English only in release 1 (OWNER-UX-001); strings are externalised for later locales; no hard-coded date formats (school-local dates and times with the school's timezone).
- **Localisation and RTL readiness.** Logical CSS properties (`marginInlineStart`), no text baked into images, expansion room for longer translations, bidirectional text isolated in user content.
- **Responsive and low bandwidth.** Mobile-first layouts, no layout shift on the named low-end phone, content-hashed long-cache assets (no service worker business caching in release 1), media opt-in with a data-cost note, no auto-playing media.
- **WCAG 2.2 AA checks and how they are tested.** Keyboard-only walkthrough of each enabled screen; screen-reader names and roles via component tests (`getByRole`) and the existing `apps/portal/e2e/accessibility.spec.ts` pattern for enabled routes; contrast against theme tokens; touch targets at least 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception); focus management after dialogs; error summaries with programmatic focus; no timing traps (an authoritative timer always has an accessible announcement and an accommodation route).
- **Copy examples.** "Draft. Only you and reviewers can see this forum." "Publish forum" requires a confirmation that names the audience. Hostile markup is shown as plain text, never executed. The editor exposes only allowed formatting.

---

## Compliance & Data Governance

- **Data classes and minimisation.** Collect only what each operation needs; the classes touched are listed in Security, Privacy & Offline. Learner records are education records of children and receive the strictest handling; analytics and telemetry are minimised, bounded and never carry content.
- **Lawful basis and consent.** The school is the controller and BrightPath the processor for school content; lawful basis, consent and notice wording are counsel decisions under LB-08. This spec claims none; features that need consent (recording, SMS, guardian access) stay disabled until it is recorded.
- **Retention and deletion.** No retention period is invented here. Deletion and purge execute an approved plan (LB-08), honor legal holds, keep immutable evidence the plan requires, and report completed and excepted copy outcomes; backups age out under the platform backup contract.
- **Subject access, correction and export.** Release 1 handles rights requests manually through the school (`BP-RIGHTS-*` rows are list B, handled by runbook); this feature keeps its records addressable by subject through opaque ids so a later rights operation can find them.
- **Cross-border transfer.** None is claimed. The first school's country is the only supported country (`BP-COUNTRY-PROFILE-EVIDENCE-001`); hosting and subprocessors (Vercel, Supabase, Resend) are listed in the LB-08 matrix; any provider listed in this spec as a candidate is not a subprocessor until enabled.
- **Processor obligations.** Subprocessor changes go through the LB-08 register; provider credentials are custodied per environment; the incident runbook names the notification route.
- **Audit trail.** Append-only audit facts with actor, authority, reason and authoritative time for every protected mutation; denials are logged without protected identifiers; audit export stays disabled in release 1 (`BP-AUDIT-EXPORT-001` is list C).
- **Feature data classes.** Contribution text by minors, endorsement and moderation records, safeguarding evidence. Minimise counters; no per-user view tracking beyond a bounded aggregate.

---

## Documentation & Support

- **API documentation.** Swagger decorators on every endpoint with error codes and examples that contain no real data; `backend/openapi.json` regenerated; the TypeScript and Dart projections regenerated through the pinned scripts.
- **Living references.** Update `docs/architecture/ROUTE_CLASSIFICATION.md` (routes and surface ownership), `docs/architecture/RBAC.md` (capabilities introduced), `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` (any new clause, written before or with its fix) and `scripts/masterpiece/state.json` (round record with `spec_clauses`).
- **Guides.** Teacher/administrator guides for the enabled screens are written only when a profile enables them; release 1 ships none for this feature and states "not available in this release".
- **Runbooks.** One entry per production signal listed in Observability & Operations, including the non-recall boundary for delivered bytes and the manual route when a provider or store is unavailable.
- **Release notes and training.** Dated release-note entries per manifest revision state exactly what is and is not enabled; staff training material is deferred to the enabling profile.
- **Support routes.** Support reads opaque ids and states only; escalation to the owner role for safeguarding or legal matters follows the incident runbook (LB-08).
- **Feature docs.** Forum lifecycle explainer (draft, review, active, suspended, closed), rich-text allowlist reference and the moderator capability list.

---

## Blueprint Reconciliation

BLUEPRINT.md section 23.2 (`discussion_forums`, `forum_topics`, `forum_replies`) holds the three spans behind this feature. They are reconciled as the three ACCEPTED candidates below (`BLUEPRINT_RECONCILIATION.json`, all NORMATIVE, `owner_decision` null). The related Discussion Forum Workflow (section 23.3) is reconciled in feature 67. Canonical Blueprint admission (`INV-VERIFY-056`) is still pending, so nothing here is canonically admitted.

The spans are already consistent with PRODUCT_SPEC: span 1111 requires a delivery-anchor constraint and a default non-active draft, span 1113 says pin/lock are "not ambient mutable booleans" and that counts are not authorization facts, and span 1115 says an instructor title alone is not endorsement authority. The conflicts below are therefore between those statements and the live schema or code, the spans' own deferrals, or the release profile.

| Candidate | Reviewed outcome | Blueprint spans | Disposition | Requirement in this feature |
|---|---|---|---|---|
| BP-CAND-0650 | Publish forums through one exact delivery anchor and non-active initial lifecycle. | BP-SPAN-1111 (BLUEPRINT.md L6265-6298, 23.2 LMS Database Tables / discussion_forums) | ACCEPTED | `BP-BLUEPRINT-0650-001` |
| BP-CAND-0651 | Version rich-text topics and capability-scoped moderation without treating counters as authority. | BP-SPAN-1113 (BLUEPRINT.md L6307-6336, 23.2 LMS Database Tables / forum_topics) | ACCEPTED | `BP-BLUEPRINT-0651-001` |
| BP-CAND-0652 | Authorize replies and endorsed answers with distinct moderation, safeguarding and appeal states. | BP-SPAN-1115 (BLUEPRINT.md L6345-6370, 23.2 LMS Database Tables / forum_replies) | ACCEPTED | `BP-BLUEPRINT-0652-001` |

### Contradictions and resolutions

| # | BLUEPRINT.md statement / PRODUCT_SPEC position | Conflict with | Resolution | Status |
|---|---|---|---|---|
| 1 | Span 1111 lists `course_offering_id` and `class_id` as "Optional" and requires a delivery-anchor constraint: exactly one scoped course-offering or class anchor in the exact organization. | Live baseline `discussion_forums` has nullable `course_id`, `subject_id` and `class_id`, no `course_offering_id`, no `organization_id` and no CHECK. | The span's constraint governs: add `organization_id` and `course_offering_id`, a CHECK for exactly one anchor and composite school equality; `course_id` and `subject_id` are not forum anchors and leave the enabled path. | RESOLVED (design); implementation pending D3 |
| 2 | Span 1111: versioned lifecycle/publication transitions with a default non-active draft; creation alone cannot activate the forum. | Live `POST /lms/forums` inserts a usable `discussion_forums` row immediately (title, description, `created_by`, `is_locked` Boolean); there is no lifecycle. | Default `draft`; review, publish, suspend, close, supersede and correct are transitions with provenance. | RESOLVED (design); implementation pending D3 |
| 3 | Span 1113: pin/unpin and lock/unlock are authorized operations with provenance, "not ambient mutable booleans"; views/replies are derived, bounded projections, not authorization facts. | Live `forum_topics` carries mutable `is_pinned`, `is_locked`, `is_resolved`, `views_count`, `replies_count` and `tags`; `discussion_forums` and `forum_posts` carry `is_locked` and `is_pinned`. | Booleans leave the enabled path; counters become derived telemetry excluded from every predicate. | RESOLVED (design); implementation pending D3 |
| 4 | Spans 1113 and 1115: content is a "versioned safely parsed/rendered rich-text value". | Live `content` columns are raw `TEXT` and `forum_posts.attachments` is `JSONB`; no sanitising pipeline exists. | Structured, schema-validated document rendered by an allowlist renderer; attachments are disabled in release 1 (OWNER-FILE-001). | RESOLVED (design); implementation pending D3 |
| 5 | Span 1115: a versioned endorsed-answer transition; "instructor title alone is not authority". | Live `forum_replies.is_best_answer` is a mutable Boolean and `likes_count` a counter. | Endorsement is a transition needing a distinct capability; the Boolean leaves the enabled path. | RESOLVED (design); implementation pending D3 |
| 6 | Spans 1113 and 1115 require `tenant_id` and `organization_id` (scoped IDs) plus forum/topic version references. | Live `forum_topics` and `forum_replies` got only a nullable `tenant_id` in a later migration, no table has `organization_id`, and the service writes `forum_posts` rather than topics and replies, so two parallel models exist. | One reconciled model: topics and replies with required tenant and school scope and version references; `forum_posts` becomes a read-only legacy projection backfilled by a resumable job. | RESOLVED (design); implementation pending D3 |
| 7 | Span 1115: blocking, deletion/retention, safeguarding, harassment/abuse and appeal behavior "must be approved before activation". | The approval and its policy values do not exist. | The states are built dormant; no policy value is invented. | OPEN: decision ids `LB-08`, `LB-07` and `DECISION::BP-BLUEPRINT-0652-001` |
| 8 | Forums in the first school. | FIRST_SCHOOL_PORTAL_V1 is staff-only and lists none of these rows. | Dormant in release 1; the server denies. | RESOLVED (recorded) |

---

## Acceptance Criteria (Gherkin)

### US-68.1 — Create a forum on one exact anchor in a non-active state

#### Scenario: Create a forum and immediately read it without publication (BP-BLUEPRINT-0650-AC-001; BP-BLUEPRINT-0650-001)
*   **Given** I created a forum on class 7A with the single valid anchor and the forum is a non-active draft
*   **When** a participant of class 7A lists and reads forums, and I then request activation without the publication capability
*   **Then** the draft forum is undiscoverable to the participant and activation is denied
*   **And** a forum with no anchor, with both a course offering and a class, or with a cross-school anchor is rejected at creation

#### Scenario: Lifecycle transitions keep provenance and replays are idempotent (BP-BLUEPRINT-0650-AC-001, continued)
*   **Given** a published forum exists and I hold the review, publish and moderation capabilities
*   **When** I suspend, close, supersede and correct it with reasons, then replay the suspend request and attempt an invalid transition from the closed state
*   **Then** each transition stores actor, authority, base version, reason and authoritative time
*   **And** the replay returns the existing outcome and the invalid transition is refused
*   **And** no draft or withdrawn content is exposed by either response

---

### US-68.2 — Version topics safely and moderate them by capability

#### Scenario: Spoof a topic author audience or use a view count to grant access (BP-BLUEPRINT-0651-AC-001; BP-BLUEPRINT-0651-001)
*   **Given** a topic exists in a forum whose audience is class 7A and I am not a current member of class 7A
*   **When** I claim a different audience in the request body, or the topic shows a high view count and I request it directly
*   **Then** access is decided by my current relationship and explicit moderation state, not by the claim or the counter
*   **And** hostile versioned rich text (script tags, event handlers, javascript links, deeply nested markup) renders inert and executes nothing
*   **And** pin/unpin and lock/unlock each require a current scoped capability and write an attributable transition
*   **And** view and reply counters stay within their declared bound under the telemetry purpose

---

### US-68.3 — Endorse answers and reveal safeguarding only by distinct capability

#### Scenario: Use a teacher title to endorse an answer or reveal a safeguarding report (BP-BLUEPRINT-0652-AC-001; BP-BLUEPRINT-0652-001)
*   **Given** I hold the teacher role title for the class but not the endorsement capability nor the safeguarding capability
*   **When** I endorse an answer and then request the safeguarding report attached to a reply
*   **Then** both requests are denied with typed errors and no state change
*   **And** with the distinct current capability the endorsement is recorded for the exact reply version, and the safeguarding report is readable only through the protected evidence partition with an audit fact

---

## Test Coverage Map

One row per `ac_map` entry of every graph task; the same rows are in `features/anchors/BPB-LMS-FORUM-MODEL.json`. A case named here that does not exist yet is the contract name the implementer creates (describe + test title); it is not a claim that the case exists today.

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| Create a forum and immediately read it without publication | PRODUCT-D1-BPB-LMS-FORUM-MODEL | BP-BLUEPRINT-0650-001 | BP-BLUEPRINT-0650-AC-001 | `SPEC-CASE requirement-trace` |
| Spoof a topic author audience or use a view count to grant access | PRODUCT-D1-BPB-LMS-FORUM-MODEL | BP-BLUEPRINT-0651-001 | BP-BLUEPRINT-0651-AC-001 | `SPEC-CASE requirement-trace` |
| Use a teacher title to endorse an answer or reveal a safeguarding report | PRODUCT-D1-BPB-LMS-FORUM-MODEL | BP-BLUEPRINT-0652-001 | BP-BLUEPRINT-0652-AC-001 | `SPEC-CASE requirement-trace` |
| Create a forum and immediately read it without publication | PRODUCT-D2-BPB-LMS-FORUM-MODEL | BP-BLUEPRINT-0650-001 | BP-BLUEPRINT-0650-AC-001 | `JEST-CASE backend/src/common/graph-lms-forum-model-policy-helper.spec.ts::graph-lms-forum-model policy helper BP-BLUEPRINT-0650-AC-001: Create a forum and immediately read it without publication` |
| Spoof a topic author audience or use a view count to grant access | PRODUCT-D2-BPB-LMS-FORUM-MODEL | BP-BLUEPRINT-0651-001 | BP-BLUEPRINT-0651-AC-001 | `JEST-CASE backend/src/common/graph-lms-forum-model-policy-helper.spec.ts::graph-lms-forum-model policy helper BP-BLUEPRINT-0651-AC-001: Spoof a topic author audience or use a view count to grant access` |
| Use a teacher title to endorse an answer or reveal a safeguarding report | PRODUCT-D2-BPB-LMS-FORUM-MODEL | BP-BLUEPRINT-0652-001 | BP-BLUEPRINT-0652-AC-001 | `JEST-CASE backend/src/common/graph-lms-forum-model-policy-helper.spec.ts::graph-lms-forum-model policy helper BP-BLUEPRINT-0652-AC-001: Use a teacher title to endorse an answer or reveal a safeguarding report` |
| Create a forum and immediately read it without publication | PRODUCT-D3-BPB-LMS-FORUM-MODEL | BP-BLUEPRINT-0650-001 | BP-BLUEPRINT-0650-AC-001 | `JEST-CASE backend/src/lms/lms-forums.service.spec.ts::BPB-LMS-FORUM-MODEL D3 server primitives BP-BLUEPRINT-0650-AC-001: Create a forum and immediately read it without publication` |
| Spoof a topic author audience or use a view count to grant access | PRODUCT-D3-BPB-LMS-FORUM-MODEL | BP-BLUEPRINT-0651-001 | BP-BLUEPRINT-0651-AC-001 | `JEST-CASE backend/src/lms/lms-forums.service.spec.ts::BPB-LMS-FORUM-MODEL D3 server primitives BP-BLUEPRINT-0651-AC-001: Spoof a topic author audience or use a view count to grant access` |
| Use a teacher title to endorse an answer or reveal a safeguarding report | PRODUCT-D3-BPB-LMS-FORUM-MODEL | BP-BLUEPRINT-0652-001 | BP-BLUEPRINT-0652-AC-001 | `JEST-CASE backend/src/lms/lms-forums.service.spec.ts::BPB-LMS-FORUM-MODEL D3 server primitives BP-BLUEPRINT-0652-AC-001: Use a teacher title to endorse an answer or reveal a safeguarding report` |
| Create a forum and immediately read it without publication | PRODUCT-D4-BPB-LMS-FORUM-MODEL | BP-BLUEPRINT-0650-001 | BP-BLUEPRINT-0650-AC-001 | `VITEST-CASE apps/portal/src/pages/lms/DiscussionForums.test.tsx::BPB-LMS-FORUM-MODEL D4 joined journey BP-BLUEPRINT-0650-AC-001: Create a forum and immediately read it without publication` |
| Spoof a topic author audience or use a view count to grant access | PRODUCT-D4-BPB-LMS-FORUM-MODEL | BP-BLUEPRINT-0651-001 | BP-BLUEPRINT-0651-AC-001 | `VITEST-CASE apps/portal/src/pages/lms/ForumDetail.test.tsx::BPB-LMS-FORUM-MODEL D4 joined journey BP-BLUEPRINT-0651-AC-001: Spoof a topic author audience or use a view count to grant access` |
| Use a teacher title to endorse an answer or reveal a safeguarding report | PRODUCT-D4-BPB-LMS-FORUM-MODEL | BP-BLUEPRINT-0652-001 | BP-BLUEPRINT-0652-AC-001 | `VITEST-CASE apps/portal/src/pages/lms/ForumDetail.test.tsx::BPB-LMS-FORUM-MODEL D4 joined journey BP-BLUEPRINT-0652-AC-001: Use a teacher title to endorse an answer or reveal a safeguarding report` |
| Create a forum and immediately read it without publication | PRODUCT-D5-BPB-LMS-FORUM-MODEL | BP-BLUEPRINT-0650-001 | BP-BLUEPRINT-0650-AC-001 | `JEST-CASE backend/src/common/graph-lms-forum-model-acceptance.spec.ts::graph-lms-forum-model acceptance BP-BLUEPRINT-0650-AC-001: Create a forum and immediately read it without publication` |
| Spoof a topic author audience or use a view count to grant access | PRODUCT-D5-BPB-LMS-FORUM-MODEL | BP-BLUEPRINT-0651-001 | BP-BLUEPRINT-0651-AC-001 | `JEST-CASE backend/src/common/graph-lms-forum-model-acceptance.spec.ts::graph-lms-forum-model acceptance BP-BLUEPRINT-0651-AC-001: Spoof a topic author audience or use a view count to grant access` |
| Use a teacher title to endorse an answer or reveal a safeguarding report | PRODUCT-D5-BPB-LMS-FORUM-MODEL | BP-BLUEPRINT-0652-001 | BP-BLUEPRINT-0652-AC-001 | `JEST-CASE backend/src/common/graph-lms-forum-model-acceptance.spec.ts::graph-lms-forum-model acceptance BP-BLUEPRINT-0652-AC-001: Use a teacher title to endorse an answer or reveal a safeguarding report` |

Anchor sufficiency rule: one anchor proves one AC in full. Where an AC has several sentences, the named test asserts every sentence through the Gherkin scenarios that cite it (including the "continued" scenarios); a test that proves only one half does not satisfy the anchor. Existing specs named in D3/D4 anchors are baseline patterns only, and every anchored case is created or extended with its contract title.

---

## Agent implementation request

Copy when asking the implementing agent to build this feature (`@` this file):

```text
Implement Feature 68 (BPB-LMS-FORUM-MODEL) from @features/feature-68-lms-forum-model.md on branch `feature/68-lms-forum-model`.

Migrate `backend/src/lms/lms-forums.*` and the two portal pages onto the contract. Replace raw SQL with predicated typed queries, build the safe rich-text pipeline once (parse, validate, render) and share it with BPB-LMS-DISCUSSION-UNLOCKING. Put new logic in `-helper.ts`/`-guard.ts` files (services 200, controllers 150, portal 300). Never hand-edit generated clients.

Layer order: D2 policy-input boundary (backend/src/common/graph-lms-forum-model-policy-helper.ts) -> D3 server primitives -> D4 joined journey -> D5 acceptance (backend/src/common/graph-lms-forum-model-acceptance.spec.ts).
Map every Gherkin scenario in the Test Coverage Map to the exact anchor named there; create each named case; run the canonical checks (never skip or todo a case).
Backend verification: docker info first, then node scripts/canonical-backend-verification.mjs run, then check. Portal: pnpm --filter @brightpath/portal test. Regenerate OpenAPI (cd backend && npm run swagger:export) and the TS/Dart client projections only through the pinned generation scripts.
Obey CLAUDE.md: tenant plus school/resource predicate on every backend query, DTO validation on every endpoint, MUI v7 for web, no Supabase business calls from clients, god-file caps (services 200, controllers 150, portal 300).
Every operation stays disabled unless an approved release profile lists it; the first-school profile lists none of this feature (see Release Status).
Do not implement behavior that is not in this spec. If the spec is wrong, stop and report the contradiction with its requirement id.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-LMS-FORUM-MODEL.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPB-LMS-FORUM-MODEL`: `backend/src/lms/lms-forum-model.controller.ts`, `backend/src/lms/lms-forum-model.helper.ts`, `backend/src/lms/dto/lms-forum-model.dto.ts`

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated
- [ ] isolation / authorization negative tests pass
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] a mutation test shows that removing the draft default, the anchor check, the allowlist renderer or the capability check makes the named anchor fail
- [ ] the hostile rich-text corpus is part of the portal and backend test suites
- [ ] no authorization predicate reads counters, claimed audiences or role titles
- [ ] a foreign or cross-school anchor id answers the same 404 as a nonexistent id (existence-oracle test); only a missing or double anchor answers 400
- [ ] rich-text size/depth/node bounds and provisional rate limits are enforced before parsing, with shared fail-closed counters
- [ ] every table this feature adds or extends has `tenant_id` and `organization_id` (backfilled, required) and the legacy `is_pinned`, `is_locked`, `is_resolved`, `is_best_answer` and counter columns are read nowhere on the enabled path

---

## Out of Scope

- Moderation, reply, appeal, retention and sequential unlocking operations: `BPB-LMS-DISCUSSION-UNLOCKING`.
- Direct messages, group chat and announcements: communication features (disabled in release 1).
- Notification delivery (push, SMS, email) for forum activity: provider features.
- LMS analytics on engagement: `BPB-LMS-ANALYTICS-RECOGNITION`.
- Attachments in forum posts (files are disabled in release 1): file features.
- AI summarisation or auto-moderation; polls; reactions; mentions.
- Native Flutter forum screens.
- Policy values for blocking, retention, appeal windows and safeguarding handling (LB-07, LB-08).

---

## Release Status

- **FIRST_SCHOOL_PORTAL_V1 (draft profile):** none of this feature's requirement rows is listed. The profile's 141 pilot-template atomic rows are partitioned 46 proposed ENABLED (draft, unapproved) (list A), 45 owner-decision candidates (list B) and 50 disabled (list C); the 614 `FULL_SCOPE_PROPOSAL_UNAPPROVED` rows, which hold every `BP-BLUEPRINT-06xx` LMS row cited here, stay disabled. The profile cohort is staff only (no learner or guardian access), web portal only, and online-only (LB-18).
- **Waiting on owner decisions:** the rows become candidates only through a later release profile that names its learner and guardian actors (LB-04, LB-08), its file policy (OWNER-FILE-001 option C and the D3-FILE-FORMATS scanner policy) and each provider (OWNER-PROVIDER-001 decided Option A, Resend email only; any other provider needs a reopened decision and a separate profile). The decisions of 2026-10-07 were made under the owner's delegation and are not owner-approved until the owner signs the receipts.
- **Post-launch:** this feature is to be delivered as dormant, non-activating contracts and server primitives (the intended design, not a statement of what exists today; none of it is enabled). Nothing here may be reachable in the first-school build; disabled routes answer the single registered disabled-operation response at the server (today `503 RELEASE_AUTHORITY_UNAVAILABLE`; target `404 RELEASE.OPERATION.DISABLED`, decided O-53-4; `BP-RELEASE-AC-001`) and knowing a URL does not bypass that.
- **Rows in this feature:** `BP-BLUEPRINT-0650`, `0651`, `0652` (full-scope proposal, disabled). Disabled-until: a profile names learner actors, moderation roles and the approved moderation, safeguarding and retention policies.

**Activation blockers from the register (generated).** 3 of the 3 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? For this feature the honest answer is: it produces a VERIFIED, dormant, non-activating implementation; it cannot produce PRODUCTION-COMPLETE for `FIRST_SCHOOL_PORTAL_V1`, because none of its rows is listed there, and this spec does not pretend otherwise.

**1. Specification integrity.** Evidence that this is the correct, current, complete-enough expression of the intended outcome:
- Every requirement and acceptance criterion of the five graph tasks appears in Functional Requirements, the Gherkin section and the Test Coverage Map; `features/check_specs.py` and the anchor file (`features/anchors/BPB-LMS-FORUM-MODEL.json`) prove one anchor per `ac_map` entry per task.
- Each statement traces to its Blueprint span(s) through `docs/architecture/BLUEPRINT_RECONCILIATION.json` (all ACCEPTED, `owner_decision` null) and to the owner decisions and draft profile named under Blueprint Reconciliation; every contradiction there is RESOLVED with its reason or OPEN with an owner.
- Falsifiers (evidence that would prove this specification wrong): an independent LB-06 review that finds an AC outside the feature's intent or a missing AC; a school or counsel decision (LB-04, LB-07, LB-08) that contradicts an assumption stated here; a retained measurement on the named device showing a stated behavior is infeasible; an owner decision that enables a row differently from the Release Status section; a new ADR (for example the module aggregate or the transition engine) that changes a stated boundary. Any of these reopens the spec before the zero anchor.
- **Feature falsifiers.** A requirement for anonymous posting; a decision that forum content is never editable; a rich-text allowlist review that rejects the structured-document approach.

**2. Implementation conformance.** The chain requirement -> AC -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control:

| Requirement | AC | Decision | Implementation boundary | Independent evidence |
|---|---|---|---|---|
| BP-BLUEPRINT-0650-001 | BP-BLUEPRINT-0650-AC-001 | DECISION-e96ab5d3140b62fa7424, DECISION-dd0868a418cb64b237e3 | PRODUCT-D2..D5-BPB-LMS-FORUM-MODEL | BP-CAND-0650; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0651-001 | BP-BLUEPRINT-0651-AC-001 | DECISION-e96ab5d3140b62fa7424, DECISION-dd0868a418cb64b237e3 | PRODUCT-D2..D5-BPB-LMS-FORUM-MODEL | BP-CAND-0651; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0652-001 | BP-BLUEPRINT-0652-AC-001 | DECISION-e96ab5d3140b62fa7424, DECISION-dd0868a418cb64b237e3 | PRODUCT-D2..D5-BPB-LMS-FORUM-MODEL | BP-CAND-0652; anchors in the Test Coverage Map |

- **Production signals:** forum_scope_denied, content_quarantined and moderation_transition_denied.
- **Recovery control:** Quarantine the affected content, retain minimal evidence and route current moderators/appeals without exposing safeguarding records.
- **Verification statement (plan):** Cross forum anchors, inject rich text, spoof teacher title and mutate pin/lock/endorsed-answer state; assert explicit capability transitions, current audiences and separate abuse/appeal evidence.
- **Detected:** the signals above plus the D5 acceptance cases (`backend/src/common/graph-lms-forum-model-acceptance.spec.ts`). **Contained:** release-profile gating and the ADR-007 kill switch deny the operation at the server; disabled routes answer the single registered disabled-operation response (`RELEASE.OPERATION.DISABLED`, feature 53 O-53-4 (decided 2026-10-09); today `503 RELEASE_AUTHORITY_UNAVAILABLE`). **Reversed:** remove the operation from the profile; retained records are never dropped; compensating records (supersession, correction) repair state without rewriting history.

**3. Completion path.**
- **IMPLEMENTED:** D2 policy-input boundary, D3 server primitives and D4 journey code merged through a PR to `dev`.
- **VERIFIED:** every anchor in the Test Coverage Map is green in its canonical check on the exact tree (canonical backend battery, portal tests, OpenAPI freshness).
- **CODE-CONVERGED:** the frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H (MASTERPIECE_WORKFLOW).
- **RELEASE-READY:** not claimable for `FIRST_SCHOOL_PORTAL_V1` (rows not listed). It becomes possible only when a later release profile lists the rows and the artifact, migration, configuration, recovery, security and operational evidence for that profile are ready.
- **PRODUCTION-COMPLETE:** only after deployment of such a profile, with the critical journey and the signals above healthy through the observation window and follow-ups owned. For FIRST_SCHOOL_PORTAL_V1 the honest outcome is the verified absence of these operations: the disabled-route denial check stays green and no forum route, navigation entry or job is reachable through the 28-day observation window counted from S3 (OWNER_DECISIONS_2026-10-07).
- **FIXED-NOT-LIVE until then, with named owner actions:** (a) the owner signs the profile receipts and approves a later profile that lists these rows; (b) the school names the actors and policy values it owns (LB-04, LB-07); (c) counsel approves the privacy, consent and retention values (LB-08); (d) where a file or provider is involved, the owner decisions OWNER-FILE-001 / OWNER-PROVIDER-001 are reopened for that profile. Nothing here is called deployed or closed before those actions.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
