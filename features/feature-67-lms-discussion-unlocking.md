# Feature: LMS Discussion Operations and Sequential Unlocking

**Feature ID:** 67
**BrightPath feature:** BPB-LMS-DISCUSSION-UNLOCKING
**Branch pattern:** `feature/67-lms-discussion-unlocking`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Class and course discussions run through explicit, separately authorized, versioned transitions (publish, reply, report, quarantine, block, escalate, correct, appeal, pin, lock, endorse, retain), and module unlocking follows an acyclic prerequisite graph with authoritative completion, so that no browser-side hiding, teacher title or display order ever stands in for authority
**Graph tasks:** PRODUCT-D1-BPB-LMS-DISCUSSION-UNLOCKING (spec) · PRODUCT-D2..D5-BPB-LMS-DISCUSSION-UNLOCKING (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): no cross-feature edge; always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): BPB-LMS-FORUM-MODEL (forum, topic and reply records and lifecycle); BPA-COMMUNICATION-MODERATION (moderation, safeguarding and appeal primitives); BPA-LEARNER-MEMBERSHIP (current class/course audience); BPB-LMS-CONTENT (module and material publication)
**Related:** PRODUCT_SPEC BP-BLUEPRINT-0660, 0661 and its atomic operations (APPEAL, BLOCK, CORRECT, ENDORSE, ESCALATE, LOCK, PIN, QUARANTINE, REPLY incl. FRESH022, REPORT, RETAIN), 0662; BLUEPRINT.md §23 spans BP-SPAN-1131, 1133, 1136; ADR-006, ADR-007; LB-08 (privacy, safeguarding, retention); siblings BPB-LMS-FORUM-MODEL, BPB-LMS-CONTENT, BPB-LMS-OFFLINE-EXPERIENCE

---

## User Stories

### US-67.1: Publish a topic only to the current audience
**As a** class or course participant with topic-authoring authority  
**I want to** request a topic draft and have an authorized publication transition make the exact version visible only to the server-derived current audience  
**So that** a participant removed between draft and publish can no longer cause the topic to reach or be seen by that audience

**Priority:** P1  
**Independent test:** Draft a topic, revoke a participant, publish; the audience excludes the revoked participant and a publish by a revoked author is denied  
**Acceptance scenarios:** see ### US-67.1 under Acceptance Criteria

### US-67.2: Reply within an authorized thread
**As a** participant with current topic, parent-reply and audience authority  
**I want to** create one attributable, bounded, versioned reply independent of any moderation capability  
**So that** replies cannot cross topics or schools, locked or revoked threads reject them and correction keeps lineage

**Priority:** P1  
**Independent test:** Reply to a parent in the same topic (accepted once with an idempotent receipt) and reply to a parent in another topic or school (denied)  
**Acceptance scenarios:** see ### US-67.2 under Acceptance Criteria

### US-67.3: Moderate through explicit versioned transitions
**As a** participant or moderator  
**I want to** report, quarantine, block, escalate, correct and appeal through distinct operations, each with exact authority, minimum evidence and retained provenance  
**So that** hiding a reply in the browser is never treated as moderation and safeguarding evidence never leaks into ordinary thread views

**Priority:** P1  
**Independent test:** Hide a reported reply in the browser and read it through the direct API; acceptance fails until the authoritative moderation transition applies  
**Acceptance scenarios:** see ### US-67.3 under Acceptance Criteria

### US-67.4: Pin, lock and endorse under current authority
**As a** curator, moderator or academic contributor  
**I want to** pin one exact contribution, lock or reopen one exact thread, and endorse one exact answer version under an approved policy  
**So that** pinning grants no new content authority, no reply commits after a lock and a role title or popularity never confers endorsement

**Priority:** P2  
**Independent test:** Lock a thread while a reply races it (no post-lock reply commits); pin then quarantine a contribution (the pin discloses nothing hidden); edit an endorsed answer (the endorsement projection invalidates)  
**Acceptance scenarios:** see ### US-67.4 under Acceptance Criteria

### US-67.5: Retain and purge discussion data under an approved plan
**As a** retention worker with separate authority  
**I want to** execute one approved content/evidence retention plan respecting holds, purpose, thread integrity and protected safeguarding partitions  
**So that** only the permitted copy set is deleted, lawful holds survive and every copy outcome is accounted for without inventing retention periods

**Priority:** P2  
**Independent test:** Apply a synthetic approved plan over ordinary content, held evidence and a protected safeguarding record; verify the deletions, the hold and the sealed record  
**Acceptance scenarios:** see ### US-67.5 under Acceptance Criteria

### US-67.6: Unlock modules only through an acyclic prerequisite graph
**As a** teacher configuring sequential unlocking and learner progressing  
**I want to** module access to depend on versioned prerequisites and authoritative completion, with an accessible override path that keeps history  
**So that** neither display order nor cached completion can unlock content and a cycle or stale proof can never grant access

**Priority:** P2  
**Independent test:** Create a prerequisite cycle and a stale offline completion proof, reorder modules in the layout; access stays denied and the override path records a corrected version  
**Acceptance scenarios:** see ### US-67.6 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-BLUEPRINT-0660-001; atomic requirement; BP-BLUEPRINT-0660-AC-001): A topic MUST be published only to the current authorized class or course audience: the visible audience derives from current server relationships at publication, and an authorized publication transition makes the exact version visible. A participant revoked between draft and publication MUST cause the publication to deny.
- **FR-002** (BP-BLUEPRINT-0661-001; control prerequisite; BP-BLUEPRINT-0661-AC-001): Report, quarantine/hide, block, safeguarding escalation, author correction, retention and appeal MUST be explicit minimum-disclosure transitions; client-side hiding or a generic teacher role is not moderation authority, and acceptance fails until authoritative moderation, appeal and minimum-evidence controls apply.
  - **FR-002.a institution discussion policy** (engineering sub-clause, no new requirement id; PROVISIONAL (decided for dev by the CTO session, 2026-12-23; the owner confirms before main)): the appeal window (FR-003) and whether quarantining a parent hides its replies (the declared thread visibility policy, FR-010 and FR-011) are school values held in immutable, append-only policy versions; neither has a stored or defaulted value (LB-07). A version MUST be published only by a current approver the school named for discussion policy, from a proposal another person prepared, on the declared base version. Reading the current version, the history or one exact version requires the same named approver. A policy version MUST NOT enable any discussion operation.
- **FR-003** (BP-BLUEPRINT-0661-APPEAL-001; atomic requirement; BP-BLUEPRINT-0661-APPEAL-AC-001): Appeal MUST be a distinct versioned discussion operation with exact participant/moderator authority, minimum evidence, current audience and retained correction/appeal provenance. It MUST NOT borrow a teacher title or browser visibility as authority.
- **FR-004** (BP-BLUEPRINT-0661-BLOCK-001; atomic requirement; BP-BLUEPRINT-0661-BLOCK-AC-001): Block MUST be a distinct versioned discussion operation with exact participant/moderator authority, minimum evidence, current audience and retained correction/appeal provenance. It MUST NOT borrow a teacher title or browser visibility as authority.
- **FR-005** (BP-BLUEPRINT-0661-CORRECT-001; atomic requirement; BP-BLUEPRINT-0661-CORRECT-AC-001): Correct MUST be a distinct versioned discussion operation with exact participant/moderator authority, minimum evidence, current audience and retained correction/appeal provenance. It MUST NOT borrow a teacher title or browser visibility as authority.
- **FR-006** (BP-BLUEPRINT-0661-ENDORSE-001; atomic requirement; BP-BLUEPRINT-0661-ENDORSE-AC-001): A separately authorized academic contributor MUST be able to endorse one exact answer version for its topic; a role title or popularity MUST NOT confer endorsement authority. Editing, withdrawal or loss of authority MUST invalidate the affected endorsement projection while unauthorized or stale endorsement is denied without erasing original evidence.
- **FR-007** (BP-BLUEPRINT-0661-ESCALATE-001; atomic requirement; BP-BLUEPRINT-0661-ESCALATE-AC-001): Escalate MUST be a distinct versioned discussion operation with exact participant/moderator authority, minimum evidence, current audience and retained correction/appeal provenance. It MUST NOT borrow a teacher title or browser visibility as authority.
- **FR-008** (BP-BLUEPRINT-0661-LOCK-001; atomic requirement; BP-BLUEPRINT-0661-LOCK-AC-001): An independently permitted moderator MUST be able to lock or reopen one exact thread under an approved policy, retaining readable permitted history and correction/appeal access. After a lock no reply may commit except under a declared exception, and reopening MUST require current separate authority.
- **FR-009** (BP-BLUEPRINT-0661-PIN-001; atomic requirement; BP-BLUEPRINT-0661-PIN-AC-001): A current authorized curator MUST be able to pin one exact contribution within its permitted topic and audience; pinning MUST grant no new content authority and MUST NOT disclose hidden bytes if the contribution later changes audience or is quarantined.
- **FR-010** (BP-BLUEPRINT-0661-QUARANTINE-001; atomic requirement; BP-BLUEPRINT-0661-QUARANTINE-AC-001): Quarantine MUST be a distinct versioned discussion operation with exact participant/moderator authority, minimum evidence, current audience and retained correction/appeal provenance. It MUST NOT borrow a teacher title or browser visibility as authority.
- **FR-011** (BP-BLUEPRINT-0661-REPLY-001; atomic requirement; BP-BLUEPRINT-0661-REPLY-AC-001, BP-BLUEPRINT-0661-FRESH022-AC-001): A participant with current exact topic, parent-reply and audience authority MUST be able to create one bounded, versioned, attributable reply with an idempotent receipt, independent of moderation capability. Cross-topic or cross-school parent references, a revoked audience, a locked thread or a stale parent policy MUST deny before publication; authorized correction retains thread lineage and safeguarding evidence stays separately partitioned. A reply to an authorized parent reply is created for a valid participant, revoked audiences and cross-topic or cross-school references can neither create nor read it, and quarantining a parent follows the declared thread visibility policy without erasing authorized correction or appeal evidence (BP-BLUEPRINT-0661-FRESH022-AC-001).
- **FR-012** (BP-BLUEPRINT-0661-REPORT-001; atomic requirement; BP-BLUEPRINT-0661-REPORT-AC-001): Report MUST be a distinct versioned discussion operation with exact participant/moderator authority, minimum evidence, current audience and retained correction/appeal provenance. It MUST NOT borrow a teacher title or browser visibility as authority.
- **FR-013** (BP-BLUEPRINT-0661-RETAIN-001; atomic requirement; BP-BLUEPRINT-0661-RETAIN-AC-001): A separately authorized retention worker MUST execute one approved content/evidence plan, respecting holds, purpose, thread integrity and independently partitioned safeguarding evidence. It MUST delete only the permitted copy set, deny ordinary access to sealed records, preserve a lawful hold and account for completed and excepted copy outcomes without inventing retention periods.
  - **FR-013.a governed holds** (engineering sub-clause, no new requirement id): a hold is placed and released only by publishing a drafted record. Every record is append-only; the drafter holds current staff authority in that school; the publisher is a different person the school named for discussion holds and is not the author of the held contribution. A hold in force MUST make the retention purge except that contribution; a release ends only the hold that record chain placed.
  - **FR-013.b governed retention plans** (same conditions, approver family for discussion retention): a plan and its items exist only through a published record that names the school's policy reference; no period is stored or defaulted; no publisher may approve a plan that lists their own contribution; a superseded, withdrawn or expired plan version MUST NOT be executed.
- **FR-014** (BP-BLUEPRINT-0662-001; control prerequisite; BP-BLUEPRINT-0662-AC-001): Sequential unlocking MUST be separately enabled and use a versioned acyclic prerequisite graph with authoritative completion evidence. A cycle, a stale offline completion proof or a known revocation MUST NOT unlock content; changing layout order MUST NOT bypass those checks or create a migration instruction; an erroneous prerequisite or completion version MUST be correctable through the authorized accessible override path with history retained.
  - **FR-014.a completion corrections and revocations** (derived from FR-014 and its acceptance BP-BLUEPRINT-0662-AC-001; engineering sub-clause, no new requirement id): with no completion override, the latest completion-evidence version of a module decides, a revoked latest version keeps the dependent module locked and no client-held proof is read. A completion override names one completion-evidence version; it MUST be refused unless its author holds the override capability in that school when the record is written (read again under the school lock) and is not the learner concerned, and the override and the completion-evidence record are each stamped with the database clock, read after taking the same per-school lock, never with a client or application-instance clock. The named version counts, when it is not itself revoked, only while every revocation of a later version was both recorded and in effect strictly before the override; otherwise the override is ignored and the latest version decides again. Only the latest completion override for the learner and module is considered, and a read that cannot return every override or evidence record is refused.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0660-001`, `BP-BLUEPRINT-0661-APPEAL-001`, `BP-BLUEPRINT-0661-BLOCK-001`, `BP-BLUEPRINT-0661-CORRECT-001`, `BP-BLUEPRINT-0661-ENDORSE-001`, `BP-BLUEPRINT-0661-ESCALATE-001`, `BP-BLUEPRINT-0661-LOCK-001`, `BP-BLUEPRINT-0661-PIN-001`, `BP-BLUEPRINT-0661-QUARANTINE-001`, `BP-BLUEPRINT-0661-REPLY-001`, `BP-BLUEPRINT-0661-REPORT-001`, `BP-BLUEPRINT-0661-RETAIN-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-BLUEPRINT-0661-001`, `BP-BLUEPRINT-0662-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- Existing code: forums are created and posted through `lms-forums.controller.ts` (`POST /lms/forums`, `POST /lms/forums/:forumId/posts`) and `lms-forums.service.ts`, which reads and writes through `$queryRaw` against baseline-migration tables (not modelled in `schema.prisma`) `discussion_forums` (with a mutable `is_locked` Boolean), `forum_topics`, `forum_posts` and `forum_replies`. There is no moderation, report, appeal, pin, endorsement, retention or prerequisite model. The portal has `DiscussionForums.tsx` and `ForumDetail.tsx`. This feature specifies the target; it does not claim the current code meets it.
- `lms-library-authorization-boundary.spec.ts` ("r123-000427 binds assignment, material, and forum creates to the referenced class school") is partial baseline evidence for scope, not proof of any scenario here.
- PRODUCT_SPEC splits Blueprint item 4 of BP-SPAN-1133 into atomic operations (report, quarantine, block, escalate, correct, appeal, pin, lock, endorse, reply, retain) so each is separately authorizable under ADR-007. One AC (`BP-BLUEPRINT-0661-FRESH022-AC-001`) is owned by the REPLY requirement and appears as a second REPLY scenario.
- Child-safeguarding records are the most sensitive class here: they live in a separate partition whose read needs a distinct capability; counsel supplies retention values (LB-08), this spec supplies none.
- Sequential unlocking is a separate activation from discussion; neither is enabled by the other. A module/prerequisite aggregate needs an ADR before migration (BP-SPAN-1136), so the data model below is a contract proposal pending that ADR.
- Backend queries bypass RLS (`service_role`): every query carries tenant, leaf-school, forum/topic and audience predicates.
- Anchor test names that do not exist yet are the contract names defined by the Test Coverage Map.

## Edge Cases

- Revoked participant who is also the topic author: publication denies and the draft is retained; who may still read the draft follows the policy-declared draft visibility, never a client rule.
- Reply racing a lock: the transaction orders by lock version; a reply that loses the race returns the existing locked outcome, never a silent drop.
- Quarantine of a parent with 200 child replies: the declared thread visibility policy applies to descendants without deleting them; corrections remain reachable to authorized parties.
- Same report submitted twice, or by two learners: one transition per actor and object version; counters do not grant access.
- Endorsement of an answer that is then edited by its author: the endorsement projection invalidates and the original endorsement evidence is retained.
- Moderator who is also the reported author: separation of duties denies them the decision; a different moderator is required.
- Block that would hide a teacher from a learner in the same class: whether any such exception exists is an OPEN school/counsel policy value (decision ids `LB-07`, `LB-08`); until it is declared the operation applies only to the interaction named by the authorized transition and grants no wider disclosure.
- Appeal against a retention-purged item: the appeal states the purge outcome; no content is resurrected.
- Prerequisite cycle created by two concurrent edits: compare-and-set on the graph version; the second save is refused with the cycle named.
- Layout reorder while a learner is mid-module: order changes the display only; access is recomputed from the graph.
- Disabled operation (profile lists none of these rows): the single registered disabled-operation response (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4) before any domain read; no side effect and no existence leak.

## Success Criteria

- **SC-001**: Every Gherkin scenario has at least one automated test at the anchor named in the Test Coverage Map before merge.
- **SC-002**: In a generated race of reply versus lock (at least 1,000 interleavings in the unit harness), zero replies commit after the lock takes effect without the declared exception.
- **SC-003**: For every moderation operation, 100 percent of repeated identical requests yield exactly one transition and 100 percent of stale or unauthorized requests change no state.
- **SC-004**: The direct API never serves content the authoritative moderation state hides (a contract test calls the API without the browser filter).
- **SC-005**: No prerequisite graph with a cycle can be saved, and no access decision reads display order or a cached completion without a version check (static check plus property test).
- **SC-006**: Signals `discussion_audience_denied`, `moderation_appeal_age` and `prerequisite_cycle_denied` carry opaque identifiers only and never content or safeguarding detail.

---

## Data Ownership & Isolation

| Rule | Requirement |
|------|-------------|
| **Audience** | Derived at read and at publish time from current class/course membership in the caller's tenant and leaf school (ADR-006); stored audience rules are versioned. |
| **Participant authority** | Each operation needs its own exact capability plus a current relationship to the topic/thread; a teacher title or a role label grants nothing. |
| **Moderator separation** | The author of a contribution cannot decide a moderation action on it; the endorsing authority is separate from the lock and pin authorities. |
| **Safeguarding partition** | Escalation evidence is stored apart from the thread; ordinary reads, counters and exports never include it; access needs a distinct safeguarding capability and is audited. |
| **Cross-scope** | A topic or reply in another tenant, school or topic answers 404; parent references must match topic and school. |
| **Retention worker** | Separate principal with only the retention-execute capability; it cannot read content outside the approved plan. |
| **Unlocking** | Prerequisite and completion records are per learner, tenant and school; completion is derived from authoritative evidence, not from client claims. |
| **RLS** | Defense in depth only; explicit predicates are mandatory in every backend query. |

---

## Key Entities

- **Topic version**: versioned rich-text topic with author, audience relationship version and publication transition.
- **Reply version**: versioned bounded reply bound to topic, parent reply and audience at creation.
- **Moderation transition**: report, quarantine, block, escalate, correct or appeal; object, object version, actor, authority, reason, minimum evidence, base version, time.
- **Safeguarding evidence**: sealed record in a separate partition referenced by opaque id only.
- **Pin / lock / endorsement transitions**: attributable, versioned, never mutable Booleans.
- **Retention plan and outcome**: approved plan reference; per-copy completed/excepted outcomes; hold references.
- **Module**: ordered unit of a course with a stable id.
- **Prerequisite edge / graph version**: acyclic, versioned dependency between modules or items.
- **Completion evidence**: authoritative record of completion with version, source and revocation state.
- **Override record**: reasoned, accessible correction of a prerequisite or completion version.

---

## API Requirements

All operations: NestJS, the ADR-005 session principal plus exact capability and relationship checks (a role label or rank never grants authority), class-validator DTOs, Swagger decorators, lists capped at 100 per page, `Idempotency-Key` on mutations, disabled operations deny at the server.

| Method | Path | Purpose | Notes |
|--------|------|---------|-------|
| `POST` | `/lms/forums/:forumId/topics` | Create a topic draft | Participant authority; audience derived server-side. |
| `POST` | `/lms/topics/:id/publish` | Publish a topic version | Re-derives audience; 409 on stale base; revoked author denied. |
| `POST` | `/lms/topics/:id/replies` | Create a reply | 422 for cross-topic/school parent, locked, revoked or stale-policy; idempotent receipt. |
| `POST` | `/lms/contributions/:id/report` | Report | Minimum-evidence DTO; one transition per actor and version. |
| `POST` | `/lms/contributions/:id/quarantine` | Quarantine | Moderator capability; separation of duties. |
| `POST` | `/lms/participants/:id/block` | Block | Scoped to the class/course audience. |
| `POST` | `/lms/contributions/:id/escalate` | Safeguarding escalation | Writes to the sealed partition; returns an opaque case id only. |
| `POST` | `/lms/contributions/:id/correct` | Author correction | Retains thread lineage. |
| `POST` | `/lms/moderation/:transitionId/appeal` | Appeal | Exact participant/moderator authority and minimum evidence. |
| `POST` | `/lms/contributions/:id/pin`, `/lms/topics/:id/lock`, `/lms/answers/:id/endorse` | Pin, lock/reopen, endorse | Each its own capability; versioned. |
| `POST` | `/lms/retention/plans/:id/execute` | Execute an approved plan | Retention-worker principal only; returns per-copy outcomes. |
| `PUT` | `/lms/courses/:id/prerequisites` | Save a prerequisite graph version | Rejects cycles with the edge named; compare-and-set on graph version. |
| `GET` | `/lms/courses/:id/unlock-state` | Computed access state for the caller | Derived from graph and authoritative completion. |
| `POST` | `/lms/courses/:id/overrides` | Authorized accessible override | Reasoned, versioned, history retained. |
| `POST` | `/lms/evidence/discussion-policies` | Publish a discussion policy version (FR-002.a, PROVISIONAL (decided for dev by the CTO session, 2026-12-23; the owner confirms before main)) | Named approver, never the preparer; compare-and-set on the base version. |
| `GET` | `/lms/evidence/discussion-policies/current`, `/versions`, `/versions/:version` | Read the discussion policy (FR-002.a, PROVISIONAL (decided for dev by the CTO session, 2026-12-23; the owner confirms before main)) | Named approver; history pages capped at 100. |

Existing `POST /lms/forums` and `POST /lms/forums/:forumId/posts` migrate onto these resources. Reads exclude hidden/quarantined content for unauthorized readers at the server. Error codes are typed (`DISCUSSION_AUDIENCE_DENIED`, `THREAD_LOCKED`, `MODERATION_STALE_VERSION`, `PREREQUISITE_CYCLE`, `CONTENT_TOO_LARGE`). Rate limits: the named throttler tiers (`short`/`medium`/`long`, `backend/src/app.module.ts`) plus per-principal buckets on topic create, reply, report and block, calibrated by LB-34 (values are profile evidence; a `429` carries `Retry-After`). Rich-text inputs are bounded by named DTO constants that equal the column bounds (gate [42]) and are parsed server-side into an allowlisted node schema; script, style, event-handler attributes, `javascript:`/`data:` URLs and unknown node types are rejected with `400`, never stored and stripped later. OPEN (product owner with LB-07, before D3 starts): the exact limits; recommended defaults: topic body at most 20,000 characters, reply at most 5,000 characters, nesting depth at most 8, at most 20 links per contribution.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI v7) pages `DiscussionForums` and `ForumDetail` (the only declared surface paths). No native screen is declared.

- **Thread view:** loading skeleton; empty state "No topics yet."; error `Alert`; denied state without an existence leak. Locked threads show a persistent notice and disable the reply control with an explanation.
- **Moderation controls:** shown only when the server returns the matching capability; every action asks for a reason and shows what evidence is stored. The UI never hides content on its own; it renders the server's visibility state.
- **Appeal:** an author sees a safe summary of the transition and can appeal; safeguarding detail is never shown to the author or ordinary moderators.
- **Unlock state:** a module list showing which prerequisite blocks a module and a keyboard-operable override dialog for authorized staff.
- **Offline:** online-only in release 1; the offline banner says unsaved replies are lost and nothing is queued.
- **Accessibility:** WCAG 2.2 AA; live-region announcements for moderation outcomes; no color-only state; focus returns to the triggering control after dialogs.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Migrations in `supabase/migrations/`, reversible, RLS enabled, `tenant_id` and `organization_id` on every table.

| Table | Key columns and rules |
|-------|----------------------|
| `lms_topic_versions`, `lms_reply_versions` (owned and migrated by feature 68, BPB-LMS-FORUM-MODEL; this feature adds no second definition) | immutable versions; rich text stored as safely parsed value; parent references checked for same topic and school by composite FK. |
| `lms_moderation_transitions` | append-only; `operation` enum (`report`,`quarantine`,`block`,`escalate`,`correct`,`appeal`,`pin`,`lock`,`unlock`,`endorse`); object id and version, actor, authority version, reason, minimum evidence ref, base version, authoritative time; unique idempotency key. |
| `lms_safeguarding_evidence` | separate partition with its own RLS and capability; referenced by opaque id; never joined into ordinary reads. |
| `lms_retention_outcomes` | per-copy completed/excepted outcome rows for each plan execution; hold references. |
| `lms_prerequisite_graph_versions` | versioned edges; CHECK/trigger rejects cycles; unique (course, version). |
| `lms_completion_evidence` | authoritative completion per learner and item with source, version and revocation state. |
| `lms_unlock_overrides` | reasoned override records with actor, authority and history. |

The mutable `is_locked` Boolean on `discussion_forums` leaves the enabled path (lock is a transition). Counters (`views`, `replies`) are derived bounded projections and never authorization inputs.

---

## Security, Privacy & Offline

- **Threats:** audience smuggling after revocation; browser-only hiding; teacher-title privilege confusion; moderator self-dealing; safeguarding evidence leakage through counters, search or exports; reply/lock race; stored XSS in rich text; harassment and abusive blocking; retention worker over-deleting or under-deleting; prerequisite cycles and stale offline completion proofs; layout-order bypass.
- **PII classes:** learner identity (often minors), contribution text, moderation reasons, safeguarding evidence (highest), completion records. Logs and signals carry opaque ids only.
- **Audit events:** every transition above with actor, authority version and reason; denials without protected identifiers; retention plan execution and outcomes; overrides.
- **Signals and recovery:** `discussion_audience_denied`, `moderation_appeal_age`, `prerequisite_cycle_denied`; recovery: suspend unsafe discussion or unlocking edges, preserve learner and moderation history, correct through the versioned graph and appeal paths.
- **Offline:** online-only in release 1. A later offline profile treats stale unlock proofs as non-authoritative: a stale offline completion cannot unlock content on reconnect, and replies compose offline only as allowlisted operation records with explicit pending/conflicted states (never arbitrary HTTP replays).
- **Idempotency:** every mutation carries an idempotency key and durable intent; repeats return the existing transition.
- **Retention:** executes only an approved plan (LB-08); holds always win; no period is invented here.

---

## Non-Functional Requirements

- **Performance:** no numeric latency, bundle, memory or battery budget is approved yet (OWNER-UX-001 question 1: thresholds are frozen from measurement, not set in advance). This feature supplies the measurement cases and records the numbers it obtains on the named low-end Android phone (new, at most 3 GB RAM, current Chrome) and on a constrained mobile profile no better than Lighthouse "Slow 4G" (about 1.6 Mbps, 150 ms round trip); any threshold it proposes is a versioned profile value, not a constant in code.
- **Scale and bounds:** every list endpoint paginates with a hard maximum of 100 per page; no unbounded result set; page tokens are opaque and tenant-scoped. Per-school record volumes are measured in the first school, not assumed here.
- **Availability and RPO/RTO:** no new availability promise. Effectful mutations use durable idempotent intents so a retry after a lost response reconciles to the original outcome; the recovery point for committed records follows the platform backup contract and states no tighter figure than the platform evidences. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent.
- **Localisation:** English only in release 1 (OWNER-UX-001); text is externalised so later locales need no code change; dates are school-local with the stored timezone/calendar version; no currency is involved.
- **Accessibility:** WCAG 2.2 AA on every enabled screen; keyboard and screen-reader operable; touch targets at least 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception); text alternatives and captions where media exist.
- **Data retention:** no retention period is invented here. Retention, legal hold and deletion plans come from the counsel-approved matrix (LB-08); this feature only requires that purge executes an approved plan, honors holds and reports completed and excepted copy outcomes.
- **Feature-specific:** a thread page loads at most 100 replies per page with a stable cursor; moderation actions complete in a single request/response on the constrained profile; hostile rich text (nested markup, oversized payloads) is bounded by a maximum size and depth; no WebSocket is assumed (durable events follow ADR-003 only when a profile enables them).

---

## Observability & Operations

- **Logging:** structured, redacted logs; identifiers are opaque UUIDs; no learner content, answers, names, tokens, capability URLs or provider secrets are logged. Authorization denials are logged without protected identifiers or payloads (CLAUDE.md rule 8).
- **Audit:** every protected mutation writes its audit fact in the same transaction (`BP-AUDIT-ATOMICITY-001`); audit rows are append-only with UPDATE/DELETE revoked.
- **Signals:** the production signals named below are emitted by the server with tenant-safe, low-cardinality dimensions only; each has a named owner and threshold in the runbook before activation (thresholds are profile values, not invented here).
- **Runbook entries:** one entry per signal giving detection, containment, the authorized correction path and the user-visible state; support staff read opaque ids and states only and never see protected evidence without the separate capability.
- **Kill switch:** release admission (ADR-007) disables the operation at the server; the runbook states how to restrict the tenant without deleting records.
- **Metrics:** `discussion_audience_denied` (by reason), `moderation_appeal_age` (age of the oldest open appeal), `prerequisite_cycle_denied`, transition counts per operation, reply-versus-lock conflict counts.
- **Alerts:** an appeal older than the profile threshold notifies the moderator role; `discussion_audience_denied` above the OPS-ALERTING-001 threshold within 24 hours of a roster import raises a support ticket. OPEN (owner values under OPS-ALERTING-001 and LB-07, before activation): recommended defaults: appeal age above 5 school days; audience denials more than 3 times the trailing 7-day daily median. No threshold is a code constant.
- **Privacy of signals:** no content, no names, no safeguarding detail; only counts, ages and opaque ids.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behavior | Reconciliation and recovery |
|---|---|---|---|
| Lost response on a reply or report | idempotent intent replay | the action shows as done on reload | replay returns the existing transition |
| Reply races a lock | lock version ordering | reply refused with `THREAD_LOCKED` or accepted before the lock | no silent drop; user sees the outcome |
| Moderator loses authority mid-action | authority version check at commit | action denied | another moderator acts; history retained |
| Revoked participant tries to publish | audience re-derivation | publish denied, draft kept | restore the relationship or reassign |
| Safeguarding store unavailable | write error on escalate | escalation shown as "not recorded", never "sent" | retry with the same key; the runbook has a manual route |
| Retention worker partial failure | per-copy outcome rows | plan shows completed/excepted counts | re-run only the excepted copies; holds respected |
| Concurrent graph edit | graph version conflict | 409 with cycle or version named | reload and re-apply |
| Stale offline completion presented | completion version/revocation check | access stays denied with a connected recovery hint | learner syncs; override path available |
| Unsafe discussion edge discovered | operator signal | suspended edge is hidden | correct through the versioned graph and appeal paths; learner history preserved |

---

## Rollout, Migration & Feature Flags

- **Release-profile gating:** nothing here is reachable until an approved release profile lists the operation and the ADR-007 catalogue assigns its `catalogue_operation_id` (none exists today). In `FIRST_SCHOOL_PORTAL_V1` the rows are not listed, so the routes are absent or deny at the server and the portal shows no navigation to them.
- **Migrations:** expand/contract only. Step 1 adds new tables and nullable columns (expand); step 2 dual-reads old and new on a non-enabled path; step 3 backfills with a resumable, idempotent job that reports counts; step 4 switches the enabled path; step 5 drops legacy columns in a later release after a recorded zero-read period (contract). Every migration has a tested down-path or a documented forward-only reason, and RLS is enabled on every new table.
- **Data import:** no import from an external LMS is in scope; the first school's existing records enter by the typed/pasted route the owner chose (OWNER-FILE-001), not by file upload.
- **Rollback:** removing the operation from the release profile restores the previous behavior; data written under the new tables is retained (never dropped on rollback); mixed-version rollout is proved in the D5 acceptance (old and new readers over the same rows).
- **Feature-specific order:** (1) add version, transition, evidence-partition, retention-outcome and graph tables; (2) dual-write new forum/reply rows into versions while the old path serves reads; (3) backfill versions from `forum_topics`/`forum_posts`/`forum_replies` with a count reconciliation; (4) move the enabled path to the transition engine and drop client-only hiding; (5) retire `is_locked` and the raw-SQL reads in a later release. Prerequisite/unlock tables ship only after the module ADR.

---

## Dependencies, Risks & Open Questions

- **Upstream:** BPB-LMS-FORUM-MODEL, BPA-COMMUNICATION-MODERATION, BPA-LEARNER-MEMBERSHIP, BPA-PRINCIPAL-CAPABILITIES, BPA-DURABLE-PROCESS (idempotent intents).
- **Downstream:** BPB-LMS-OFFLINE-EXPERIENCE (stale unlock proofs), BPB-LMS-ANALYTICS-RECOGNITION (must not treat views as completion).
- **Owner decisions:** LB-08 (privacy, safeguarding, retention), LB-07 (who may publish topics, appeal and blocking policy), LB-04 (actors), OWNER-PROVIDER-001 (no notification providers in release 1).
- **Risks:** (1) the raw-SQL forum service is hard to predicate; mitigated by moving to typed repositories in the first step. (2) Safeguarding data in a school pilot carries legal risk; mitigated by the dormant default and the sealed partition. (3) Moderation workload for a small school; mitigated by the appeal-age signal.
- **Open questions:** (OPEN, engineering lead, before D3 starts) the declared write paths do not include `supabase/migrations`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/*`, yet this spec adds seven tables, new routes and regenerated clients; recommended default: add them through the task catalogue (same mechanism as [Feature 15](feature-15-durable-process.md) C1); until then anchors are placement, not evidence, and no D3 state is reported VERIFIED; (OPEN, engineering ADR "module and prerequisite aggregate", attached to decision id `DECISION::BP-BLUEPRINT-0662-001`); (OPEN, decision ids `LB-07` and `DECISION::BP-BLUEPRINT-0660-001`) which roles may publish topics and how long appeals may remain open; (OPEN, decision ids `LB-08` and `DECISION::BP-BLUEPRINT-0661-RETAIN-001`, counsel) retention and safeguarding handling values.

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-08-RETENTION** (DECIDED-PENDING-EVIDENCE). Retention and legal-hold periods across 40+ specs (audit facts, operational logs, files, messages, tickets, membership history, reading history, visitor/round/incident evidence, archived tenants, events, receipts, job rows, error reports, signals, outbox payloads, consumed-invitation hashes). **Decided value:** Counsel sets every period in the LB-08 matrix; no retention period is defaulted in code (convention 14) and nothing is collected for real before the matrix exists. Provisional planning targets handed to counsel as the brief: platform audit facts and denial facts referencing restricted domains never shorter than the longest case retention the matrix sets (feature 10); visitor entries and round observations 12 months, incident evidence per matrix with legal hold (feature 33); non-financial provider receipts 13 months, financial receipts kept with the financial record they settle (feature 55); job rows 30 days completed and 90 days failed/blocked/cancelled with payloads nulled at completion (feature 95); backend error reports at most 30 days (LB-26, feature 83); event feed: no promised horizon, full resync beyond the watermark (feature 26); tertiary signal/evidence per feature 85 NFR; archived-tenant deletion after confirmed data return within counsel's period, with backup age-out shorter than the deletion promise or purge-on-request (LB-06-F12, LB-08-RIGHTS-INCIDENT). Every implementation reads the period from a versioned policy row and refuses to purge or to promise retention when the row is absent. Evidence that changes it: counsel's signed matrix (draft 2026-11-13, final 2026-11-27).
- **LB-07-VALUES** (DECIDED-PENDING-EVIDENCE). School policy values needed by many specs (README: LB-07 in 8 specs; plus every spec item owned by 'school via LB-07'): assessment moderation/appeal (01), eligibility/recognition (03), admission policy and states (04), safeguarding/placement/handover and clinical protocols (06, 07), emergency authority (09), fee schedule, cash custody, allocation, discounts, due policy (18, 19), promotion/repeat/graduation (22), curriculum, calendar and levels (24), library fines (23), attendance registers/statuses/correction window (31), vehicle safety evidence (38), event holds/waitlists (46), quiet hours (47), alumni fund catalogue (48), asset approval thresholds and accounting fields (58, 59), independent safety reviewer (60), cue reviewer and window (63), review rules (64), late/missing work and text ceiling (65), content categories (66), topic publishers and appeal windows (67, 68), quiz policy and categories (70, 71), timetable values (89). **Decided value:** LB-07 Option A governs: the school's own written policies are encoded as versioned configuration the school signs off; BrightPath invents no policy value. Product-safety defaults that bind until a signed version exists: every dependent operation is disabled (absent); no default-present attendance, no mark-all; no self-approval of grades, no preparer-approver overlap in finance; corrections append with a reason; allocation is an explicit preparer act; no fine, penalty, waitlist, hold, appeal window or category exists until the school supplies it (create is refused, not defaulted); quiz post-deadline saves are not authorised; late/missing treatment is the explicit value 'none'. Dates: assessment policy 2026-11-06 (else the eight grade rows leave the profile), attendance and finance 2026-11-13. Evidence that changes it: the school's signed policy version for that domain.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-67-2** (DECIDED). Module and prerequisite aggregate (engineering ADR, DECISION::BP-BLUEPRINT-0662-001). **Decided value:** Write the ADR before feature 67 D3: prerequisites are explicit versioned edges between published module versions, evaluated server-side at unlock time; a stale unlock proof is re-evaluated, never trusted.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

- **Test pyramid.** Unit (Jest) at the D2 policy-input boundary (`backend/src/common/graph-lms-discussion-unlocking-policy-helper.spec.ts`) and the D3 server primitives (the existing LMS/domain specs named in the Test Coverage Map); integration against real PostgreSQL through the canonical backend runner (RLS, CHECK constraints, unique keys, append-only revokes are proved at SQL level, not mocked); contract tests for the OpenAPI document and the generated TypeScript and Dart projections; portal component tests (Vitest) for the named pages where the journey has a screen; end-to-end (Playwright) only for enabled journeys, so release 1 has a disabled-state check, not a journey; device (Flutter integration) is not declared by this feature's tasks; load/performance cases are measurement cases on the named low-end phone and constrained profile (thresholds frozen from measurement); security cases cover IDOR, cross-tenant and cross-school access, capability-denied, replay and stale-version.
- **Anchor discipline.** D1 is `SPEC-CASE requirement-trace`; D2 anchors live in the policy-helper spec; D3 anchors extend existing specs under a top-level `BPB-LMS-DISCUSSION-UNLOCKING D3 server primitives` describe; D4 anchors prove the joined journey; D5 anchors live in `backend/src/common/graph-lms-discussion-unlocking-acceptance.spec.ts` and cover adverse cases, mutation and mixed-version recovery. A case is never skipped, todo, duplicated or substituted.
- **Mutation proof.** For each clause, revert the guarded behavior, watch the named anchor fail, restore, watch it pass (INV-VERIFY); record the proof in the round entry.
- **Coverage and static gates.** Backend coverage gate 99/99/99/81 (lines/statements/functions/branches); `tsc` build gate (ts-jest is transpile-only, so type errors are caught only by the gate); lint zero; god-file caps (services 200, controllers 150, portal 300, specs exempt); semgrep invariants ratchet (`.semgrep-baseline` may not grow); `openapi-freshness` (regenerate `backend/openapi.json` with `npm run swagger:export`).
- **Canonical battery.** `docker info` first (a dead daemon gives a false green), then `node scripts/canonical-backend-verification.mjs run`, then `check` immediately before reporting; `bash scripts/ci-local-gates.sh` for the fast mirror; portal `pnpm --filter @brightpath/portal test`.
- **Feature-specific cases.** A reply-versus-lock race harness (at least 1,000 interleavings); a transition-engine matrix across all moderation operations (authorized, unauthorized, stale, repeated); a direct-API-versus-browser-hiding contract test; a retention-plan test with held and sealed records; a cycle-detection property test over random graphs and a stale-completion test.

---

## DevSecOps & Supply Chain

- **STRIDE per operation.**

| Threat | Operation | Mitigation |
|---|---|---|
| Spoofing | reply, report, endorse | identity from the principal; role titles ignored; authority version checked at commit |
| Tampering | correct, pin, lock | versioned transitions; original evidence retained; compare-and-set |
| Repudiation | all moderation operations | append-only transitions with actor, authority, reason and time; same-transaction audit |
| Information disclosure | read, search, counters, exports | moderation state enforced at the server; safeguarding evidence partitioned; counters exclude hidden content |
| Denial of service | reply, report | throttles per principal; report deduplication; bounded rich text |
| Elevation of privilege | endorse, lock, retain | distinct capabilities; separation of duties; retention worker confined to its plan |

- **OWASP API Top 10 (2023) mapping.** API1 object-level authorization: explicit tenant, school and resource predicates plus 404-not-403; API2 broken authentication: ADR-005 BFF session, no browser provider token; API3 object property level: DTO allowlists and response projections that omit protected partitions; API4 resource consumption: pagination at most 100, body-size bounds, rate limits per principal; API5 function-level authorization: one catalogue operation per effect (ADR-007); API6 sensitive business flows: idempotent intents and race tests; API7 SSRF: no server-side fetch of user-supplied URLs; API8 misconfiguration: Helmet headers, no wildcard CORS; API9 inventory: OpenAPI regenerated and diffed; API10 unsafe consumption: provider callbacks authenticated and reconciled.
- **Feature-specific.** API1: parent and topic references are checked for tenant, school and topic equality; API6: report and appeal flows are abuse-prone and deduplicated; API3: responses never carry moderator identities or safeguarding detail to authors.
- **SAST/DAST.** Add the feature's invariants to `.claude/semgrep/brightpath-invariants.yml` (not to one-off scripts) and keep the ratchet non-increasing; the authenticated DAST profile covers the enabled routes only, and disabled routes are asserted to deny.
- **Rules to add.** Flag any `is_locked` or client-supplied visibility used in a predicate, any query joining the safeguarding partition outside the safeguarding service, and any access decision reading display `order`.
- **Secrets.** None in code, tests or fixtures; provider and signing material live only in the matching environment secret store with per-environment keys and rotation; test doubles use synthetic values; the Supabase service role never reaches a client.
- **Dependencies.** This feature adds no new runtime dependency by design. Any proposed addition needs licence, maintenance and CVE review, a lockfile change in the same PR and an SBOM entry (once feature 80, BPB-SECURITY-KEYS-SUPPLY-CHAIN, delivers the SBOM generator; none exists in `scripts/` or `.github/workflows/` today, only `scripts/check-production-licenses.mjs`); the signed-release workflow (ADR-007) includes the change.
- **Least privilege.** The backend uses `service_role`, so authorization is code-level; worker principals (retention, reconciliation) receive only their own capability; no operator routine access to school content.

---

## Code Quality & Consistency

- **Layering.** controller (validation, guards, no logic) -> service (orchestration, transactions) -> helper/guard (pure rules, one concern per file). DTOs use class-validator with explicit allowlists and bounds; errors use the registered error envelope and typed codes (see BPB-API-DTO-ERRORS); no ad-hoc error strings.
- **Reuse before new code.** Extend the existing modules named in this spec and in the Test Coverage Map rather than adding parallel ones; reuse the durable-intent and idempotency primitive (BPA-DURABLE-PROCESS), the capability guards (BPA-PRINCIPAL-CAPABILITIES) and the audit writer (`BP-AUDIT-WRITE-001`).
- **Naming.** Files follow `<domain>-<thing>.<role>.ts` (`.service`, `.controller`, `.helper`, `-guard`, `.dto`); specs sit beside their subjects; graph-owned files are `backend/src/common/graph-lms-discussion-unlocking-policy-helper.ts` (with its `.spec.ts`) and `backend/src/common/graph-lms-discussion-unlocking-acceptance.spec.ts`.
- **File-size caps.** Backend services at most 200 lines, controllers at most 150, portal source at most 300, Flutter lib at most 200; over the cap means extracting a new `-helper.ts`/`-guard.ts` (uncapped), never growing the file (the `god-files-guard` hook enforces it).
- **Generated code.** Never hand-edit `apps/portal/src/integrations/supabase/types.ts`, `client.ts`, `supabase/config.toml` or generated OpenAPI clients; regenerate only through the pinned scripts and review the whole diff.
- **Consistency with siblings.** The sibling LMS features share one transition engine, one anchor-validation helper and one capability-profile guard; this feature uses them instead of re-implementing.
- **Reuse.** One transition engine for all moderation operations; extend `lms-forums.*` and share the rich-text pipeline with BPB-LMS-FORUM-MODEL; keep graph logic in helpers under the 200-line service cap.

---

## UX Content, Design System & Accessibility

- **Design system.** MUI v7 only on web: theme tokens for colour, spacing and typography, `sx`/`styled()` for styling, no Tailwind in new code; native uses Material 3 / Cupertino and is not declared by this feature.
- **Information architecture.** LMS screens live under the portal's role-scoped areas; navigation entries render only when the server returns the capability; a disabled operation has no entry and a direct URL shows a neutral "not available" state.
- **Copy and microcopy.** Plain language; every error says what happened and what to do next, never blames the user, never echoes submitted content and never confirms that a hidden object exists. English only in release 1 (OWNER-UX-001); strings are externalised for later locales; no hard-coded date formats (school-local dates and times with the school's timezone).
- **Localisation and RTL readiness.** Logical CSS properties (`marginInlineStart`), no text baked into images, expansion room for longer translations, bidirectional text isolated in user content.
- **Responsive and low bandwidth.** Mobile-first layouts, no layout shift on the named low-end phone, content-hashed long-cache assets (no service worker business caching in release 1), media opt-in with a data-cost note, no auto-playing media.
- **WCAG 2.2 AA checks and how they are tested.** Keyboard-only walkthrough of each enabled screen; screen-reader names and roles via component tests (`getByRole`) and the existing `apps/portal/e2e/accessibility.spec.ts` pattern for enabled routes; contrast against theme tokens; touch targets at least 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception); focus management after dialogs; error summaries with programmatic focus; no timing traps (an authoritative timer always has an accessible announcement and an accommodation route).
- **Copy examples.** "This thread is locked. You can still read it." "Your report was received. A moderator will review it." "This reply is under review." "Complete Module 2 to unlock Module 3." Moderation outcomes announce through a polite live region; safeguarding wording never names the reporter or the case.

---

## Compliance & Data Governance

- **Data classes and minimisation.** Collect only what each operation needs; the classes touched are listed in Security, Privacy & Offline. Learner records are education records of children and receive the strictest handling; analytics and telemetry are minimised, bounded and never carry content.
- **Lawful basis and consent.** The school is the controller and BrightPath the processor for school content; lawful basis, consent and notice wording are counsel decisions under LB-08. This spec claims none; features that need consent (recording, SMS, guardian access) stay disabled until it is recorded.
- **Retention and deletion.** No retention period is invented here. Deletion and purge execute an approved plan (LB-08), honor legal holds, keep immutable evidence the plan requires, and report completed and excepted copy outcomes; backups age out under the platform backup contract.
- **Subject access, correction and export.** Release 1 handles rights requests manually through the school (`BP-RIGHTS-*` rows are list B, handled by runbook); this feature keeps its records addressable by subject through opaque ids so a later rights operation can find them.
- **Cross-border transfer.** None is claimed. The first school's country is the only supported country (`BP-COUNTRY-PROFILE-EVIDENCE-001`); hosting and subprocessors (Vercel, Supabase, Resend) are listed in the LB-08 matrix; any provider listed in this spec as a candidate is not a subprocessor until enabled.
- **Processor obligations.** Subprocessor changes go through the LB-08 register; provider credentials are custodied per environment; the incident runbook names the notification route.
- **Audit trail.** Append-only audit facts with actor, authority, reason and authoritative time for every protected mutation; denials are logged without protected identifiers; audit export stays disabled in release 1 (`BP-AUDIT-EXPORT-001` is list C).
- **Feature data classes.** Contribution text by minors, moderation reasons, safeguarding evidence (highest class), completion records. Retention executes only an LB-08-approved plan with holds honored; subject access to moderation records is handled manually by the school in release 1.

---

## Documentation & Support

- **API documentation.** Swagger decorators on every endpoint with error codes and examples that contain no real data; `backend/openapi.json` regenerated; the TypeScript and Dart projections regenerated through the pinned scripts.
- **Living references.** Update `docs/architecture/ROUTE_CLASSIFICATION.md` (routes and surface ownership), `docs/architecture/RBAC.md` (capabilities introduced), `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` (any new clause, written before or with its fix) and `scripts/masterpiece/state.json` (round record with `spec_clauses`).
- **Guides.** Teacher/administrator guides for the enabled screens are written only when a profile enables them; release 1 ships none for this feature and states "not available in this release".
- **Runbooks.** One entry per production signal listed in Observability & Operations, including the non-recall boundary for delivered bytes and the manual route when a provider or store is unavailable.
- **Release notes and training.** Dated release-note entries per manifest revision state exactly what is and is not enabled; staff training material is deferred to the enabling profile.
- **Support routes.** Support reads opaque ids and states only; escalation to the owner role for safeguarding or legal matters follows the incident runbook (LB-08).
- **Feature docs.** Moderator guide (what each operation records), appeal guide for authors, and a runbook for suspending an unsafe discussion or unlocking edge while preserving history.

---

## Blueprint Reconciliation

BLUEPRINT.md section 23.3 (Discussion Forum Workflow, topic creation and participation, L6458-6478) and section 23.4 (Course Content Organization, discovery options) hold the three spans behind this feature. They are reconciled as the three ACCEPTED candidates below (`BLUEPRINT_RECONCILIATION.json`, all NORMATIVE, `owner_decision` null). PRODUCT_SPEC splits candidate BP-CAND-0661 into atomic operations, so one candidate maps to fifteen requirement and acceptance rows in this feature's `ac_map`. Canonical Blueprint admission (`INV-VERIFY-056`) is still pending, so nothing here is canonically admitted.

The spans are already consistent with PRODUCT_SPEC: span 1133 says client-side hiding or a generic teacher role is not moderation authority, and span 1136 says a mutable `order` cannot confer access or prove completion. The conflicts below are therefore between those statements and the live schema or code, the Blueprint's own gaps and granularity, or the release profile and owner decisions.

| Candidate | Reviewed outcome | Blueprint spans | Disposition | Requirement in this feature |
|---|---|---|---|---|
| BP-CAND-0660 | Publish topics only to the current authorized class/course audience. | BP-SPAN-1131 (BLUEPRINT.md L6462-6466, 23.3 LMS Workflows / Discussion Forum Workflow) | ACCEPTED | `BP-BLUEPRINT-0660-001` |
| BP-CAND-0661 | Provide explicit report, quarantine, block, safeguarding, correction and appeal transitions for discussion. | BP-SPAN-1133 (BLUEPRINT.md L6469-6476, 23.3 LMS Workflows / Discussion Forum Workflow) | ACCEPTED | `BP-BLUEPRINT-0661-001` |
| BP-CAND-0661 | Provide explicit report, quarantine, block, safeguarding, correction and appeal transitions for discussion. | BP-SPAN-1133 (BLUEPRINT.md L6469-6476, 23.3 LMS Workflows / Discussion Forum Workflow) | ACCEPTED | `BP-BLUEPRINT-0661-APPEAL-001` |
| BP-CAND-0661 | Provide explicit report, quarantine, block, safeguarding, correction and appeal transitions for discussion. | BP-SPAN-1133 (BLUEPRINT.md L6469-6476, 23.3 LMS Workflows / Discussion Forum Workflow) | ACCEPTED | `BP-BLUEPRINT-0661-BLOCK-001` |
| BP-CAND-0661 | Provide explicit report, quarantine, block, safeguarding, correction and appeal transitions for discussion. | BP-SPAN-1133 (BLUEPRINT.md L6469-6476, 23.3 LMS Workflows / Discussion Forum Workflow) | ACCEPTED | `BP-BLUEPRINT-0661-CORRECT-001` |
| BP-CAND-0661 | Provide explicit report, quarantine, block, safeguarding, correction and appeal transitions for discussion. | BP-SPAN-1133 (BLUEPRINT.md L6469-6476, 23.3 LMS Workflows / Discussion Forum Workflow) | ACCEPTED | `BP-BLUEPRINT-0661-ENDORSE-001` |
| BP-CAND-0661 | Provide explicit report, quarantine, block, safeguarding, correction and appeal transitions for discussion. | BP-SPAN-1133 (BLUEPRINT.md L6469-6476, 23.3 LMS Workflows / Discussion Forum Workflow) | ACCEPTED | `BP-BLUEPRINT-0661-ESCALATE-001` |
| BP-CAND-0661 | Provide explicit report, quarantine, block, safeguarding, correction and appeal transitions for discussion. | BP-SPAN-1133 (BLUEPRINT.md L6469-6476, 23.3 LMS Workflows / Discussion Forum Workflow) | ACCEPTED | `BP-BLUEPRINT-0661-LOCK-001` |
| BP-CAND-0661 | Provide explicit report, quarantine, block, safeguarding, correction and appeal transitions for discussion. | BP-SPAN-1133 (BLUEPRINT.md L6469-6476, 23.3 LMS Workflows / Discussion Forum Workflow) | ACCEPTED | `BP-BLUEPRINT-0661-PIN-001` |
| BP-CAND-0661 | Provide explicit report, quarantine, block, safeguarding, correction and appeal transitions for discussion. | BP-SPAN-1133 (BLUEPRINT.md L6469-6476, 23.3 LMS Workflows / Discussion Forum Workflow) | ACCEPTED | `BP-BLUEPRINT-0661-QUARANTINE-001` |
| BP-CAND-0661 | Provide explicit report, quarantine, block, safeguarding, correction and appeal transitions for discussion. | BP-SPAN-1133 (BLUEPRINT.md L6469-6476, 23.3 LMS Workflows / Discussion Forum Workflow) | ACCEPTED | `BP-BLUEPRINT-0661-REPLY-001` |
| BP-CAND-0661 | Provide explicit report, quarantine, block, safeguarding, correction and appeal transitions for discussion. | BP-SPAN-1133 (BLUEPRINT.md L6469-6476, 23.3 LMS Workflows / Discussion Forum Workflow) | ACCEPTED | `BP-BLUEPRINT-0661-REPLY-001` |
| BP-CAND-0661 | Provide explicit report, quarantine, block, safeguarding, correction and appeal transitions for discussion. | BP-SPAN-1133 (BLUEPRINT.md L6469-6476, 23.3 LMS Workflows / Discussion Forum Workflow) | ACCEPTED | `BP-BLUEPRINT-0661-REPORT-001` |
| BP-CAND-0661 | Provide explicit report, quarantine, block, safeguarding, correction and appeal transitions for discussion. | BP-SPAN-1133 (BLUEPRINT.md L6469-6476, 23.3 LMS Workflows / Discussion Forum Workflow) | ACCEPTED | `BP-BLUEPRINT-0661-RETAIN-001` |
| BP-CAND-0662 | Use versioned acyclic prerequisites and authoritative completion for separately enabled sequential unlocking. | BP-SPAN-1136 (BLUEPRINT.md L6499-6508, 23.4 Course Content Organization / Content Modules (Weeks/Topics)) | ACCEPTED | `BP-BLUEPRINT-0662-001` |

### Contradictions and resolutions

| # | BLUEPRINT.md statement / PRODUCT_SPEC position | Conflict with | Resolution | Status |
|---|---|---|---|---|
| 1 | Span 1133 step 2: others "can reply to replies (threaded)". | The span is silent on cross-topic or cross-school parents, locked threads and stale parent policy (a gap, not a contradiction). | Closed by BP-BLUEPRINT-0661-REPLY-AC-001 and BP-BLUEPRINT-0661-FRESH022-AC-001: the server checks parent topic, school, audience and thread state before publication. | RESOLVED (spec gap closed) |
| 2 | Span 1133 step 3: a specifically authorized actor may request the versioned pin, lock or endorsed-answer transitions. | Live baseline table `discussion_forums` carries a mutable `is_locked` Boolean (and the portal renders it); lock is therefore an unversioned flag, not a transition. | Lock, pin and endorse are versioned, attributable transitions; the Boolean leaves the enabled path. | RESOLVED (design); implementation pending D3 |
| 3 | Span 1133 step 4 lists report, hide/quarantine, block, safeguarding escalation, author correction, retention/deletion and appeal in one bullet. | ADR-007 requires one catalogue operation per authorizable effect. | PRODUCT_SPEC splits the bullet into atomic operations (REPORT, QUARANTINE, BLOCK, ESCALATE, CORRECT, APPEAL, RETAIN); "hide/quarantine" is the single QUARANTINE operation. | RESOLVED |
| 4 | Span 1133 step 4: client-side hiding or a generic teacher role is not moderation authority. | A browser-only hide with the direct API still serving the object is the exact failure mode named by BP-BLUEPRINT-0661-AC-001; the live portal and `lms-forums` service have no moderation state at all. | Server visibility state is authoritative and the portal renders it; the 0661 scenario is the test. | RESOLVED (design); implementation pending D3 |
| 5 | Span 1131 step 1: "A currently authorized class/course participant requests a topic draft". | Read broadly it could let any learner publish; the span only authorizes drafting and an "authorized publication transition" separately. | Drafting needs participant authority; publishing needs the publication transition and the profile policy. Which roles may publish in a later profile is a school policy value. | RESOLVED (design) / OPEN: school policy, decision ids `DECISION::BP-BLUEPRINT-0660-001` and `LB-07` |
| 6 | Span 1136: a module aggregate and tags are "design candidates that require a domain/ADR decision before migration". | No accepted domain model for modules or prerequisites exists; ADR-001..007 contain none. | The data model below is a contract proposal; D3 builds graph logic over the existing course/material ordering only and no module-aggregate migration ships until an ADR is accepted. | OPEN: engineering ADR "module and prerequisite aggregate" (not yet opened), attached to decision id `DECISION::BP-BLUEPRINT-0662-001` |
| 7 | Span 1136: a mutable `order` value cannot confer access or prove completion. | Live `course_materials.display_order` (and any module order added later) is a plain mutable integer that could be read as an access rule. | Access derives from the graph and completion evidence only; order is display. | RESOLVED (design) |
| 8 | Span 1136: sequential unlocking requires "offline stale-state and revocation semantics". | LB-18: the first-school portal is online-only, so no offline completion proof exists in release 1. | The stale-proof rule is built and tested server-side; offline proofs are a later profile (BPB-LMS-OFFLINE-EXPERIENCE). | RESOLVED (release 1) |
| 9 | Discussion for the first school. | FIRST_SCHOOL_PORTAL_V1 is staff-only and lists none of these rows; messaging and announcement rows are disabled (OWNER-COMMS-001). | Dormant in release 1; `BP-COMMS-*` rows are unrelated to these LMS rows. | RESOLVED (recorded) |

---

## Acceptance Criteria (Gherkin)

### US-67.1 — Publish a topic only to the current audience

#### Scenario: Revoke a course participant between topic draft and publication (BP-BLUEPRINT-0660-AC-001; BP-BLUEPRINT-0660-001)
*   **Given** participant P drafted a topic in course C
*   **And** P is revoked from course C between the draft and the publication
*   **When** an authorized transition attempts to publish the topic
*   **Then** the publication is denied because the visible audience derives from current server relationships, not from the draft-time audience
*   **And** the draft and its history are retained

#### Scenario: A removed audience member never sees the published topic (BP-BLUEPRINT-0660-AC-001, continued)
*   **Given** participant P drafted a topic in course C and the audience at draft time included learner L
*   **And** learner L is removed from course C before publication
*   **When** an authorized transition publishes the topic for a still-current author
*   **Then** the published version is visible only to the server-derived current audience and excludes L

---

### US-67.2 — Reply within an authorized thread

#### Scenario: Create one attributable reply under current thread policy (BP-BLUEPRINT-0661-REPLY-AC-001; BP-BLUEPRINT-0661-REPLY-001)
*   **Given** I am a participant with current topic, parent-reply and audience authority and the thread is open
*   **When** I create a reply and retry the same request after a lost response, then try replies against a parent in another topic or school, a revoked audience, a locked thread and a stale parent policy
*   **Then** exactly one bounded versioned reply exists with an idempotent receipt
*   **And** every cross-topic, cross-school, revoked, locked or stale-policy attempt is denied before publication
*   **And** an authorized correction retains thread lineage and safeguarding evidence stays in its separate partition

#### Scenario: Reply to an authorized parent reply and quarantine the parent (BP-BLUEPRINT-0661-FRESH022-AC-001; BP-BLUEPRINT-0661-REPLY-001)
*   **Given** reply P1 exists in an open thread and I am a valid participant with a current audience
*   **When** I create a reply to P1, a revoked participant and a cross-topic participant try the same, and then P1 is quarantined
*   **Then** my reply is created and the revoked and cross-topic attempts can neither create nor read it
*   **And** quarantining P1 applies the declared thread visibility policy to my reply
*   **And** authorized correction and appeal evidence for P1 is not erased

---

### US-67.3 — Moderate through explicit versioned transitions

#### Scenario: Hide a reported reply in the browser while the direct API remains accessible (BP-BLUEPRINT-0661-AC-001; BP-BLUEPRINT-0661-001)
*   **Given** a reply was reported and the portal hides it from the list view
*   **When** another authorized client or direct API call requests the reply
*   **Then** the server applies the authoritative moderation state, so the reply is not served to unauthorized readers
*   **And** the case fails acceptance if the direct API still returns the reply while only the browser hides it
*   **And** the moderation, appeal and minimum-evidence controls are in force for the transition

#### Scenario: An authorized report succeeds and a stale or unauthorized report is denied (BP-BLUEPRINT-0661-REPORT-AC-001; BP-BLUEPRINT-0661-REPORT-001)
*   **Given** a discussion contribution at version V3 in an audience I currently belong to
*   **And** I hold the exact report capability for that topic and school
*   **When** I submit a report for contribution version V3 with the minimum evidence, then repeat the identical request, then submit one against stale version V2
*   **Then** the first request records one report transition with actor, reason, base version and authoritative time
*   **And** the repeated request returns the existing transition and creates no second one
*   **And** the stale or unauthorized request is denied with no state change
*   **And** safeguarding evidence stays in its separate partition and the permitted author/appeal projection preserves thread and history without ambient disclosure

#### Scenario: An authorized quarantine succeeds and a stale or unauthorized quarantine is denied (BP-BLUEPRINT-0661-QUARANTINE-AC-001; BP-BLUEPRINT-0661-QUARANTINE-001)
*   **Given** a discussion reported contribution at version V3 in an audience I currently belong to
*   **And** I hold the exact quarantine capability for that topic and school
*   **When** I submit a quarantine for reported contribution version V3 with the minimum evidence, then repeat the identical request, then submit one against stale version V2
*   **Then** the first request records one quarantine transition with actor, reason, base version and authoritative time
*   **And** the repeated request returns the existing transition and creates no second one
*   **And** the stale or unauthorized request is denied with no state change
*   **And** safeguarding evidence stays in its separate partition and the permitted author/appeal projection preserves thread and history without ambient disclosure

#### Scenario: An authorized block succeeds and a stale or unauthorized block is denied (BP-BLUEPRINT-0661-BLOCK-AC-001; BP-BLUEPRINT-0661-BLOCK-001)
*   **Given** a discussion participant interaction at version V3 in an audience I currently belong to
*   **And** I hold the exact block capability for that topic and school
*   **When** I submit a block for participant interaction version V3 with the minimum evidence, then repeat the identical request, then submit one against stale version V2
*   **Then** the first request records one block transition with actor, reason, base version and authoritative time
*   **And** the repeated request returns the existing transition and creates no second one
*   **And** the stale or unauthorized request is denied with no state change
*   **And** safeguarding evidence stays in its separate partition and the permitted author/appeal projection preserves thread and history without ambient disclosure

#### Scenario: An authorized safeguarding escalation succeeds and a stale or unauthorized safeguarding escalation is denied (BP-BLUEPRINT-0661-ESCALATE-AC-001; BP-BLUEPRINT-0661-ESCALATE-001)
*   **Given** a discussion reported contribution at version V3 in an audience I currently belong to
*   **And** I hold the exact escalate capability for that topic and school
*   **When** I submit a safeguarding escalation for reported contribution version V3 with the minimum evidence, then repeat the identical request, then submit one against stale version V2
*   **Then** the first request records one escalate transition with actor, reason, base version and authoritative time
*   **And** the repeated request returns the existing transition and creates no second one
*   **And** the stale or unauthorized request is denied with no state change
*   **And** safeguarding evidence stays in its separate partition and the permitted author/appeal projection preserves thread and history without ambient disclosure

#### Scenario: An authorized correction succeeds and a stale or unauthorized correction is denied (BP-BLUEPRINT-0661-CORRECT-AC-001; BP-BLUEPRINT-0661-CORRECT-001)
*   **Given** a discussion contribution at version V3 in an audience I currently belong to
*   **And** I hold the exact correct capability for that topic and school
*   **When** I submit a correction for contribution version V3 with the minimum evidence, then repeat the identical request, then submit one against stale version V2
*   **Then** the first request records one correct transition with actor, reason, base version and authoritative time
*   **And** the repeated request returns the existing transition and creates no second one
*   **And** the stale or unauthorized request is denied with no state change
*   **And** safeguarding evidence stays in its separate partition and the permitted author/appeal projection preserves thread and history without ambient disclosure

#### Scenario: An authorized appeal succeeds and a stale or unauthorized appeal is denied (BP-BLUEPRINT-0661-APPEAL-AC-001; BP-BLUEPRINT-0661-APPEAL-001)
*   **Given** a discussion moderated contribution at version V3 in an audience I currently belong to
*   **And** I hold the exact appeal capability for that topic and school
*   **When** I submit an appeal for moderated contribution version V3 with the minimum evidence, then repeat the identical request, then submit one against stale version V2
*   **Then** the first request records one appeal transition with actor, reason, base version and authoritative time
*   **And** the repeated request returns the existing transition and creates no second one
*   **And** the stale or unauthorized request is denied with no state change
*   **And** safeguarding evidence stays in its separate partition and the permitted author/appeal projection preserves thread and history without ambient disclosure

---

### US-67.4 — Pin, lock and endorse under current authority

#### Scenario: Pin an eligible contribution then change its audience or quarantine it (BP-BLUEPRINT-0661-PIN-AC-001; BP-BLUEPRINT-0661-PIN-001)
*   **Given** I am an authorized curator and contribution C is eligible in its topic and audience
*   **When** I pin C, then C is quarantined or its audience changes, then a wrong curator or wrong topic or stale version attempts a pin, then I retry my pin
*   **Then** the pin cannot disclose hidden bytes and follows the reviewed visibility rule
*   **And** the wrong curator, topic or version is denied
*   **And** the retry retains exactly one pin transition

#### Scenario: Lock a thread and race a reply (BP-BLUEPRINT-0661-LOCK-AC-001; BP-BLUEPRINT-0661-LOCK-001)
*   **Given** thread T is open and I hold the independent lock capability for its topic and audience
*   **When** I lock T while another participant concurrently submits a reply
*   **Then** no reply commits after the lock took effect unless the declared exception applies
*   **And** reopening requires current separate authority and a wrong topic or audience is denied
*   **And** readable permitted history is retained and not erased

#### Scenario: Endorse the correct answer version under current teaching authority (BP-BLUEPRINT-0661-ENDORSE-AC-001; BP-BLUEPRINT-0661-ENDORSE-001)
*   **Given** a topic has answer version A2 and I hold the current academic endorsement capability for that class
*   **When** I endorse A2, then the author edits the answer, then my teaching authority is revoked, then an unauthorized user attempts an endorsement
*   **Then** the endorsement is recorded for exactly A2 with actor, reason, base version and time
*   **And** the edit and the loss of authority each invalidate the affected endorsement projection
*   **And** the unauthorized or stale endorsement is denied and the original evidence is not erased

---

### US-67.5 — Retain and purge discussion data under an approved plan

#### Scenario: Apply a synthetic approved retention plan (BP-BLUEPRINT-0661-RETAIN-AC-001; BP-BLUEPRINT-0661-RETAIN-001)
*   **Given** a synthetic approved plan names ordinary content, held evidence and a protected safeguarding record
*   **And** the worker holds the separate retention capability
*   **When** the worker executes the plan
*   **Then** only the permitted copy set is deleted and thread integrity is preserved
*   **And** ordinary access to the sealed safeguarding record is denied and the lawful hold is preserved
*   **And** every copy has a recorded completed or excepted outcome and no retention period is invented by the code

---

### US-67.6 — Unlock modules only through an acyclic prerequisite graph

#### Scenario: Create a prerequisite cycle or stale completion proof and reorder modules (BP-BLUEPRINT-0662-AC-001; BP-BLUEPRINT-0662-001)
*   **Given** module A requires B and module B requires A, and a learner has a cached completion proof for A that is stale or revoked
*   **When** the teacher saves the graph, reorders the modules in the layout, and the learner opens A
*   **Then** the cycle is rejected at save with the offending edge named, and neither layout order nor cached completion grants access
*   **And** a known revocation or stale offline completion does not unlock
*   **And** an authorized override corrects an erroneous prerequisite or completion version through an accessible path and the history is retained

---

## Test Coverage Map

One row per `ac_map` entry of every graph task; the same rows are in `features/anchors/BPB-LMS-DISCUSSION-UNLOCKING.json`. A case named here that does not exist yet is the contract name the implementer creates (describe + test title); it is not a claim that the case exists today.

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| Revoke a course participant between topic draft and publication | PRODUCT-D1-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0660-001 | BP-BLUEPRINT-0660-AC-001 | `SPEC-CASE requirement-trace` |
| Hide a reported reply in the browser while the direct API remains accessible | PRODUCT-D1-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-001 | BP-BLUEPRINT-0661-AC-001 | `SPEC-CASE requirement-trace` |
| An authorized appeal succeeds and a stale or unauthorized appeal is denied | PRODUCT-D1-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-APPEAL-001 | BP-BLUEPRINT-0661-APPEAL-AC-001 | `SPEC-CASE requirement-trace` |
| An authorized block succeeds and a stale or unauthorized block is denied | PRODUCT-D1-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-BLOCK-001 | BP-BLUEPRINT-0661-BLOCK-AC-001 | `SPEC-CASE requirement-trace` |
| An authorized correction succeeds and a stale or unauthorized correction is denied | PRODUCT-D1-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-CORRECT-001 | BP-BLUEPRINT-0661-CORRECT-AC-001 | `SPEC-CASE requirement-trace` |
| Endorse the correct answer version under current teaching authority | PRODUCT-D1-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-ENDORSE-001 | BP-BLUEPRINT-0661-ENDORSE-AC-001 | `SPEC-CASE requirement-trace` |
| An authorized safeguarding escalation succeeds and a stale or unauthorized safeguarding escalation is denied | PRODUCT-D1-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-ESCALATE-001 | BP-BLUEPRINT-0661-ESCALATE-AC-001 | `SPEC-CASE requirement-trace` |
| Lock a thread and race a reply | PRODUCT-D1-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-LOCK-001 | BP-BLUEPRINT-0661-LOCK-AC-001 | `SPEC-CASE requirement-trace` |
| Pin an eligible contribution then change its audience or quarantine it | PRODUCT-D1-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-PIN-001 | BP-BLUEPRINT-0661-PIN-AC-001 | `SPEC-CASE requirement-trace` |
| An authorized quarantine succeeds and a stale or unauthorized quarantine is denied | PRODUCT-D1-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-QUARANTINE-001 | BP-BLUEPRINT-0661-QUARANTINE-AC-001 | `SPEC-CASE requirement-trace` |
| Create one attributable reply under current thread policy | PRODUCT-D1-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-REPLY-001 | BP-BLUEPRINT-0661-REPLY-AC-001 | `SPEC-CASE requirement-trace` |
| Reply to an authorized parent reply and quarantine the parent | PRODUCT-D1-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-REPLY-001 | BP-BLUEPRINT-0661-FRESH022-AC-001 | `SPEC-CASE requirement-trace` |
| An authorized report succeeds and a stale or unauthorized report is denied | PRODUCT-D1-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-REPORT-001 | BP-BLUEPRINT-0661-REPORT-AC-001 | `SPEC-CASE requirement-trace` |
| Apply a synthetic approved retention plan | PRODUCT-D1-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-RETAIN-001 | BP-BLUEPRINT-0661-RETAIN-AC-001 | `SPEC-CASE requirement-trace` |
| Create a prerequisite cycle or stale completion proof and reorder modules | PRODUCT-D1-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0662-001 | BP-BLUEPRINT-0662-AC-001 | `SPEC-CASE requirement-trace` |
| Revoke a course participant between topic draft and publication | PRODUCT-D2-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0660-001 | BP-BLUEPRINT-0660-AC-001 | `JEST-CASE backend/src/common/graph-lms-discussion-unlocking-policy-helper.spec.ts::graph-lms-discussion-unlocking policy helper BP-BLUEPRINT-0660-AC-001: Revoke a course participant between topic draft and publication` |
| Hide a reported reply in the browser while the direct API remains accessible | PRODUCT-D2-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-001 | BP-BLUEPRINT-0661-AC-001 | `JEST-CASE backend/src/common/graph-lms-discussion-unlocking-policy-helper.spec.ts::graph-lms-discussion-unlocking policy helper BP-BLUEPRINT-0661-AC-001: Hide a reported reply in the browser while the direct API remains accessible` |
| An authorized appeal succeeds and a stale or unauthorized appeal is denied | PRODUCT-D2-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-APPEAL-001 | BP-BLUEPRINT-0661-APPEAL-AC-001 | `JEST-CASE backend/src/common/graph-lms-discussion-unlocking-policy-helper.spec.ts::graph-lms-discussion-unlocking policy helper BP-BLUEPRINT-0661-APPEAL-AC-001: An authorized appeal succeeds and a stale or unauthorized appeal is denied` |
| An authorized block succeeds and a stale or unauthorized block is denied | PRODUCT-D2-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-BLOCK-001 | BP-BLUEPRINT-0661-BLOCK-AC-001 | `JEST-CASE backend/src/common/graph-lms-discussion-unlocking-policy-helper.spec.ts::graph-lms-discussion-unlocking policy helper BP-BLUEPRINT-0661-BLOCK-AC-001: An authorized block succeeds and a stale or unauthorized block is denied` |
| An authorized correction succeeds and a stale or unauthorized correction is denied | PRODUCT-D2-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-CORRECT-001 | BP-BLUEPRINT-0661-CORRECT-AC-001 | `JEST-CASE backend/src/common/graph-lms-discussion-unlocking-policy-helper.spec.ts::graph-lms-discussion-unlocking policy helper BP-BLUEPRINT-0661-CORRECT-AC-001: An authorized correction succeeds and a stale or unauthorized correction is denied` |
| Endorse the correct answer version under current teaching authority | PRODUCT-D2-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-ENDORSE-001 | BP-BLUEPRINT-0661-ENDORSE-AC-001 | `JEST-CASE backend/src/common/graph-lms-discussion-unlocking-policy-helper.spec.ts::graph-lms-discussion-unlocking policy helper BP-BLUEPRINT-0661-ENDORSE-AC-001: Endorse the correct answer version under current teaching authority` |
| An authorized safeguarding escalation succeeds and a stale or unauthorized safeguarding escalation is denied | PRODUCT-D2-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-ESCALATE-001 | BP-BLUEPRINT-0661-ESCALATE-AC-001 | `JEST-CASE backend/src/common/graph-lms-discussion-unlocking-policy-helper.spec.ts::graph-lms-discussion-unlocking policy helper BP-BLUEPRINT-0661-ESCALATE-AC-001: An authorized safeguarding escalation succeeds and a stale or unauthorized safeguarding escalation is denied` |
| Lock a thread and race a reply | PRODUCT-D2-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-LOCK-001 | BP-BLUEPRINT-0661-LOCK-AC-001 | `JEST-CASE backend/src/common/graph-lms-discussion-unlocking-policy-helper.spec.ts::graph-lms-discussion-unlocking policy helper BP-BLUEPRINT-0661-LOCK-AC-001: Lock a thread and race a reply` |
| Pin an eligible contribution then change its audience or quarantine it | PRODUCT-D2-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-PIN-001 | BP-BLUEPRINT-0661-PIN-AC-001 | `JEST-CASE backend/src/common/graph-lms-discussion-unlocking-policy-helper.spec.ts::graph-lms-discussion-unlocking policy helper BP-BLUEPRINT-0661-PIN-AC-001: Pin an eligible contribution then change its audience or quarantine it` |
| An authorized quarantine succeeds and a stale or unauthorized quarantine is denied | PRODUCT-D2-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-QUARANTINE-001 | BP-BLUEPRINT-0661-QUARANTINE-AC-001 | `JEST-CASE backend/src/common/graph-lms-discussion-unlocking-policy-helper.spec.ts::graph-lms-discussion-unlocking policy helper BP-BLUEPRINT-0661-QUARANTINE-AC-001: An authorized quarantine succeeds and a stale or unauthorized quarantine is denied` |
| Create one attributable reply under current thread policy | PRODUCT-D2-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-REPLY-001 | BP-BLUEPRINT-0661-REPLY-AC-001 | `JEST-CASE backend/src/common/graph-lms-discussion-unlocking-policy-helper.spec.ts::graph-lms-discussion-unlocking policy helper BP-BLUEPRINT-0661-REPLY-AC-001: Create one attributable reply under current thread policy` |
| Reply to an authorized parent reply and quarantine the parent | PRODUCT-D2-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-REPLY-001 | BP-BLUEPRINT-0661-FRESH022-AC-001 | `JEST-CASE backend/src/common/graph-lms-discussion-unlocking-policy-helper.spec.ts::graph-lms-discussion-unlocking policy helper BP-BLUEPRINT-0661-FRESH022-AC-001: Reply to an authorized parent reply and quarantine the parent` |
| An authorized report succeeds and a stale or unauthorized report is denied | PRODUCT-D2-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-REPORT-001 | BP-BLUEPRINT-0661-REPORT-AC-001 | `JEST-CASE backend/src/common/graph-lms-discussion-unlocking-policy-helper.spec.ts::graph-lms-discussion-unlocking policy helper BP-BLUEPRINT-0661-REPORT-AC-001: An authorized report succeeds and a stale or unauthorized report is denied` |
| Apply a synthetic approved retention plan | PRODUCT-D2-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-RETAIN-001 | BP-BLUEPRINT-0661-RETAIN-AC-001 | `JEST-CASE backend/src/common/graph-lms-discussion-unlocking-policy-helper.spec.ts::graph-lms-discussion-unlocking policy helper BP-BLUEPRINT-0661-RETAIN-AC-001: Apply a synthetic approved retention plan` |
| Create a prerequisite cycle or stale completion proof and reorder modules | PRODUCT-D2-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0662-001 | BP-BLUEPRINT-0662-AC-001 | `JEST-CASE backend/src/common/graph-lms-discussion-unlocking-policy-helper.spec.ts::graph-lms-discussion-unlocking policy helper BP-BLUEPRINT-0662-AC-001: Create a prerequisite cycle or stale completion proof and reorder modules` |
| Revoke a course participant between topic draft and publication | PRODUCT-D3-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0660-001 | BP-BLUEPRINT-0660-AC-001 | `JEST-CASE backend/src/lms/lms-forums.service.spec.ts::BPB-LMS-DISCUSSION-UNLOCKING D3 server primitives BP-BLUEPRINT-0660-AC-001: Revoke a course participant between topic draft and publication` |
| Hide a reported reply in the browser while the direct API remains accessible | PRODUCT-D3-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-001 | BP-BLUEPRINT-0661-AC-001 | `JEST-CASE backend/src/lms/lms-forums.service.spec.ts::BPB-LMS-DISCUSSION-UNLOCKING D3 server primitives BP-BLUEPRINT-0661-AC-001: Hide a reported reply in the browser while the direct API remains accessible` |
| An authorized appeal succeeds and a stale or unauthorized appeal is denied | PRODUCT-D3-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-APPEAL-001 | BP-BLUEPRINT-0661-APPEAL-AC-001 | `JEST-CASE backend/src/lms/lms-forums.service.spec.ts::BPB-LMS-DISCUSSION-UNLOCKING D3 server primitives BP-BLUEPRINT-0661-APPEAL-AC-001: An authorized appeal succeeds and a stale or unauthorized appeal is denied` |
| An authorized block succeeds and a stale or unauthorized block is denied | PRODUCT-D3-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-BLOCK-001 | BP-BLUEPRINT-0661-BLOCK-AC-001 | `JEST-CASE backend/src/lms/lms-forums.service.spec.ts::BPB-LMS-DISCUSSION-UNLOCKING D3 server primitives BP-BLUEPRINT-0661-BLOCK-AC-001: An authorized block succeeds and a stale or unauthorized block is denied` |
| An authorized correction succeeds and a stale or unauthorized correction is denied | PRODUCT-D3-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-CORRECT-001 | BP-BLUEPRINT-0661-CORRECT-AC-001 | `JEST-CASE backend/src/lms/lms-forums.service.spec.ts::BPB-LMS-DISCUSSION-UNLOCKING D3 server primitives BP-BLUEPRINT-0661-CORRECT-AC-001: An authorized correction succeeds and a stale or unauthorized correction is denied` |
| Endorse the correct answer version under current teaching authority | PRODUCT-D3-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-ENDORSE-001 | BP-BLUEPRINT-0661-ENDORSE-AC-001 | `JEST-CASE backend/src/lms/lms-forums.service.spec.ts::BPB-LMS-DISCUSSION-UNLOCKING D3 server primitives BP-BLUEPRINT-0661-ENDORSE-AC-001: Endorse the correct answer version under current teaching authority` |
| An authorized safeguarding escalation succeeds and a stale or unauthorized safeguarding escalation is denied | PRODUCT-D3-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-ESCALATE-001 | BP-BLUEPRINT-0661-ESCALATE-AC-001 | `JEST-CASE backend/src/lms/lms-forums.service.spec.ts::BPB-LMS-DISCUSSION-UNLOCKING D3 server primitives BP-BLUEPRINT-0661-ESCALATE-AC-001: An authorized safeguarding escalation succeeds and a stale or unauthorized safeguarding escalation is denied` |
| Lock a thread and race a reply | PRODUCT-D3-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-LOCK-001 | BP-BLUEPRINT-0661-LOCK-AC-001 | `JEST-CASE backend/src/lms/lms-forums.service.spec.ts::BPB-LMS-DISCUSSION-UNLOCKING D3 server primitives BP-BLUEPRINT-0661-LOCK-AC-001: Lock a thread and race a reply` |
| Pin an eligible contribution then change its audience or quarantine it | PRODUCT-D3-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-PIN-001 | BP-BLUEPRINT-0661-PIN-AC-001 | `JEST-CASE backend/src/lms/lms-forums.service.spec.ts::BPB-LMS-DISCUSSION-UNLOCKING D3 server primitives BP-BLUEPRINT-0661-PIN-AC-001: Pin an eligible contribution then change its audience or quarantine it` |
| An authorized quarantine succeeds and a stale or unauthorized quarantine is denied | PRODUCT-D3-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-QUARANTINE-001 | BP-BLUEPRINT-0661-QUARANTINE-AC-001 | `JEST-CASE backend/src/lms/lms-forums.service.spec.ts::BPB-LMS-DISCUSSION-UNLOCKING D3 server primitives BP-BLUEPRINT-0661-QUARANTINE-AC-001: An authorized quarantine succeeds and a stale or unauthorized quarantine is denied` |
| Create one attributable reply under current thread policy | PRODUCT-D3-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-REPLY-001 | BP-BLUEPRINT-0661-REPLY-AC-001 | `JEST-CASE backend/src/lms/lms-forums.service.spec.ts::BPB-LMS-DISCUSSION-UNLOCKING D3 server primitives BP-BLUEPRINT-0661-REPLY-AC-001: Create one attributable reply under current thread policy` |
| Reply to an authorized parent reply and quarantine the parent | PRODUCT-D3-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-REPLY-001 | BP-BLUEPRINT-0661-FRESH022-AC-001 | `JEST-CASE backend/src/lms/lms-forums.service.spec.ts::BPB-LMS-DISCUSSION-UNLOCKING D3 server primitives BP-BLUEPRINT-0661-FRESH022-AC-001: Reply to an authorized parent reply and quarantine the parent` |
| An authorized report succeeds and a stale or unauthorized report is denied | PRODUCT-D3-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-REPORT-001 | BP-BLUEPRINT-0661-REPORT-AC-001 | `JEST-CASE backend/src/lms/lms-forums.service.spec.ts::BPB-LMS-DISCUSSION-UNLOCKING D3 server primitives BP-BLUEPRINT-0661-REPORT-AC-001: An authorized report succeeds and a stale or unauthorized report is denied` |
| Apply a synthetic approved retention plan | PRODUCT-D3-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-RETAIN-001 | BP-BLUEPRINT-0661-RETAIN-AC-001 | `JEST-CASE backend/src/lms/lms-coverage-gaps.spec.ts::BPB-LMS-DISCUSSION-UNLOCKING D3 server primitives BP-BLUEPRINT-0661-RETAIN-AC-001: Apply a synthetic approved retention plan` |
| Create a prerequisite cycle or stale completion proof and reorder modules | PRODUCT-D3-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0662-001 | BP-BLUEPRINT-0662-AC-001 | `JEST-CASE backend/src/lms/material-progress.service.spec.ts::BPB-LMS-DISCUSSION-UNLOCKING D3 server primitives BP-BLUEPRINT-0662-AC-001: Create a prerequisite cycle or stale completion proof and reorder modules` |
| Revoke a course participant between topic draft and publication | PRODUCT-D4-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0660-001 | BP-BLUEPRINT-0660-AC-001 | `VITEST-CASE apps/portal/src/pages/lms/DiscussionForums.test.tsx::BPB-LMS-DISCUSSION-UNLOCKING D4 joined journey BP-BLUEPRINT-0660-AC-001: Revoke a course participant between topic draft and publication` — **UNPROVEN / STRANDED (OP-DEDUP P7, 2026-11-18)**: this anchor case no longer exists. `POST /lms/forums/:forumId/topics` is now served by the feature 68 topic model, which has no draft/publication step, so no D4 joined journey proves this criterion until port task P7 (duplicate-routes.md) lands. The replacement portal test `OP-DEDUP-FU-PORTAL-F68-CREATE` proves only the feature 68 create shape and does not satisfy this criterion. |
| Hide a reported reply in the browser while the direct API remains accessible | PRODUCT-D4-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-001 | BP-BLUEPRINT-0661-AC-001 | `VITEST-CASE apps/portal/src/pages/lms/ForumDetail.test.tsx::BPB-LMS-DISCUSSION-UNLOCKING D4 joined journey BP-BLUEPRINT-0661-AC-001: Hide a reported reply in the browser while the direct API remains accessible` |
| An authorized appeal succeeds and a stale or unauthorized appeal is denied | PRODUCT-D4-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-APPEAL-001 | BP-BLUEPRINT-0661-APPEAL-AC-001 | `VITEST-CASE apps/portal/src/pages/lms/ForumDetail.test.tsx::BPB-LMS-DISCUSSION-UNLOCKING D4 joined journey BP-BLUEPRINT-0661-APPEAL-AC-001: An authorized appeal succeeds and a stale or unauthorized appeal is denied` |
| An authorized block succeeds and a stale or unauthorized block is denied | PRODUCT-D4-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-BLOCK-001 | BP-BLUEPRINT-0661-BLOCK-AC-001 | `JEST-CASE backend/src/lms/lms-forums.controller.spec.ts::BPB-LMS-DISCUSSION-UNLOCKING D4 joined journey BP-BLUEPRINT-0661-BLOCK-AC-001: An authorized block succeeds and a stale or unauthorized block is denied` |
| An authorized correction succeeds and a stale or unauthorized correction is denied | PRODUCT-D4-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-CORRECT-001 | BP-BLUEPRINT-0661-CORRECT-AC-001 | `VITEST-CASE apps/portal/src/pages/lms/ForumDetail.test.tsx::BPB-LMS-DISCUSSION-UNLOCKING D4 joined journey BP-BLUEPRINT-0661-CORRECT-AC-001: An authorized correction succeeds and a stale or unauthorized correction is denied` |
| Endorse the correct answer version under current teaching authority | PRODUCT-D4-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-ENDORSE-001 | BP-BLUEPRINT-0661-ENDORSE-AC-001 | `VITEST-CASE apps/portal/src/pages/lms/ForumDetail.test.tsx::BPB-LMS-DISCUSSION-UNLOCKING D4 joined journey BP-BLUEPRINT-0661-ENDORSE-AC-001: Endorse the correct answer version under current teaching authority` |
| An authorized safeguarding escalation succeeds and a stale or unauthorized safeguarding escalation is denied | PRODUCT-D4-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-ESCALATE-001 | BP-BLUEPRINT-0661-ESCALATE-AC-001 | `JEST-CASE backend/src/lms/lms-forums.controller.spec.ts::BPB-LMS-DISCUSSION-UNLOCKING D4 joined journey BP-BLUEPRINT-0661-ESCALATE-AC-001: An authorized safeguarding escalation succeeds and a stale or unauthorized safeguarding escalation is denied` |
| Lock a thread and race a reply | PRODUCT-D4-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-LOCK-001 | BP-BLUEPRINT-0661-LOCK-AC-001 | `JEST-CASE backend/src/lms/lms-forums.controller.spec.ts::BPB-LMS-DISCUSSION-UNLOCKING D4 joined journey BP-BLUEPRINT-0661-LOCK-AC-001: Lock a thread and race a reply` |
| Pin an eligible contribution then change its audience or quarantine it | PRODUCT-D4-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-PIN-001 | BP-BLUEPRINT-0661-PIN-AC-001 | `VITEST-CASE apps/portal/src/pages/lms/ForumDetail.test.tsx::BPB-LMS-DISCUSSION-UNLOCKING D4 joined journey BP-BLUEPRINT-0661-PIN-AC-001: Pin an eligible contribution then change its audience or quarantine it` |
| An authorized quarantine succeeds and a stale or unauthorized quarantine is denied | PRODUCT-D4-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-QUARANTINE-001 | BP-BLUEPRINT-0661-QUARANTINE-AC-001 | `JEST-CASE backend/src/lms/lms-forums.controller.spec.ts::BPB-LMS-DISCUSSION-UNLOCKING D4 joined journey BP-BLUEPRINT-0661-QUARANTINE-AC-001: An authorized quarantine succeeds and a stale or unauthorized quarantine is denied` |
| Create one attributable reply under current thread policy | PRODUCT-D4-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-REPLY-001 | BP-BLUEPRINT-0661-REPLY-AC-001 | `JEST-CASE backend/src/lms/lms-forums.controller.spec.ts::BPB-LMS-DISCUSSION-UNLOCKING D4 joined journey BP-BLUEPRINT-0661-REPLY-AC-001: Create one attributable reply under current thread policy` |
| Reply to an authorized parent reply and quarantine the parent | PRODUCT-D4-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-REPLY-001 | BP-BLUEPRINT-0661-FRESH022-AC-001 | `JEST-CASE backend/src/lms/lms-forums.controller.spec.ts::BPB-LMS-DISCUSSION-UNLOCKING D4 joined journey BP-BLUEPRINT-0661-FRESH022-AC-001: Reply to an authorized parent reply and quarantine the parent` |
| An authorized report succeeds and a stale or unauthorized report is denied | PRODUCT-D4-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-REPORT-001 | BP-BLUEPRINT-0661-REPORT-AC-001 | `VITEST-CASE apps/portal/src/pages/lms/ForumDetail.test.tsx::BPB-LMS-DISCUSSION-UNLOCKING D4 joined journey BP-BLUEPRINT-0661-REPORT-AC-001: An authorized report succeeds and a stale or unauthorized report is denied` |
| Apply a synthetic approved retention plan | PRODUCT-D4-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-RETAIN-001 | BP-BLUEPRINT-0661-RETAIN-AC-001 | `JEST-CASE backend/src/lms/lms-forums.controller.spec.ts::BPB-LMS-DISCUSSION-UNLOCKING D4 joined journey BP-BLUEPRINT-0661-RETAIN-AC-001: Apply a synthetic approved retention plan` |
| Create a prerequisite cycle or stale completion proof and reorder modules | PRODUCT-D4-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0662-001 | BP-BLUEPRINT-0662-AC-001 | `JEST-CASE backend/src/lms/material-progress.controller.spec.ts::BPB-LMS-DISCUSSION-UNLOCKING D4 joined journey BP-BLUEPRINT-0662-AC-001: Create a prerequisite cycle or stale completion proof and reorder modules` |
| Revoke a course participant between topic draft and publication | PRODUCT-D5-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0660-001 | BP-BLUEPRINT-0660-AC-001 | `JEST-CASE backend/src/common/graph-lms-discussion-unlocking-acceptance.spec.ts::graph-lms-discussion-unlocking acceptance BP-BLUEPRINT-0660-AC-001: Revoke a course participant between topic draft and publication` |
| Hide a reported reply in the browser while the direct API remains accessible | PRODUCT-D5-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-001 | BP-BLUEPRINT-0661-AC-001 | `JEST-CASE backend/src/common/graph-lms-discussion-unlocking-acceptance.spec.ts::graph-lms-discussion-unlocking acceptance BP-BLUEPRINT-0661-AC-001: Hide a reported reply in the browser while the direct API remains accessible` |
| An authorized appeal succeeds and a stale or unauthorized appeal is denied | PRODUCT-D5-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-APPEAL-001 | BP-BLUEPRINT-0661-APPEAL-AC-001 | `JEST-CASE backend/src/common/graph-lms-discussion-unlocking-acceptance.spec.ts::graph-lms-discussion-unlocking acceptance BP-BLUEPRINT-0661-APPEAL-AC-001: An authorized appeal succeeds and a stale or unauthorized appeal is denied` |
| An authorized block succeeds and a stale or unauthorized block is denied | PRODUCT-D5-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-BLOCK-001 | BP-BLUEPRINT-0661-BLOCK-AC-001 | `JEST-CASE backend/src/common/graph-lms-discussion-unlocking-acceptance.spec.ts::graph-lms-discussion-unlocking acceptance BP-BLUEPRINT-0661-BLOCK-AC-001: An authorized block succeeds and a stale or unauthorized block is denied` |
| An authorized correction succeeds and a stale or unauthorized correction is denied | PRODUCT-D5-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-CORRECT-001 | BP-BLUEPRINT-0661-CORRECT-AC-001 | `JEST-CASE backend/src/common/graph-lms-discussion-unlocking-acceptance.spec.ts::graph-lms-discussion-unlocking acceptance BP-BLUEPRINT-0661-CORRECT-AC-001: An authorized correction succeeds and a stale or unauthorized correction is denied` |
| Endorse the correct answer version under current teaching authority | PRODUCT-D5-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-ENDORSE-001 | BP-BLUEPRINT-0661-ENDORSE-AC-001 | `JEST-CASE backend/src/common/graph-lms-discussion-unlocking-acceptance.spec.ts::graph-lms-discussion-unlocking acceptance BP-BLUEPRINT-0661-ENDORSE-AC-001: Endorse the correct answer version under current teaching authority` |
| An authorized safeguarding escalation succeeds and a stale or unauthorized safeguarding escalation is denied | PRODUCT-D5-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-ESCALATE-001 | BP-BLUEPRINT-0661-ESCALATE-AC-001 | `JEST-CASE backend/src/common/graph-lms-discussion-unlocking-acceptance.spec.ts::graph-lms-discussion-unlocking acceptance BP-BLUEPRINT-0661-ESCALATE-AC-001: An authorized safeguarding escalation succeeds and a stale or unauthorized safeguarding escalation is denied` |
| Lock a thread and race a reply | PRODUCT-D5-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-LOCK-001 | BP-BLUEPRINT-0661-LOCK-AC-001 | `JEST-CASE backend/src/common/graph-lms-discussion-unlocking-acceptance.spec.ts::graph-lms-discussion-unlocking acceptance BP-BLUEPRINT-0661-LOCK-AC-001: Lock a thread and race a reply` |
| Pin an eligible contribution then change its audience or quarantine it | PRODUCT-D5-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-PIN-001 | BP-BLUEPRINT-0661-PIN-AC-001 | `JEST-CASE backend/src/common/graph-lms-discussion-unlocking-acceptance.spec.ts::graph-lms-discussion-unlocking acceptance BP-BLUEPRINT-0661-PIN-AC-001: Pin an eligible contribution then change its audience or quarantine it` |
| An authorized quarantine succeeds and a stale or unauthorized quarantine is denied | PRODUCT-D5-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-QUARANTINE-001 | BP-BLUEPRINT-0661-QUARANTINE-AC-001 | `JEST-CASE backend/src/common/graph-lms-discussion-unlocking-acceptance.spec.ts::graph-lms-discussion-unlocking acceptance BP-BLUEPRINT-0661-QUARANTINE-AC-001: An authorized quarantine succeeds and a stale or unauthorized quarantine is denied` |
| Create one attributable reply under current thread policy | PRODUCT-D5-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-REPLY-001 | BP-BLUEPRINT-0661-REPLY-AC-001 | `JEST-CASE backend/src/common/graph-lms-discussion-unlocking-acceptance.spec.ts::graph-lms-discussion-unlocking acceptance BP-BLUEPRINT-0661-REPLY-AC-001: Create one attributable reply under current thread policy` |
| Reply to an authorized parent reply and quarantine the parent | PRODUCT-D5-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-REPLY-001 | BP-BLUEPRINT-0661-FRESH022-AC-001 | `JEST-CASE backend/src/common/graph-lms-discussion-unlocking-acceptance.spec.ts::graph-lms-discussion-unlocking acceptance BP-BLUEPRINT-0661-FRESH022-AC-001: Reply to an authorized parent reply and quarantine the parent` |
| An authorized report succeeds and a stale or unauthorized report is denied | PRODUCT-D5-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-REPORT-001 | BP-BLUEPRINT-0661-REPORT-AC-001 | `JEST-CASE backend/src/common/graph-lms-discussion-unlocking-acceptance.spec.ts::graph-lms-discussion-unlocking acceptance BP-BLUEPRINT-0661-REPORT-AC-001: An authorized report succeeds and a stale or unauthorized report is denied` |
| Apply a synthetic approved retention plan | PRODUCT-D5-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0661-RETAIN-001 | BP-BLUEPRINT-0661-RETAIN-AC-001 | `JEST-CASE backend/src/common/graph-lms-discussion-unlocking-acceptance.spec.ts::graph-lms-discussion-unlocking acceptance BP-BLUEPRINT-0661-RETAIN-AC-001: Apply a synthetic approved retention plan` |
| Create a prerequisite cycle or stale completion proof and reorder modules | PRODUCT-D5-BPB-LMS-DISCUSSION-UNLOCKING | BP-BLUEPRINT-0662-001 | BP-BLUEPRINT-0662-AC-001 | `JEST-CASE backend/src/common/graph-lms-discussion-unlocking-acceptance.spec.ts::graph-lms-discussion-unlocking acceptance BP-BLUEPRINT-0662-AC-001: Create a prerequisite cycle or stale completion proof and reorder modules` |

Anchor sufficiency rule: one anchor proves one AC in full. Where an AC has several sentences, the named test asserts every sentence through the Gherkin scenarios that cite it (including the "continued" scenarios); a test that proves only one half does not satisfy the anchor. Existing specs named in D3/D4 anchors are baseline patterns only, and every anchored case is created or extended with its contract title.

---

## Agent implementation request

Copy when asking the implementing agent to build this feature (`@` this file):

```text
Implement Feature 67 (BPB-LMS-DISCUSSION-UNLOCKING) from @features/feature-67-lms-discussion-unlocking.md on branch `feature/67-lms-discussion-unlocking`.

Start from `backend/src/lms/lms-forums.*` and the portal `ForumDetail`/`DiscussionForums` pages; migrate raw SQL to predicated queries and split new logic into `-helper.ts`/`-guard.ts` files (services 200 lines, controllers 150, portal 300). Build the transition engine once (operation, object, version, authority, idempotency) and reuse it for all moderation operations. Do not build the module/prerequisite aggregate beyond a contract-level graph until the module ADR is accepted. Never hand-edit generated clients.

Layer order: D2 policy-input boundary (backend/src/common/graph-lms-discussion-unlocking-policy-helper.ts) -> D3 server primitives -> D4 joined journey -> D5 acceptance (backend/src/common/graph-lms-discussion-unlocking-acceptance.spec.ts).
Map every Gherkin scenario in the Test Coverage Map to the exact anchor named there; create each named case; run the canonical checks (never skip or todo a case).
Backend verification: docker info first, then node scripts/canonical-backend-verification.mjs run, then check. Portal: pnpm --filter @brightpath/portal test. Regenerate OpenAPI (cd backend && npm run swagger:export) and the TS/Dart client projections only through the pinned generation scripts.
Obey CLAUDE.md: tenant plus school/resource predicate on every backend query, DTO validation on every endpoint, MUI v7 for web, no Supabase business calls from clients, god-file caps (services 200, controllers 150, portal 300).
Every operation stays disabled unless an approved release profile lists it; the first-school profile lists none of this feature (see Release Status).
Do not implement behavior that is not in this spec. If the spec is wrong, stop and report the contradiction with its requirement id.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-LMS-DISCUSSION-UNLOCKING.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPB-LMS-DISCUSSION-UNLOCKING`: `backend/src/lms/lms-discussion-unlocking.controller.ts`, `backend/src/lms/lms-discussion-unlocking.helper.ts`, `backend/src/lms/dto/lms-discussion-unlocking.dto.ts`

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated
- [ ] isolation / authorization negative tests pass
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] a mutation test shows that removing the audience re-derivation, the lock-version ordering, the idempotency check or the cycle check makes the named anchor fail
- [ ] a contract test proves the direct API never serves what moderation hides
- [ ] safeguarding partition access is proven unreachable from ordinary reads, counters and exports
- [ ] hostile rich-text fixtures (script, event handlers, `javascript:` links, over-length, over-depth) are rejected with `400` and never stored, with a mutation proof on the sanitiser
- [ ] write-path reconciliation recorded in the task catalogue before D3 starts

---

## Out of Scope

- Forum, topic and reply record models and lifecycle: `BPB-LMS-FORUM-MODEL`.
- Messaging and announcements (`BP-MESSAGE-*`, `BP-ANNOUNCEMENT-001`) and communication safety rows (`BP-COMMS-*`): the communication features, disabled in release 1.
- Safeguarding case management beyond opening a sealed escalation record: separate safeguarding workflow features.
- Notification delivery for replies: provider features; no push, SMS or email provider is enabled in release 1 (OWNER-PROVIDER-001 option A).
- Engagement analytics, leaderboards and recognition: `BPB-LMS-ANALYTICS-RECOGNITION`.
- Offline authoring of replies and offline unlock proofs: `BPB-LMS-OFFLINE-EXPERIENCE`.
- The module/course-structure ADR and migration; AI moderation; automated profanity filters.
- Any retention period, appeal deadline or blocking duration (policy values from LB-07/LB-08).
- Native Flutter discussion screens.

---

## Release Status

- **FIRST_SCHOOL_PORTAL_V1 (draft profile):** none of this feature's requirement rows is listed. The profile's 141 pilot-template atomic rows are partitioned 46 proposed ENABLED (draft, unapproved) (list A), 45 owner-decision candidates (list B) and 50 disabled (list C); the 614 `FULL_SCOPE_PROPOSAL_UNAPPROVED` rows, which hold every `BP-BLUEPRINT-06xx` LMS row cited here, stay disabled. The profile cohort is staff only (no learner or guardian access), web portal only, and online-only (LB-18).
- **Waiting on owner decisions:** the rows become candidates only through a later release profile that names its learner and guardian actors (LB-04, LB-08), its file policy (OWNER-FILE-001 option C and the D3-FILE-FORMATS scanner policy) and each provider (OWNER-PROVIDER-001 decided Option A, Resend email only; any other provider needs a reopened decision and a separate profile). The decisions of 2026-10-07 were made under the owner's delegation and are not owner-approved until the owner signs the receipts.
- **Post-launch:** this feature is to be delivered as dormant, non-activating contracts and server primitives (the intended design, not a statement of what exists today; none of it is enabled). Nothing here may be reachable in the first-school build; disabled routes answer the single registered disabled-operation response at the server (today `503 RELEASE_AUTHORITY_UNAVAILABLE`; target `404 RELEASE.OPERATION.DISABLED`, decided O-53-4; `BP-RELEASE-AC-001`) and knowing a URL does not bypass that.
- **Rows in this feature:** `BP-BLUEPRINT-0660`, `0661`, `0661-APPEAL`, `0661-BLOCK`, `0661-CORRECT`, `0661-ENDORSE`, `0661-ESCALATE`, `0661-LOCK`, `0661-PIN`, `0661-QUARANTINE`, `0661-REPLY`, `0661-REPORT`, `0661-RETAIN`, `0662` (full-scope proposal, disabled). Disabled-until: a profile names learner actors, moderation roles, a safeguarding process and counsel-approved retention values; sequential unlocking additionally needs the module ADR.

**Activation blockers from the register (generated).** 14 of the 14 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? For this feature the honest answer is: it produces a VERIFIED, dormant, non-activating implementation; it cannot produce PRODUCTION-COMPLETE for `FIRST_SCHOOL_PORTAL_V1`, because none of its rows is listed there, and this spec does not pretend otherwise.

**1. Specification integrity.** Evidence that this is the correct, current, complete-enough expression of the intended outcome:
- Every requirement and acceptance criterion of the five graph tasks appears in Functional Requirements, the Gherkin section and the Test Coverage Map; `features/check_specs.py` and the anchor file (`features/anchors/BPB-LMS-DISCUSSION-UNLOCKING.json`) prove one anchor per `ac_map` entry per task.
- Each statement traces to its Blueprint span(s) through `docs/architecture/BLUEPRINT_RECONCILIATION.json` (all ACCEPTED, `owner_decision` null) and to the owner decisions and draft profile named under Blueprint Reconciliation; every contradiction there is RESOLVED with its reason or OPEN with an owner.
- Falsifiers (evidence that would prove this specification wrong): an independent LB-06 review that finds an AC outside the feature's intent or a missing AC; a school or counsel decision (LB-04, LB-07, LB-08) that contradicts an assumption stated here; a retained measurement on the named device showing a stated behavior is infeasible; an owner decision that enables a row differently from the Release Status section; a new ADR (for example the module aggregate or the transition engine) that changes a stated boundary. Any of these reopens the spec before the zero anchor.
- **Feature falsifiers.** Counsel or the school ruling that learner-to-learner discussion is not allowed for minors; a module ADR that changes the unlocking aggregate; evidence that a one-moderator school cannot satisfy separation of duties.

**2. Implementation conformance.** The chain requirement -> AC -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control:

| Requirement | AC | Decision | Implementation boundary | Independent evidence |
|---|---|---|---|---|
| BP-BLUEPRINT-0660-001 | BP-BLUEPRINT-0660-AC-001 | DECISION-783cbd9bc68025ecb690, DECISION-dd0868a418cb64b237e3 | PRODUCT-D2..D5-BPB-LMS-DISCUSSION-UNLOCKING | BP-CAND-0660; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0661-001 | BP-BLUEPRINT-0661-AC-001 | DECISION-783cbd9bc68025ecb690, DECISION-dd0868a418cb64b237e3 | PRODUCT-D2..D5-BPB-LMS-DISCUSSION-UNLOCKING | BP-CAND-0661; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0661-APPEAL-001 | BP-BLUEPRINT-0661-APPEAL-AC-001 | DECISION-783cbd9bc68025ecb690, DECISION-dd0868a418cb64b237e3 | PRODUCT-D2..D5-BPB-LMS-DISCUSSION-UNLOCKING | BP-CAND-0661; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0661-BLOCK-001 | BP-BLUEPRINT-0661-BLOCK-AC-001 | DECISION-783cbd9bc68025ecb690, DECISION-dd0868a418cb64b237e3 | PRODUCT-D2..D5-BPB-LMS-DISCUSSION-UNLOCKING | BP-CAND-0661; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0661-CORRECT-001 | BP-BLUEPRINT-0661-CORRECT-AC-001 | DECISION-783cbd9bc68025ecb690, DECISION-dd0868a418cb64b237e3 | PRODUCT-D2..D5-BPB-LMS-DISCUSSION-UNLOCKING | BP-CAND-0661; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0661-ENDORSE-001 | BP-BLUEPRINT-0661-ENDORSE-AC-001 | DECISION-783cbd9bc68025ecb690, DECISION-dd0868a418cb64b237e3 | PRODUCT-D2..D5-BPB-LMS-DISCUSSION-UNLOCKING | BP-CAND-0661; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0661-ESCALATE-001 | BP-BLUEPRINT-0661-ESCALATE-AC-001 | DECISION-783cbd9bc68025ecb690, DECISION-dd0868a418cb64b237e3 | PRODUCT-D2..D5-BPB-LMS-DISCUSSION-UNLOCKING | BP-CAND-0661; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0661-LOCK-001 | BP-BLUEPRINT-0661-LOCK-AC-001 | DECISION-783cbd9bc68025ecb690, DECISION-dd0868a418cb64b237e3 | PRODUCT-D2..D5-BPB-LMS-DISCUSSION-UNLOCKING | BP-CAND-0661; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0661-PIN-001 | BP-BLUEPRINT-0661-PIN-AC-001 | DECISION-783cbd9bc68025ecb690, DECISION-dd0868a418cb64b237e3 | PRODUCT-D2..D5-BPB-LMS-DISCUSSION-UNLOCKING | BP-CAND-0661; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0661-QUARANTINE-001 | BP-BLUEPRINT-0661-QUARANTINE-AC-001 | DECISION-783cbd9bc68025ecb690, DECISION-dd0868a418cb64b237e3 | PRODUCT-D2..D5-BPB-LMS-DISCUSSION-UNLOCKING | BP-CAND-0661; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0661-REPLY-001 | BP-BLUEPRINT-0661-REPLY-AC-001 | DECISION-783cbd9bc68025ecb690, DECISION-dd0868a418cb64b237e3 | PRODUCT-D2..D5-BPB-LMS-DISCUSSION-UNLOCKING | BP-CAND-0661; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0661-REPLY-001 | BP-BLUEPRINT-0661-FRESH022-AC-001 | DECISION-783cbd9bc68025ecb690, DECISION-dd0868a418cb64b237e3 | PRODUCT-D2..D5-BPB-LMS-DISCUSSION-UNLOCKING | BP-CAND-0661; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0661-REPORT-001 | BP-BLUEPRINT-0661-REPORT-AC-001 | DECISION-783cbd9bc68025ecb690, DECISION-dd0868a418cb64b237e3 | PRODUCT-D2..D5-BPB-LMS-DISCUSSION-UNLOCKING | BP-CAND-0661; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0661-RETAIN-001 | BP-BLUEPRINT-0661-RETAIN-AC-001 | DECISION-783cbd9bc68025ecb690, DECISION-dd0868a418cb64b237e3 | PRODUCT-D2..D5-BPB-LMS-DISCUSSION-UNLOCKING | BP-CAND-0661; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0662-001 | BP-BLUEPRINT-0662-AC-001 | DECISION-783cbd9bc68025ecb690, DECISION-dd0868a418cb64b237e3 | PRODUCT-D2..D5-BPB-LMS-DISCUSSION-UNLOCKING | BP-CAND-0662; anchors in the Test Coverage Map |

- **Production signals:** discussion_audience_denied, moderation_appeal_age and prerequisite_cycle_denied.
- **Recovery control:** Suspend unsafe discussion/unlocking edges, preserve learner and moderation history and correct through the versioned graph and appeal paths.
- **Verification statement (plan):** Exercise revoked topic audiences, reporting/blocking/appeal and cyclic/stale module prerequisites; assert minimum disclosure and no access or completion from mutable ordering.
- **Detected:** the signals above plus the D5 acceptance cases (`backend/src/common/graph-lms-discussion-unlocking-acceptance.spec.ts`). **Contained:** release-profile gating and the ADR-007 kill switch deny the operation at the server; disabled routes answer the single registered disabled-operation response (`RELEASE.OPERATION.DISABLED`, feature 53 O-53-4 (decided 2026-10-09); today `503 RELEASE_AUTHORITY_UNAVAILABLE`). **Reversed:** remove the operation from the profile; retained records are never dropped; compensating records (supersession, correction) repair state without rewriting history.

**3. Completion path.**
- **IMPLEMENTED:** D2 policy-input boundary, D3 server primitives and D4 journey code merged through a PR to `dev`.
- **VERIFIED:** every anchor in the Test Coverage Map is green in its canonical check on the exact tree (canonical backend battery, portal tests, OpenAPI freshness).
- **CODE-CONVERGED:** the frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H (MASTERPIECE_WORKFLOW).
- **RELEASE-READY:** not claimable for `FIRST_SCHOOL_PORTAL_V1` (rows not listed). It becomes possible only when a later release profile lists the rows and the artifact, migration, configuration, recovery, security and operational evidence for that profile are ready.
- **PRODUCTION-COMPLETE:** only after deployment of such a profile, with the critical journey and the signals above healthy through the observation window and follow-ups owned.
- **FIXED-NOT-LIVE until then, with named owner actions:** (a) the owner signs the profile receipts and approves a later profile that lists these rows; (b) the school names the actors and policy values it owns (LB-04, LB-07); (c) counsel approves the privacy, consent and retention values (LB-08); (d) where a file or provider is involved, the owner decisions OWNER-FILE-001 / OWNER-PROVIDER-001 are reopened for that profile. Nothing here is called deployed or closed before those actions.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
