# Feature: LMS Assignment Model: anchors, policy, formats, attempts and results

**Feature ID:** 65
**BrightPath feature:** BPB-LMS-ASSIGNMENT-MODEL
**Branch pattern:** `feature/65-lms-assignment-model`
**Status:** Draft
**Created:** 2026-10-09
**Input:** A school assigns coursework through one exact delivery anchor with an immutable assessment policy, and every submitted attempt, receipt, lateness fact and result stays separate, versioned and recoverable, so that no learner work or grade is ever lost or silently rewritten
**Graph tasks:** PRODUCT-D1-BPB-LMS-ASSIGNMENT-MODEL (spec) · PRODUCT-D2..D5-BPB-LMS-ASSIGNMENT-MODEL (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-15](feature-15-durable-process.md) `PRODUCT-D3-BPA-DURABLE-PROCESS` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): BPA-DURABLE-PROCESS (idempotent durable-intent primitive, D3); BPA-ACADEMIC-STRUCTURE and BPA-LEARNER-MEMBERSHIP (class, subject, offering and enrolment relationships); BPB-API-FILE-ISSUANCE and [feature 15](feature-15-durable-process.md) (file reservation, scan and attach primitives incl. BP-FILE-ATTACH-001 / BP-BLUEPRINT-0638, only for the file format)
**Related:** PRODUCT_SPEC BP-BLUEPRINT-0634..0637, 0639..0641 (each with its -AC-001); BLUEPRINT.md §23 spans BP-SPAN-1090..1098; ADR-005, ADR-006, ADR-007; OWNER-FILE-001 (files disabled in release 1), LB-07 (school policy), LB-18 (online-only); sibling features [64](feature-64-lms-assignment-journey.md) BPB-LMS-ASSIGNMENT-JOURNEY (consumes this model), [71](feature-71-lms-quiz-model.md) BPB-LMS-QUIZ-MODEL, [66](feature-66-lms-content.md) BPB-LMS-CONTENT

---

## User Stories

### US-65.1: Create an assignment on exactly one delivery anchor
**As a** class teacher or lecturer with a current staff assignment  
**I want to** create an assignment that belongs to exactly one tertiary course offering or one K-12 class-plus-subject pair in my own school  
**So that** the assignment can never be unscoped, multiply scoped or leak into another school

**Priority:** P1  
**Independent test:** POST an assignment with no anchor, with both anchors, and with a class and a subject from different schools; every request is refused before any row exists  
**Acceptance scenarios:** see ### US-65.1 under Acceptance Criteria

### US-65.2: Publish with an immutable assessment policy
**As a** teacher publishing coursework  
**I want to** the due window, maximum score and unit, component weight and extension, lateness, correction and appeal rules to bind to an immutable assessment policy at publication  
**So that** later changes are reasoned supersessions and no mutable penalty column can alter what learners were promised

**Priority:** P1  
**Independent test:** Publish valid and invalid assignments; then change the due window after publication and observe a superseding extension record, not an edit  
**Acceptance scenarios:** see ### US-65.2 under Acceptance Criteria

### US-65.3: Enforce submission format and attachment policy
**As a** school administrator  
**I want to** each assignment to accept only its approved submission format (text, link, quiz or file) and attachment category, enforced by the server  
**So that** an uploader role, filename or title can never override byte, signature, count, accessibility or transfer-mode limits

**Priority:** P1  
**Independent test:** Submit a prohibited file type and a wrong-type payload under a valid assignment; both refuse with typed errors  
**Acceptance scenarios:** see ### US-65.3 under Acceptance Criteria

### US-65.4: Retain versioned attempts and authoritative receipts
**As a** learner (later profile) and auditor  
**I want to** each submission attempt to have one stable identity, an authoritative receipt that a retry cannot replace, and every resubmission, withdrawal and correction retained  
**So that** a lost response, duplicate send or resubmission never loses or duplicates work and the original evidence stays retrievable by authorized audit

**Priority:** P1  
**Independent test:** Retry a submit with the same idempotency key, then resubmit and withdraw; one attempt identity and the first receipt persist and prior bytes remain retrievable  
**Acceptance scenarios:** see ### US-65.4 under Acceptance Criteria

### US-65.5: Keep lateness facts apart from immutable results
**As a** teacher and moderator  
**I want to** lateness facts and submitted content to stay separate from the reviewed result record that carries grader, rubric, score, publication and correction history  
**So that** a late arrival never rewrites a score and no penalty exists without its own authorized decision

**Priority:** P2  
**Independent test:** Submit after the deadline and observe a lateness fact and an unchanged result; apply a penalty only through an authorized consequence record  
**Acceptance scenarios:** see ### US-65.5 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-BLUEPRINT-0634-001; control prerequisite; BP-BLUEPRINT-0634-AC-001): An assignment MUST carry exactly one approved delivery anchor: one tertiary course-offering reference, or one K-12 class-plus-subject composite whose members share the same tenant and leaf-school scope. Absent anchors, both anchor families, or a class and subject from different schools MUST be rejected before any assignment row, attempt slot or notification exists.
- **FR-002** (BP-BLUEPRINT-0635-001; control prerequisite; BP-BLUEPRINT-0635-AC-001): Assignment windows, maximum score with exact unit and precision, optional assessment-plan component weight and the submission/extension/lateness policy version MUST bind to an immutable assessment policy at publication. A nonpositive or wrong-unit maximum, unapproved component weight, ambiguous school-local interval, or a missing accommodation, extension, lateness, correction or appeal rule MUST block publication; later changes MUST be reasoned superseding extensions or corrections and MUST NOT introduce a mutable penalty or percentage.
- **FR-003** (BP-BLUEPRINT-0636-001; control prerequisite; BP-BLUEPRINT-0636-AC-001): Each enabled submission format (text, link, quiz, file) MUST reject a wrong payload type or a stale creator assignment before publication. File reservation MUST enforce the approved byte, signature, count, accessibility and transfer-mode limits and a separate acceptance step; an allowed filename or an uploader title MUST NOT override them. In the first-school profile files are disabled (OWNER-FILE-001), so the code path stays dormant and the unactivated D3-FILE ceilings are not widened.
- **FR-004** (BP-BLUEPRINT-0637-001; atomic requirement; BP-BLUEPRINT-0637-AC-001): A submitted attempt MUST have one stable attempt identity, assignment version, base version and idempotency key, and an authoritative receipt (canonical instant, school-local value with timezone/calendar version, and a distinct client capture time) that a retry cannot replace. Lifecycle starts at a non-submitted draft and moves through submitted, withdrawn, superseded and corrected with actor, time and reason; grading, return and result publication are separate result states, never submission states.
- **FR-005** (BP-BLUEPRINT-0639-001; control prerequisite; BP-BLUEPRINT-0639-AC-001): Lateness MUST be a derived fact bound to exact receipt, deadline and extension versions, kept separate from submitted content and from any result. A result record MUST bind grader, rubric, moderation, exact score and unit, publication and correction history; changing submission metadata MUST NOT rewrite either authoritative record, and a penalty MUST NOT exist without its own approved decision.
- **FR-006** (BP-BLUEPRINT-0640-001; control prerequisite; BP-BLUEPRINT-0640-AC-001): The approved submission format MUST require exactly one matching accepted object, text value or validated external resource, or only the explicit composite the policy allows. Empty, wrong-type and competing payloads MUST fail before commit while an allowed draft is retained.
- **FR-007** (BP-BLUEPRINT-0641-001; atomic requirement; BP-BLUEPRINT-0641-AC-001): Every submitted, resubmitted, withdrawn and corrected attempt version MUST be preserved; the latest projection may change but the previous submitted bytes and outcome provenance MUST remain retrievable by authorized audit.
- **FR-008** (OWNER-GRANT-001, provisional 2026-12-23; feature 30 FR-072): The capabilities `lms.assignment.publish`, `lms.assignment.extend`, `lms.assignment.lateness.read` and `lms.assignment.lateness.decide` MUST be held only through the one reader of a school capability, at the school of the assignment being acted on: the grant source is asked with that school, and a grant at another school, another tenant, an ended, revoked or absent grant, or an impersonated request MUST be refused before the service runs. An assignment with no school MUST be refused. No role or administrator status confers any of them. **AS-AM8**: each refusal differs from an admission through the real route in one fact.
- **FR-009** (OWNER-GRANT-001, PROVISIONAL 2026-12-30; open owner question): Creating and withdrawing an attempt MUST each keep its exact capability (`lms.assignment.attempt.create`, `lms.assignment.attempt.withdraw`). Neither is in the school capability catalogue, so no stored grant or role holds it and both routes refuse every caller before the service runs, as on `dev`. Whether they are instead the learner's own right is undecided; until the owner confirms it in writing, no change may admit a caller to either route. **AS-AM9**: a learner who can submit is refused both, with no attempt created or withdrawn.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0634-001`, `BP-BLUEPRINT-0635-001`, `BP-BLUEPRINT-0636-001`, `BP-BLUEPRINT-0639-001`, `BP-BLUEPRINT-0640-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-BLUEPRINT-0637-001`, `BP-BLUEPRINT-0641-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- The existing LMS (`backend/src/lms/`, `backend/src/assignments/`, portal `pages/lms/`) is a partial, mutable implementation. This feature specifies the target contract and the work to bring it to the Blueprint-reconciled shape; it does not assert the current code meets it.
- Existing code facts that this feature changes: `lms_assignments` keeps `is_published` (Boolean), `allow_late_submission` (Boolean) and `late_penalty_percent` (Decimal(5,2)) as mutable columns; `assignment_submissions` is one mutable row per learner; `lms-submit-policy.helper.ts` compares `due_date` and derives a `late` status; the anchor columns `course_id`, `course_offering_id`, `class_id`, `subject_id` are all nullable with no XOR constraint. `lms-library-authorization-boundary.spec.ts` ("r123-000427 binds assignment, material, and forum creates to the referenced class school") already covers part of the cross-school case and is the baseline, not the full proof.
- Per `CLAUDE.md` the backend Prisma client uses `service_role` and bypasses RLS: every query in this feature carries explicit tenant and leaf-school (and, where applicable, assignment and learner) predicates; RLS is defense in depth only.
- Money-like or score values use exact decimal and are serialized as strings (`@db.Decimal` serializes to a JSON string); no floating-point arithmetic is used for score or component totals.
- Local-time fields store the school-local value, the timezone/calendar version and the canonical UTC instant; a bare timestamp never defines availability, due or receipt time.
- Anchor test names that do not exist in the repository yet are the contract names defined by the Test Coverage Map.
- The file submission format reuses the D3-FILE lifecycle (reserve, transfer, confirm, scan, usable, attach); this feature adds no storage constants and activates none.

## Edge Cases

- Assignment anchored to a class whose subject was later moved to another school: reads fail closed with a typed scope error; existing attempts remain retrievable by audit.
- Class-plus-subject pair present but the creator's staff assignment version is stale (revoked or reassigned): publication refused, draft kept.
- Due interval that falls in a daylight-saving gap/overlap or a calendar change: the ambiguous local interval blocks publication until disambiguated (inclusive/exclusive semantics are explicit).
- A maximum score of 0 or below is rejected; publication requires a positive maximum bound to the immutable assessment/rubric version (span 1091), and a negative or wrong-unit value is refused the same way.
- Two simultaneous submits with the same idempotency key: one attempt, one receipt; two different keys in a single-attempt policy: the second is refused with the existing outcome.
- Submit exactly at the due instant: not late (boundary instant is school-local and explicit about inclusive/exclusive).
- A client capture time that is hours before the server receipt (offline-composed work): both are retained; neither replaces the other.
- A payload of type text on a link-only assignment, an empty string, or a whitespace-only value: rejected, draft retained.
- Resubmission after the attempt allowance is exhausted: refused; prior attempts untouched.
- Withdrawal after a result was published: the submission state changes; the published result is not edited, a superseding result follows through the result path.
- Disabled operation (profile lists none of these rows): the single registered disabled-operation response (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4) before any domain read; no side effect and no existence leak.

## Success Criteria

- **SC-001**: Every Gherkin scenario has at least one automated test at the anchor named in the Test Coverage Map before merge.
- **SC-002**: Zero assignment rows can exist with zero or more than one delivery anchor, or with anchor members from different schools (database constraint and service check both proved by negative tests).
- **SC-003**: Zero published assignments exist without a bound immutable policy version; zero mutable penalty columns are read by any code path.
- **SC-004**: A replayed submit (same idempotency key, any number of retries) yields exactly one attempt and exactly one receipt whose instant never changes.
- **SC-005**: Every prior submitted version remains retrievable by an authorized audit read after resubmission, withdrawal and correction (property test over a generated sequence of transitions).
- **SC-006**: Production signals `submission_payload_invalid`, `assignment_version_conflict` and `attempt_duplicate_suppressed` are emitted with opaque identifiers only and carry no learner content.

---

## Data Ownership & Isolation

Tenant and leaf-school scope derive from the authenticated principal's server-side grant (ADR-006), never from a body field.

| Rule | Requirement |
|------|-------------|
| **Anchor scope** | The tertiary offering or the K-12 class and subject all share the caller's tenant and one leaf school; the service re-derives school from the anchor row and compares it to the grant. |
| **Creator authority** | A creator needs a current staff assignment to that class/subject or offering plus the exact assignment-authoring capability; role rank or a teacher title grants nothing. Creator assignment version is stored on the assignment. |
| **Learner access** | A learner reads and submits only for an assignment whose audience relationship is current (enrolment version) in the same school; guardian reads need a current learner relationship, purpose and publication grant (BP-BLUEPRINT-0627). No learner or guardian actor is enabled in release 1. |
| **Cross-scope access** | A resource that exists in another tenant or school answers as not found (404), never 403, so existence is not confirmed. |
| **Result and lateness aggregates** | Graders, reviewers and moderators belong to the immutable result aggregate; they are not columns on the submission. Reading results needs the result-read capability. |
| **Delegation ceiling** | A delegate cannot grant a capability they do not hold; a head of department sees only assigned departments. |
| **RLS** | New tables enable RLS with tenant isolation policies as defense in depth; the backend still predicates tenant, school, assignment and learner explicitly. |

---

## Key Entities

- **Assignment**: the coursework definition; one delivery anchor; draft/published lifecycle as versioned transitions; bound policy and rubric versions; creator principal and staff-assignment version.
- **Assignment policy version**: immutable window, maximum score/unit/precision, assessment-plan component reference, extension/lateness/correction/appeal rule set.
- **Attempt**: a learner's stable attempt identity with assignment, base and idempotency identifiers.
- **Attempt version**: one immutable submitted, withdrawn, superseded or corrected content state with actor, time and reason.
- **Submission receipt**: authoritative canonical instant, school-local value, timezone/calendar version and separate client capture time.
- **Lateness fact**: derived from receipt, deadline and extension versions; never a penalty.
- **Extension / correction record**: reasoned, versioned supersession of the due window or terms.
- **Result record**: grader, rubric, moderation, exact score/unit, publication and correction history (separate aggregate).
- **Attachment reference**: opaque BrightPath file id only (no URL), when the file format is enabled.

---

## API Requirements

All endpoints are NestJS operations behind the ADR-005 session principal plus an exact capability and relationship check (a role label or rank never grants authority); DTOs use class-validator; Swagger decorators are required; lists paginate (limit at most 100); effectful mutations require an `Idempotency-Key` and a durable intent. Disabled operations are absent from the build or are refused by the release-admission layer before any domain read with the single registered disabled-operation response (today `ReleaseAdmissionGuard` answers `503`); they never answer a mix of statuses and never reveal whether the assignment exists.

| Method | Path | Purpose | Notes |
|--------|------|---------|-------|
| `POST` | `/lms/assignments` | Create a draft assignment | Body DTO carries anchor fields only; server derives tenant, school, creator and assignment version. 400 `ASSIGNMENT_ANCHOR_INVALID` for none/both/cross-school; 404 for foreign scope. |
| `PATCH` | `/lms/assignments/:id` | Edit a draft | Draft only; published edits are refused with 409 `ASSIGNMENT_PUBLISHED_IMMUTABLE`. |
| `POST` | `/lms/assignments/:id/publish` | Publish and bind policy | 422 listing failing policy inputs; idempotent; compare-and-set on `base_version` (409 `ASSIGNMENT_VERSION_CONFLICT`). |
| `POST` | `/lms/assignments/:id/extensions` | Reasoned superseding extension/correction | Requires reason, authority and base version; never edits the original policy. |
| `POST` | `/lms/assignments/:id/attempts` | Create/continue a draft attempt | Server allocates the attempt identity; caller cannot choose it. |
| `POST` | `/lms/assignments/:id/submit` | Submit an attempt | Idempotent; 400 `SUBMISSION_PAYLOAD_INVALID` for empty/wrong-type/competing payloads (draft kept); returns the original receipt on replay. |
| `POST` | `/lms/assignments/:id/attempts/:attemptId/withdraw` | Withdraw an attempt | Versioned transition with reason. |
| `GET` | `/lms/assignments/:id/attempts/:attemptId/versions` | Audit read of prior versions | Audit capability only; paginated. |
| `GET` | `/lms/assignments/:id/lateness` | Lateness facts | Facts only; result consequence is a separate resource. |

Existing routes (`POST /lms/assignments`, `PATCH /lms/assignments/:id`, `POST /lms/assignments/:id/submit`, `/assignments/*`) are migrated onto this contract; any request that reaches the file-upload or multipart direct-insert path in release 1 is denied. Rate limits: submit, publish, extension and attempt creation each have a limiter keyed on the verified principal and tenant, with an atomic counter shared across Vercel instances that fails closed on counter-store failure and answers `429` with the registered retry semantics (SECURITY_SPEC 1.2); idempotent replays of the same key are answered from the stored result and do not consume the limit. Numeric limits are measured profile values. Error bodies never echo submitted content.

**Payload bounds (DTO, whitelisted, `forbidNonWhitelisted`):** `text` is plain text (no HTML; rich text only through the central allowlist sanitizer if a later policy approves it) with a maximum length taken from the policy version and a hard server ceiling (recommended default 50,000 characters, OPEN below); `link` is an absolute `https:` URL of at most 2,048 characters, validated syntactically only, never fetched by the server (no SSRF surface); an attachment is an opaque BrightPath file id only; `reason` fields are 1..500 characters; score values are decimal strings with the policy precision, never JSON numbers.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI v7, `sx`/`styled`): `AssignmentsDashboard` (teacher authoring and list) and `AssignmentSubmissions` (attempt and receipt view). No native screen is declared by any of this feature's graph tasks (no `apps/flutter` path), so native assignment screens are out of scope here.

- **Authoring form:** anchor chooser limited to the caller's school; the maximum-score field takes a unit and precision; policy section lists the required rules; Publish is disabled with an inline list of missing inputs.
- **Loading:** skeleton rows. **Empty:** "No assignments yet." with the authoring action if the caller holds the capability. **Error:** `Alert severity="error"` with the typed message. **Denied:** a neutral "This area is not available" state with no existence leak.
- **Offline:** the first-school portal is online-only (LB-18): an explicit offline banner, no local save; unsaved text is lost and the UI says so.
- **Receipt:** shows canonical receipt time with school-local value and a distinct "captured on device at" line when present; a replayed submit shows the same receipt.
- **Accessibility:** WCAG 2.2 AA; labels on every control; error summary focused on submit failure; touch targets at least 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception); date/time pickers keyboard operable; no color-only status.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

All changes are migrations in `supabase/migrations/` named `YYYYMMDDHHMMSS_description.sql`, reversible, RLS enabled, `tenant_id` and `organization_id` (leaf school) on every table. Names below are the contract; column types follow `schema.prisma` conventions (`@db.Date` vs `@db.Timestamptz` verified on the correct model before any date change).

| Table | Key columns and rules |
|-------|----------------------|
| `lms_assignments` (extend) | live table has no `organization_id`: add it (leaf school, NOT NULL after backfill) so every query can predicate tenant and school; add `anchor_kind` and a CHECK that exactly one of (`course_offering_id`) or (`class_id` AND `subject_id`) is set; composite FK ensuring school equality of anchor members; `course_id` is not an approved anchor and is excluded from the CHECK and removed from the enabled path; `creator_assignment_version`; remove reads of `late_penalty_percent`/`allow_late_submission`/`is_published` from the enabled path (kept readable only until a migration drops them). |
| `lms_assignment_policy_versions` | immutable; `assignment_id`, `version`, `max_score numeric`, `score_unit`, `precision`, `due_local`, `tz_calendar_version`, `due_instant`, `component_ref`, `extension_rule_ref`, `lateness_rule_ref`, `correction_rule_ref`, `appeal_rule_ref`; UPDATE/DELETE revoked. |
| `lms_assignment_transitions` | append-only publish/extension/correction events with actor, authority, base_version, reason, authoritative time. |
| `lms_assignment_attempts` (named apart from feature 71's `lms_quiz_attempts`) | unique (`tenant_id`,`organization_id`,`assignment_id`,`student_id`,`attempt_no`); server-allocated `attempt_no`; `idempotency_key`; audience relationship version. |
| `assignment_submissions` (legacy) | live table has no `organization_id`, carries `graded_by`, `graded_at`, `score`, `letter_grade`, `feedback` and `file_urls Json`, and is unique per (assignment, learner); it becomes a read-only projection and none of those columns is read or written on the enabled path. |
| `lms_attempt_versions` | immutable content versions; `state` in (`draft`,`submitted`,`withdrawn`,`superseded`,`corrected`); payload type enum (`file`,`text`,`link`); exactly-one-payload CHECK; opaque file id or validated link or text. |
| `lms_submission_receipts` | one per attempt version submitted; canonical instant, local value, tz/calendar version, nullable client capture time; immutable. |
| `lms_lateness_facts` | derived facts bound to receipt, deadline and extension versions; no penalty column. |
| `lms_results` | immutable result versions in a separate aggregate (grader, rubric, moderation, score/unit, publication, correction). Owned by the result features; this feature only forbids submission-side result columns. |

Generic `created_at`/`updated_at` timestamps are server instants and never authority for availability, receipt, submission or publication. Result and answer-key style data use narrower partitions with their own RLS.

---

## Security, Privacy & Offline

- **Threats:** cross-school anchor smuggling; double-anchor ambiguity; editing policy after publication to hurt a learner; replacing a receipt on retry; payload-type confusion; upload-role bypass of file limits; lateness silently turning into a score change; deleting prior attempts to hide evidence; existence leaks through 403 vs 404.
- **PII classes:** learner identity and submitted content (education records of minors); staff identity; result data. Logs and signals carry opaque identifiers only, never submitted text or file names.
- **Audit events:** assignment created, published, extended, corrected; attempt created, submitted, withdrawn, superseded, corrected; refusal events for anchor, payload and version conflicts. Each protected mutation writes its audit fact in the same transaction (`BP-AUDIT-ATOMICITY-001`).
- **Production signals:** `submission_payload_invalid`, `assignment_version_conflict`, `attempt_duplicate_suppressed`; recovery: retain draft and reservation evidence, expose typed correction or reconciliation, resubmit under the same intended attempt where policy permits.
- **Idempotency:** durable intent per submit and per publish (BPA-DURABLE-PROCESS); `attempt_duplicate_suppressed` counts replays.
- **Offline:** release 1 is online-only; no queued write, IndexedDB or service-worker retention of submissions (LB-18). A later offline profile must name an allowlisted `submit_attempt` operation record with explicit pending/conflicted/indeterminate states; arbitrary HTTP mutations are never queued, and the client capture time never overrides the authoritative receipt.
- **Files:** disabled in release 1 (OWNER-FILE-001). Dormant limits stay at the unactivated ceilings (assignments pdf, jpeg, png, webp, gif, doc, docx, xlsx, pptx up to 50 MB) and are not widened; a scanner policy must be named before any activation.

---

## Non-Functional Requirements

- **Performance:** no numeric latency, bundle, memory or battery budget is approved yet (OWNER-UX-001 question 1: thresholds are frozen from measurement, not set in advance). This feature supplies the measurement cases and records the numbers it obtains on the named low-end Android phone (new, at most 3 GB RAM, current Chrome) and on a constrained mobile profile no better than Lighthouse "Slow 4G" (about 1.6 Mbps, 150 ms round trip); any threshold it proposes is a versioned profile value, not a constant in code.
- **Scale and bounds:** every list endpoint paginates with a hard maximum of 100 per page; no unbounded result set; page tokens are opaque and tenant-scoped. Per-school record volumes are measured in the first school, not assumed here.
- **Availability and RPO/RTO:** no new availability promise. Effectful mutations use durable idempotent intents so a retry after a lost response reconciles to the original outcome; the recovery point for committed records follows the platform backup contract and states no tighter figure than the platform evidences. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent.
- **Localisation:** English only in release 1 (OWNER-UX-001); text is externalised so later locales need no code change; dates are school-local with the stored timezone/calendar version; no currency is involved.
- **Accessibility:** WCAG 2.2 AA on every enabled screen; keyboard and screen-reader operable; touch targets at least 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception); text alternatives and captions where media exist.
- **Data retention:** no retention period is invented here. Retention, legal hold and deletion plans come from the counsel-approved matrix (LB-08); this feature only requires that purge executes an approved plan, honors holds and reports completed and excepted copy outcomes.
- **Feature-specific:** an assignment list for a class returns at most 100 rows per page and the authoring screen must remain usable on the named low-end phone; the submit path must complete or reconcile over the constrained profile without double-submitting (measured, thresholds frozen from measurement).
- **Exact arithmetic:** maximum score, component weight and any total use exact decimal with an explicit unit and precision; no floating-point comparison anywhere in policy validation.

---

## Observability & Operations

- **Logging:** structured, redacted logs; identifiers are opaque UUIDs; no learner content, answers, names, tokens, capability URLs or provider secrets are logged. Authorization denials are logged without protected identifiers or payloads (CLAUDE.md rule 8).
- **Audit:** every protected mutation writes its audit fact in the same transaction (`BP-AUDIT-ATOMICITY-001`); audit rows are append-only with UPDATE/DELETE revoked.
- **Signals:** the production signals named below are emitted by the server with tenant-safe, low-cardinality dimensions only; each has a named owner and threshold in the runbook before activation (thresholds are profile values, not invented here).
- **Runbook entries:** one entry per signal giving detection, containment, the authorized correction path and the user-visible state; support staff read opaque ids and states only and never see protected evidence without the separate capability.
- **Kill switch:** release admission (ADR-007) disables the operation at the server; the runbook states how to restrict the tenant without deleting records.
- **Metrics:** `submission_payload_invalid` (count by reason code), `assignment_version_conflict` (count), `attempt_duplicate_suppressed` (count), `submission_indeterminate_age` (oldest unreconciled submit), `lateness_review_age`, `result_publication_conflict`.
- **Alerts:** an indeterminate submission older than its profile threshold pages the on-call; a spike of anchor refusals for one tenant raises a support ticket, not a page.
- **Traces:** span the publish and submit paths with the intent id so a replay joins the original trace.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behavior | Reconciliation and recovery |
|---|---|---|---|
| Network loss during submit | client timeout; server intent exists or not | explicit "not confirmed" state, never "submitted" | retry with the same idempotency key returns the original attempt and receipt; if the intent never reached the server the draft is intact |
| Provider/storage outage during a file reservation (later profile) | reservation or confirm error | typed refusal, upload not treated as submission | reservation evidence retained; the learner resubmits under the same intended attempt |
| Duplicate request | idempotency key collision | same response as the first | `attempt_duplicate_suppressed` increments; no second attempt |
| Concurrent edit of a draft assignment | `base_version` mismatch | 409 with the current version | reload and re-apply; no silent overwrite |
| Due window changed while a learner is submitting | assignment/policy version mismatch | typed version conflict | the receipt binds the policy version in force at receipt; a reasoned extension record, not an edit, changes terms |
| Partial write | transaction rollback | no partial attempt, receipt or audit fact | audit fact and state change are one transaction |
| Revoked staff or learner relationship mid-flow | relationship version re-check at commit | typed denial | draft retained for the user; no content disclosed after revocation |
| Lost response on publish | intent replay | publish shows as done on reload | replay returns the published version |
| Result published wrongly | `result_publication_conflict` | prior result stays visible in history | authorized correction issues a superseding result; original is retained |

---

## Rollout, Migration & Feature Flags

- **Release-profile gating:** nothing here is reachable until an approved release profile lists the operation and the ADR-007 catalogue assigns its `catalogue_operation_id` (none exists today). In `FIRST_SCHOOL_PORTAL_V1` the rows are not listed, so the routes are absent or deny at the server and the portal shows no navigation to them.
- **Migrations:** expand/contract only. Step 1 adds new tables and nullable columns (expand); step 2 dual-reads old and new on a non-enabled path; step 3 backfills with a resumable, idempotent job that reports counts; step 4 switches the enabled path; step 5 drops legacy columns in a later release after a recorded zero-read period (contract). Every migration has a tested down-path or a documented forward-only reason, and RLS is enabled on every new table.
- **Data import:** no import from an external LMS is in scope; the first school's existing records enter by the typed/pasted route the owner chose (OWNER-FILE-001), not by file upload.
- **Rollback:** removing the operation from the release profile restores the previous behavior; data written under the new tables is retained (never dropped on rollback); mixed-version rollout is proved in the D5 acceptance (old and new readers over the same rows).
- **Feature-specific order:** (1) add policy-version, attempt, attempt-version, receipt and lateness-fact tables; (2) add the anchor CHECK as NOT VALID, backfill legacy rows (legacy rows with an invalid anchor are listed for the school, never auto-repaired), then VALIDATE; (3) switch the enabled path; (4) stop reading `late_penalty_percent`, `allow_late_submission`, `is_published`; (5) drop them in a later release.

---

## Dependencies, Risks & Open Questions

- **Upstream:** BPA-DURABLE-PROCESS (idempotent intents), BPA-ACADEMIC-STRUCTURE and BPA-LEARNER-MEMBERSHIP (anchor and audience relationships), BPA-PRINCIPAL-CAPABILITIES (capability checks), BPB-API-FILE-ISSUANCE (only the file format).
- **Downstream:** BPB-LMS-ASSIGNMENT-JOURNEY (joined learner and teacher journey), BPB-LMS-ANALYTICS-RECOGNITION (must not treat views as completion), grade-publication features (consume result records).
- **Owner decisions:** LB-07 (late/missing treatment value, no default), OWNER-FILE-001 (files off), LB-18 (online-only), LB-04 and LB-08 (learner and guardian actors in a later profile).
- **Risks:** (1) legacy rows with nullable anchors fail the new CHECK; mitigated by the NOT VALID then VALIDATE plan and a school-visible repair list. (2) Teams may re-add a convenient `late_penalty_percent`; mitigated by the SC-003 mutation test. (3) The portal pages are large; mitigated by extracting helpers under the 300-line cap.
- **Open questions:** (OPEN, engineering lead, before D3) write boundary: no task in `PRODUCT_DEVELOPMENT_TASKS.json` lists `supabase/migrations/**` or `backend/prisma/schema.prisma`, so the table changes in Data Model Requirements cannot be delivered inside the current D3-D5 ceilings; recommended default: add a migration task for this feature before D3, or D3 delivers only the server-side policy and refusal behaviour on the existing columns. (OPEN, LB-07 owner with engineering) the hard server ceiling for text submissions; recommended default 50,000 characters, with the policy version allowed to set a lower value. (OPEN, engineering ADR) mapping of the `online_quiz` format to a quiz attempt reference, due once BPB-LMS-QUIZ-MODEL is accepted. (OPEN, LB-07 owner) the school's written treatment of late/missing work; until answered the policy value must be the explicit "none".

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **DC-1** (DECIDED). Consistency-pass change 1: lms_attempts split into lms_assignment_attempts (feature 65) and lms_quiz_attempts (feature 71). **Decided value:** Confirmed. Two tables with separate lifecycles: assignment attempts (submission versions, lateness fact, review/return) and quiz attempts (server-timed window, answer saves, protected answer keys). Each carries tenant_id and organization_id, intent_id with unique(tenant_id, intent_id), and unique (item, learner, attempt_no). Feature 65's online_quiz format references a quiz attempt by id and version (see O-65-3).
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-07-VALUES** (DECIDED-PENDING-EVIDENCE). School policy values needed by many specs (README: LB-07 in 8 specs; plus every spec item owned by 'school via LB-07'): assessment moderation/appeal (01), eligibility/recognition (03), admission policy and states (04), safeguarding/placement/handover and clinical protocols (06, 07), emergency authority (09), fee schedule, cash custody, allocation, discounts, due policy (18, 19), promotion/repeat/graduation (22), curriculum, calendar and levels (24), library fines (23), attendance registers/statuses/correction window (31), vehicle safety evidence (38), event holds/waitlists (46), quiet hours (47), alumni fund catalogue (48), asset approval thresholds and accounting fields (58, 59), independent safety reviewer (60), cue reviewer and window (63), review rules (64), late/missing work and text ceiling (65), content categories (66), topic publishers and appeal windows (67, 68), quiz policy and categories (70, 71), timetable values (89). **Decided value:** LB-07 Option A governs: the school's own written policies are encoded as versioned configuration the school signs off; BrightPath invents no policy value. Product-safety defaults that bind until a signed version exists: every dependent operation is disabled (absent); no default-present attendance, no mark-all; no self-approval of grades, no preparer-approver overlap in finance; corrections append with a reason; allocation is an explicit preparer act; no fine, penalty, waitlist, hold, appeal window or category exists until the school supplies it (create is refused, not defaulted); quiz post-deadline saves are not authorised; late/missing treatment is the explicit value 'none'. Dates: assessment policy 2026-11-06 (else the eight grade rows leave the profile), attendance and finance 2026-11-13. Evidence that changes it: the school's signed policy version for that domain.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-65-2** (DECIDED-PENDING-EVIDENCE). Hard server ceiling for text submissions. **Decided value:** 50,000 characters; the policy version may set a lower value. Evidence that changes it: LB-33 measurement or school policy (lower only).
- **O-65-3** (DECIDED). Mapping of the online_quiz assignment format to a quiz attempt reference (65, 71 BP-0636). **Decided value:** The assignment stores a reference to the quiz by quiz id and published quiz version; the submission references one lms_quiz_attempts row (id plus version); no quiz answers are copied into the assignment record. Recorded in a short engineering ADR when feature 71 is accepted.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

- **Test pyramid.** Unit (Jest) at the D2 policy-input boundary (`backend/src/common/graph-lms-assignment-model-policy-helper.spec.ts`) and the D3 server primitives (the existing LMS/domain specs named in the Test Coverage Map); integration against real PostgreSQL through the canonical backend runner (RLS, CHECK constraints, unique keys, append-only revokes are proved at SQL level, not mocked); contract tests for the OpenAPI document and the generated TypeScript and Dart projections; portal component tests (Vitest) for the named pages where the journey has a screen; end-to-end (Playwright) only for enabled journeys, so release 1 has a disabled-state check, not a journey; device (Flutter integration) is not declared by this feature's tasks; load/performance cases are measurement cases on the named low-end phone and constrained profile (thresholds frozen from measurement); security cases cover IDOR, cross-tenant and cross-school access, capability-denied, replay and stale-version.
- **Anchor discipline.** D1 is `SPEC-CASE requirement-trace`; D2 anchors live in the policy-helper spec; D3 anchors extend existing specs under a top-level `BPB-LMS-ASSIGNMENT-MODEL D3 server primitives` describe; D4 anchors prove the joined journey; D5 anchors live in `backend/src/common/graph-lms-assignment-model-acceptance.spec.ts` and cover adverse cases, mutation and mixed-version recovery. A case is never skipped, todo, duplicated or substituted.
- **Mutation proof.** For each clause, revert the guarded behavior, watch the named anchor fail, restore, watch it pass (INV-VERIFY); record the proof in the round entry.
- **Coverage and static gates.** Backend coverage gate 99/99/99/81 (lines/statements/functions/branches); `tsc` build gate (ts-jest is transpile-only, so type errors are caught only by the gate); lint zero; god-file caps (services 200, controllers 150, portal 300, specs exempt); semgrep invariants ratchet (`.semgrep-baseline` may not grow); `openapi-freshness` (regenerate `backend/openapi.json` with `npm run swagger:export`).
- **Canonical battery.** `docker info` first (a dead daemon gives a false green), then `node scripts/canonical-backend-verification.mjs run`, then `check` immediately before reporting; `bash scripts/ci-local-gates.sh` for the fast mirror; portal `pnpm --filter @brightpath/portal test`.
- **Feature-specific cases.** SQL-level tests for the exactly-one-anchor and exactly-one-payload CHECKs and for the unique attempt key; a race test for two submits with the same key and two with different keys; a property test over generated attempt-transition sequences that asserts prior versions stay retrievable; a boundary test at the exact due instant; a schema test that no enabled path reads `late_penalty_percent`, `allow_late_submission` or `is_published`.

---

## DevSecOps & Supply Chain

- **STRIDE per operation.**

| Threat | Operation | Mitigation |
|---|---|---|
| Spoofing | submit, publish | learner and creator identity from the verified principal and current relationship versions, never from the body |
| Tampering | publish, extension, correction | immutable policy versions; UPDATE/DELETE revoked; reasoned supersession only |
| Repudiation | submit, withdraw, correct | authoritative receipt and same-transaction audit fact with actor, authority and reason |
| Information disclosure | attempt versions, results | tenant, school, assignment and learner predicates; 404-not-403; results in a separate aggregate |
| Denial of service | submit, reserve | body bounds, per-principal throttles, no unbounded lists, idempotent replays |
| Elevation of privilege | create, publish, attach | exact capability plus current staff-assignment version; uploader role grants no file exception |

- **OWASP API Top 10 (2023) mapping.** API1 object-level authorization: explicit tenant, school and resource predicates plus 404-not-403; API2 broken authentication: ADR-005 BFF session, no browser provider token; API3 object property level: DTO allowlists and response projections that omit protected partitions; API4 resource consumption: pagination at most 100, body-size bounds, rate limits per principal; API5 function-level authorization: one catalogue operation per effect (ADR-007); API6 sensitive business flows: idempotent intents and race tests; API7 SSRF: no server-side fetch of user-supplied URLs; API8 misconfiguration: Helmet headers, no wildcard CORS; API9 inventory: OpenAPI regenerated and diffed; API10 unsafe consumption: provider callbacks authenticated and reconciled.
- **Feature-specific.** API3: the response never includes grader, moderation or answer-evidence fields on a submission; API6: submit is the sensitive flow, protected by idempotency and version checks.
- **SAST/DAST.** Add the feature's invariants to `.claude/semgrep/brightpath-invariants.yml` (not to one-off scripts) and keep the ratchet non-increasing; the authenticated DAST profile covers the enabled routes only, and disabled routes are asserted to deny.
- **Rules to add.** Flag any read or write of `late_penalty_percent`/`allow_late_submission` outside the legacy migration, any assignment query lacking `tenant_id` and `organization_id`, and any submit path that sets a receipt timestamp from a client value.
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
- **Reuse.** Extend `lms-assignments.*`, `lms-submissions.*`, `lms-submit-policy.helper.ts` and `assignments/assignment-submit.helper.ts`; do not duplicate `assignments/` and `lms/` logic: name one owner for the anchor helper and import it from the other.

---

## UX Content, Design System & Accessibility

- **Design system.** MUI v7 only on web: theme tokens for colour, spacing and typography, `sx`/`styled()` for styling, no Tailwind in new code; native uses Material 3 / Cupertino and is not declared by this feature.
- **Information architecture.** LMS screens live under the portal's role-scoped areas; navigation entries render only when the server returns the capability; a disabled operation has no entry and a direct URL shows a neutral "not available" state.
- **Copy and microcopy.** Plain language; every error says what happened and what to do next, never blames the user, never echoes submitted content and never confirms that a hidden object exists. English only in release 1 (OWNER-UX-001); strings are externalised for later locales; no hard-coded date formats (school-local dates and times with the school's timezone).
- **Localisation and RTL readiness.** Logical CSS properties (`marginInlineStart`), no text baked into images, expansion room for longer translations, bidirectional text isolated in user content.
- **Responsive and low bandwidth.** Mobile-first layouts, no layout shift on the named low-end phone, content-hashed long-cache assets (no service worker business caching in release 1), media opt-in with a data-cost note, no auto-playing media.
- **WCAG 2.2 AA checks and how they are tested.** Keyboard-only walkthrough of each enabled screen; screen-reader names and roles via component tests (`getByRole`) and the existing `apps/portal/e2e/accessibility.spec.ts` pattern for enabled routes; contrast against theme tokens; touch targets at least 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception); focus management after dialogs; error summaries with programmatic focus; no timing traps (an authoritative timer always has an accessible announcement and an accommodation route).
- **Copy examples.** "This assignment needs exactly one class and subject from your school." "We could not confirm your submission. Your work is saved as a draft. Try again; you will not be counted twice." "Due 14:00 school time (UTC+2), received 14:03." Late status is a label, never a deduction line.

---

## Compliance & Data Governance

- **Data classes and minimisation.** Collect only what each operation needs; the classes touched are listed in Security, Privacy & Offline. Learner records are education records of children and receive the strictest handling; analytics and telemetry are minimised, bounded and never carry content.
- **Lawful basis and consent.** The school is the controller and BrightPath the processor for school content; lawful basis, consent and notice wording are counsel decisions under LB-08. This spec claims none; features that need consent (recording, SMS, guardian access) stay disabled until it is recorded.
- **Retention and deletion.** No retention period is invented here. Deletion and purge execute an approved plan (LB-08), honor legal holds, keep immutable evidence the plan requires, and report completed and excepted copy outcomes; backups age out under the platform backup contract.
- **Subject access, correction and export.** Release 1 handles rights requests manually through the school (`BP-RIGHTS-*` rows are list B, handled by runbook); this feature keeps its records addressable by subject through opaque ids so a later rights operation can find them.
- **Cross-border transfer.** None is claimed. The first school's country is the only supported country (`BP-COUNTRY-PROFILE-EVIDENCE-001`); hosting and subprocessors (Vercel, Supabase, Resend) are listed in the LB-08 matrix; any provider listed in this spec as a candidate is not a subprocessor until enabled.
- **Processor obligations.** Subprocessor changes go through the LB-08 register; provider credentials are custodied per environment; the incident runbook names the notification route.
- **Audit trail.** Append-only audit facts with actor, authority, reason and authoritative time for every protected mutation; denials are logged without protected identifiers; audit export stays disabled in release 1 (`BP-AUDIT-EXPORT-001` is list C).
- **Feature data classes.** Learner submission content and receipts (education records), staff assignment identity, result data. Minimise: receipts hold times and identifiers, not content copies; lateness facts hold times only.

---

## Documentation & Support

- **API documentation.** Swagger decorators on every endpoint with error codes and examples that contain no real data; `backend/openapi.json` regenerated; the TypeScript and Dart projections regenerated through the pinned scripts.
- **Living references.** Update `docs/architecture/ROUTE_CLASSIFICATION.md` (routes and surface ownership), `docs/architecture/RBAC.md` (capabilities introduced), `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` (any new clause, written before or with its fix) and `scripts/masterpiece/state.json` (round record with `spec_clauses`).
- **Guides.** Teacher/administrator guides for the enabled screens are written only when a profile enables them; release 1 ships none for this feature and states "not available in this release".
- **Runbooks.** One entry per production signal listed in Observability & Operations, including the non-recall boundary for delivered bytes and the manual route when a provider or store is unavailable.
- **Release notes and training.** Dated release-note entries per manifest revision state exactly what is and is not enabled; staff training material is deferred to the enabling profile.
- **Support routes.** Support reads opaque ids and states only; escalation to the owner role for safeguarding or legal matters follows the incident runbook (LB-08).
- **Feature docs.** Document the receipt semantics (authoritative instant versus client capture time), the no-implicit-penalty rule and the supersession path for due-window changes in the teacher guide that ships with an enabling profile.

---

## Blueprint Reconciliation

BLUEPRINT.md section 23.2 (assignments and assignment_submissions tables) and section 23.3 (Assignment Workflow, L6375-6419, which is not a candidate span but the workflow the model serves) are the spans behind this feature. They are reconciled as the seven ACCEPTED candidates below (`BLUEPRINT_RECONCILIATION.json`, all NORMATIVE, `owner_decision` null). BP-BLUEPRINT-0638-001 (quarantined object as an assignment attachment, owner `BP-FILE-ATTACH-001`) is not in this feature's `ac_map`; it belongs to the durable-process and file features (see [feature 15](feature-15-durable-process.md)) and is only referenced here as the file-format dependency. Canonical Blueprint admission (`INV-VERIFY-056`) is still pending, so nothing here is canonically admitted.

| Candidate | Reviewed outcome | Blueprint spans | Disposition | Requirement in this feature |
|---|---|---|---|---|
| BP-CAND-0634 | Require exactly one consistent course-offering or class-subject assignment anchor. | BP-SPAN-1090 (BLUEPRINT.md L5925-5947, 23.2 LMS Database Tables / assignments) | ACCEPTED | `BP-BLUEPRINT-0634-001` |
| BP-CAND-0635 | Bind assignment windows, exact scoring and extension/lateness consequences to immutable assessment policy. | BP-SPAN-1091 (BLUEPRINT.md L5948-5978, 23.2 LMS Database Tables / assignments) | ACCEPTED | `BP-BLUEPRINT-0635-001` |
| BP-CAND-0636 | Validate submission format and attachment policy under effective creator authority. | BP-SPAN-1092 (BLUEPRINT.md L5979-5999, 23.2 LMS Database Tables / assignments) | ACCEPTED | `BP-BLUEPRINT-0636-001` |
| BP-CAND-0637 | Retain unique versioned submission attempts and authoritative receipts separately from grading. | BP-SPAN-1094 (BLUEPRINT.md L6008-6036, 23.2 LMS Database Tables / assignment_submissions) | ACCEPTED | `BP-BLUEPRINT-0637-001` |
| BP-CAND-0639 | Separate lateness facts and submitted content from immutable reviewed result records. | BP-SPAN-1096 (BLUEPRINT.md L6041-6064, 23.2 LMS Database Tables / assignment_submissions) | ACCEPTED | `BP-BLUEPRINT-0639-001` |
| BP-CAND-0640 | Reject empty, conflicting or wrong-type submission payloads before commit. | BP-SPAN-1097 (BLUEPRINT.md L6065-6069, 23.2 LMS Database Tables / assignment_submissions) | ACCEPTED | `BP-BLUEPRINT-0640-001` |
| BP-CAND-0641 | Preserve every submitted, resubmitted, withdrawn and corrected attempt version. | BP-SPAN-1098 (BLUEPRINT.md L6070-6073, 23.2 LMS Database Tables / assignment_submissions) | ACCEPTED | `BP-BLUEPRINT-0641-001` |

The Blueprint text in these spans is already consistent with PRODUCT_SPEC on the penalty, grader and history points: span 1091 states that "10% is an example, not a mutable assignment property", span 1096 puts grader/reviewer identities in the immutable result aggregate, and span 1098 states that "latest never destroys prior evidence". The conflicts below are therefore between those statements and (a) the live schema, (b) other Blueprint enums, or (c) the release profile and owner decisions. No contradiction is invented in the Blueprint itself.

### Contradictions and resolutions

| # | BLUEPRINT.md statement / PRODUCT_SPEC position | Conflict with | Resolution | Status |
|---|---|---|---|---|
| 1 | Span 1090 lists `course_offering_id`, `class_id` and `subject_id` as "Optional" columns, then requires a delivery-anchor constraint: exactly one tertiary offering or one K-12 class-plus-subject composite, all components in the same tenant/leaf-school scope. | Live `lms_assignments` has four nullable anchor columns (`course_id`, `course_offering_id`, `subject_id`, `class_id`), no CHECK, and no `organization_id` column at all. | The span's own constraint governs. Add `organization_id` (leaf school), the exactly-one-anchor CHECK and the composite school-equality rule; `course_id` is not an approved anchor and leaves the enabled path (legacy rows listed for the school, never auto-repaired). | RESOLVED (design); implementation pending D3 |
| 2 | Span 1091: the policy is a versioned submission/extension/lateness policy; a mutable Boolean or percentage cannot encode it. | Live `lms_assignments.allow_late_submission Boolean?`, `late_penalty_percent Decimal(5,2)?` and `is_published Boolean` are exactly the mutable encoding the span rejects, and `lms-submit-policy.helper.ts` derives a `late` status from `due_date`. | Target: immutable policy versions and transitions; the three columns leave every enabled read path and are dropped only after a recorded zero-read period (rollout steps 4-5). Penalty exists only as a separate authorized consequence record. | RESOLVED (design); implementation pending D3 |
| 3 | Span 1092 `submission_format` values `file_upload`, `text_entry`, `online_quiz`, `external_link`; span 1094 `submission_type` values `file`, `text`, `link`. | The two enums in the same Blueprint disagree (no `quiz` payload type). | `online_quiz` is a format that references a quiz attempt owned by BPB-LMS-QUIZ-MODEL; the attempt payload type stays file/text/link plus one distinct typed quiz-reference payload. | RESOLVED (design) / OPEN: quiz-reference mapping, decision id `DECISION::BP-BLUEPRINT-0636-001`, to be closed once BPB-LMS-QUIZ-MODEL is accepted (same open item as feature 71) |
| 4 | Span 1096: grader/reviewer identities, score/unit, moderation and correction history live in immutable result records, not on the submission. | Live `assignment_submissions` carries `score`, `letter_grade`, `feedback`, `graded_by` and `graded_at` on one mutable row. | Those columns leave the enabled submission path (no read, no write); the result aggregate (`lms_results`) is owned by the grade-lifecycle and journey features. | RESOLVED (design); implementation pending D3 |
| 5 | Span 1094 and 1098: stable attempt identity; every submitted, resubmitted, withdrawn and corrected version is retained. | Live `assignment_submissions` has `@@unique([assignment_id, student_id])`: one mutable row per learner, so a resubmission overwrites. Also `file_urls Json` stores URLs, not opaque file ids. | New attempt and attempt-version tables; the legacy row becomes a read-only projection and is backfilled with a resumable job; attachment references become opaque file ids. | RESOLVED (design); implementation pending D3 |
| 6 | Section 23.3 Assignment Workflow step "reserves an authorized attachment ... confirms quarantine/inspection". | OWNER-FILE-001: no uploads, downloads or attachments in release 1; every `BP-FILE-*` row disabled. | RESOLVED for release 1 (file format dormant). OPEN for a later profile: scanner policy (D3-FILE-FORMATS) and the OWNER-FILE-001 option C reversal condition. | RESOLVED (release 1) / OPEN: decision ids `OWNER-FILE-001` and `D3-FILE-FORMATS` |
| 7 | Section 23.3 learner submission, grading-return and notification steps. | FIRST_SCHOOL_PORTAL_V1 is staff-only, web-only, online-only (LB-04, LB-18) and lists none of these rows. | Contracts are built dormant and unreachable in release 1 (server denies). | RESOLVED (recorded) |
| 8 | Keep late and missing treatment out of the entered mark; no automatic deductions in V1, so the teacher-entered result remains distinct from school policy treatment. | Consistent with 0635/0639; not a conflict. | Adopted as a principle only; LB-07 supplies the value "treatment of an unmarked, absent or late assessment" with no default (the policy may say "none"). | RESOLVED (principle) / OPEN: school value under LB-07-ACADEMIC |

---

## Acceptance Criteria (Gherkin)

### US-65.1 — Create an assignment on exactly one delivery anchor

#### Scenario: Create an assignment with a cross-school or double anchor (BP-BLUEPRINT-0634-AC-001; BP-BLUEPRINT-0634-001)
*   **Given** I am a teacher whose staff assignment covers class 7A in school X
*   **And** subject "Physics" belongs to school Y of the same tenant
*   **When** I create an assignment with class 7A and subject "Physics"
*   **Then** the API refuses with a typed anchor error and no assignment row is created
*   **And** the same refusal applies when I supply no anchor, or both a course offering and a class-plus-subject pair
*   **And** the denial is logged with opaque identifiers only and no protected payload

#### Scenario: Create an assignment with one valid anchor (BP-BLUEPRINT-0634-AC-001, continued)
*   **Given** class 7A and subject "Mathematics" both belong to my leaf school and my staff assignment covers them
*   **When** I create the assignment
*   **Then** the assignment is stored as a non-active draft with that single anchor and my staff-assignment version bound

---

### US-65.2 — Publish with an immutable assessment policy

#### Scenario: Change the due window or rubric after publication (BP-BLUEPRINT-0635-AC-001; BP-BLUEPRINT-0635-001)
*   **Given** an assignment is published with due window D1 and rubric version R1 bound to assessment-plan version P1
*   **When** an authorized teacher tries to edit the due window or the rubric in place
*   **Then** the original policy remains retrievable and unchanged
*   **And** the system requires a reasoned superseding extension or correction record with actor, authority, base version and time
*   **And** no mutable late-penalty or percentage field is read or written

#### Scenario: Publish an assignment with an invalid policy (BP-BLUEPRINT-0635-AC-001, continued)
*   **Given** a draft has a nonpositive maximum score, or a unit that does not match its rubric, or a component weight the assessment plan has not approved, or an ambiguous local due interval, or a missing accommodation, extension, lateness, correction or appeal rule
*   **When** I request publication
*   **Then** publication is refused with the list of failing policy inputs
*   **And** a valid draft binds the immutable rubric and assessment-plan version on publication

---

### US-65.3 — Enforce submission format and attachment policy

#### Scenario: Submit a prohibited file type under an otherwise valid format (BP-BLUEPRINT-0636-AC-001; BP-BLUEPRINT-0636-001)
*   **Given** an assignment allows the file format and a staff creator with a current assignment version
*   **And** file purposes are enabled in a test profile only
*   **When** a learner reserves an upload of an executable renamed to .pdf, or one above the byte limit
*   **Then** reservation, scan and category policy refuse it and the uploader role grants no exception
*   **And** a creator whose staff assignment went stale cannot publish the assignment

#### Scenario: Reject a wrong payload type or a stale creator for each enabled format at publication (BP-BLUEPRINT-0636-AC-001, continued)
*   **Given** a draft assignment enables the text, link, quiz and file submission formats in a test profile
*   **When** a payload of the wrong type is bound to any of those formats, or the creator's staff-assignment version is stale at publication
*   **Then** publication is refused before any version is published and the draft is retained
*   **And** file reservation separately enforces the approved byte, signature, count, accessibility and transfer-mode limits and a separate acceptance step, and an allowed filename or uploader title cannot override them

#### Scenario: Files are unreachable when the profile disables them (BP-BLUEPRINT-0636-AC-001, continued)
*   **Given** the release profile lists no BP-FILE-* row
*   **When** any file reservation or attach route is called
*   **Then** the server answers a disabled-operation denial and no object, row or signed capability exists

#### Scenario: Combine text, file and link under a single-format policy (BP-BLUEPRINT-0640-AC-001; BP-BLUEPRINT-0640-001)
*   **Given** an assignment allows only the text format and the learner has an allowed draft
*   **When** the learner submits text plus a file reference plus an external link together
*   **Then** the submission is denied before attempt commit and the draft is kept
*   **And** an empty submission and a wrong-type submission fail the same way
*   **And** a policy that permits an exact composite accepts only that composite

---

### US-65.4 — Retain versioned attempts and authoritative receipts

#### Scenario: Retry a submitted assignment and replace its receipt timestamp (BP-BLUEPRINT-0637-AC-001; BP-BLUEPRINT-0637-001)
*   **Given** a learner with a current audience relationship has submitted attempt A1 and the first receipt R1 was issued
*   **When** the client lost the response and retries the submit with the same idempotency key at a later time
*   **Then** no second attempt is created and the original receipt R1 (instant, local value, client capture time) is returned unchanged
*   **And** the attempt starts as a draft and exercising withdraw, supersede and correct each add a version with actor and reason
*   **And** marking the work graded or returned does not change the submission lifecycle state

#### Scenario: Resubmit or withdraw a learner attempt (BP-BLUEPRINT-0641-AC-001; BP-BLUEPRINT-0641-001)
*   **Given** attempt A1 was submitted with content C1 and the policy permits a second attempt
*   **When** the learner resubmits with content C2, then withdraws the second attempt
*   **Then** the latest projection reflects the withdrawal
*   **And** C1 and C2 and their outcome provenance remain retrievable by an authorized auditor and are not deleted or overwritten
*   **And** an unauthorized caller cannot retrieve prior bytes

---

### US-65.5 — Keep lateness facts apart from immutable results

#### Scenario: Apply a lateness fact as a mutable before/after penalty score (BP-BLUEPRINT-0639-AC-001; BP-BLUEPRINT-0639-001)
*   **Given** a submission arrived 40 minutes after the due instant and the extension version is unchanged
*   **When** a teacher or script tries to write a penalized score into the submission
*   **Then** the request is refused; the lateness fact (receipt, deadline, extension versions) is retained as a fact only
*   **And** a penalty exists only as a separate authorized consequence record in the immutable result aggregate, and an edit of submission metadata cannot alter the result or create a penalty

#### Scenario: Lateness review and result bind their exact versions (BP-BLUEPRINT-0639-AC-001, continued)
*   **Given** a lateness review exists for a submission
*   **Then** it binds the exact receipt, deadline and extension versions
*   **And** the result record binds grader, rubric, moderation, score and unit, publication and correction history
*   **And** changing submission metadata rewrites neither authoritative record

---

## Test Coverage Map

One row per `ac_map` entry of every graph task; the same rows are in `features/anchors/BPB-LMS-ASSIGNMENT-MODEL.json`. A case named here that does not exist yet is the contract name the implementer creates (describe + test title); it is not a claim that the case exists today.

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| Create an assignment with a cross-school or double anchor | PRODUCT-D1-BPB-LMS-ASSIGNMENT-MODEL | BP-BLUEPRINT-0634-001 | BP-BLUEPRINT-0634-AC-001 | `SPEC-CASE requirement-trace` |
| Change the due window or rubric after publication | PRODUCT-D1-BPB-LMS-ASSIGNMENT-MODEL | BP-BLUEPRINT-0635-001 | BP-BLUEPRINT-0635-AC-001 | `SPEC-CASE requirement-trace` |
| Submit a prohibited file type under an otherwise valid format | PRODUCT-D1-BPB-LMS-ASSIGNMENT-MODEL | BP-BLUEPRINT-0636-001 | BP-BLUEPRINT-0636-AC-001 | `SPEC-CASE requirement-trace` |
| Retry a submitted assignment and replace its receipt timestamp | PRODUCT-D1-BPB-LMS-ASSIGNMENT-MODEL | BP-BLUEPRINT-0637-001 | BP-BLUEPRINT-0637-AC-001 | `SPEC-CASE requirement-trace` |
| Apply a lateness fact as a mutable before/after penalty score | PRODUCT-D1-BPB-LMS-ASSIGNMENT-MODEL | BP-BLUEPRINT-0639-001 | BP-BLUEPRINT-0639-AC-001 | `SPEC-CASE requirement-trace` |
| Combine text, file and link under a single-format policy | PRODUCT-D1-BPB-LMS-ASSIGNMENT-MODEL | BP-BLUEPRINT-0640-001 | BP-BLUEPRINT-0640-AC-001 | `SPEC-CASE requirement-trace` |
| Resubmit or withdraw a learner attempt | PRODUCT-D1-BPB-LMS-ASSIGNMENT-MODEL | BP-BLUEPRINT-0641-001 | BP-BLUEPRINT-0641-AC-001 | `SPEC-CASE requirement-trace` |
| Create an assignment with a cross-school or double anchor | PRODUCT-D2-BPB-LMS-ASSIGNMENT-MODEL | BP-BLUEPRINT-0634-001 | BP-BLUEPRINT-0634-AC-001 | `JEST-CASE backend/src/common/graph-lms-assignment-model-policy-helper.spec.ts::graph-lms-assignment-model policy helper BP-BLUEPRINT-0634-AC-001: Create an assignment with a cross-school or double anchor` |
| Change the due window or rubric after publication | PRODUCT-D2-BPB-LMS-ASSIGNMENT-MODEL | BP-BLUEPRINT-0635-001 | BP-BLUEPRINT-0635-AC-001 | `JEST-CASE backend/src/common/graph-lms-assignment-model-policy-helper.spec.ts::graph-lms-assignment-model policy helper BP-BLUEPRINT-0635-AC-001: Change the due window or rubric after publication` |
| Submit a prohibited file type under an otherwise valid format | PRODUCT-D2-BPB-LMS-ASSIGNMENT-MODEL | BP-BLUEPRINT-0636-001 | BP-BLUEPRINT-0636-AC-001 | `JEST-CASE backend/src/common/graph-lms-assignment-model-policy-helper.spec.ts::graph-lms-assignment-model policy helper BP-BLUEPRINT-0636-AC-001: Submit a prohibited file type under an otherwise valid format` |
| Retry a submitted assignment and replace its receipt timestamp | PRODUCT-D2-BPB-LMS-ASSIGNMENT-MODEL | BP-BLUEPRINT-0637-001 | BP-BLUEPRINT-0637-AC-001 | `JEST-CASE backend/src/common/graph-lms-assignment-model-policy-helper.spec.ts::graph-lms-assignment-model policy helper BP-BLUEPRINT-0637-AC-001: Retry a submitted assignment and replace its receipt timestamp` |
| Apply a lateness fact as a mutable before/after penalty score | PRODUCT-D2-BPB-LMS-ASSIGNMENT-MODEL | BP-BLUEPRINT-0639-001 | BP-BLUEPRINT-0639-AC-001 | `JEST-CASE backend/src/common/graph-lms-assignment-model-policy-helper.spec.ts::graph-lms-assignment-model policy helper BP-BLUEPRINT-0639-AC-001: Apply a lateness fact as a mutable before/after penalty score` |
| Combine text, file and link under a single-format policy | PRODUCT-D2-BPB-LMS-ASSIGNMENT-MODEL | BP-BLUEPRINT-0640-001 | BP-BLUEPRINT-0640-AC-001 | `JEST-CASE backend/src/common/graph-lms-assignment-model-policy-helper.spec.ts::graph-lms-assignment-model policy helper BP-BLUEPRINT-0640-AC-001: Combine text, file and link under a single-format policy` |
| Resubmit or withdraw a learner attempt | PRODUCT-D2-BPB-LMS-ASSIGNMENT-MODEL | BP-BLUEPRINT-0641-001 | BP-BLUEPRINT-0641-AC-001 | `JEST-CASE backend/src/common/graph-lms-assignment-model-policy-helper.spec.ts::graph-lms-assignment-model policy helper BP-BLUEPRINT-0641-AC-001: Resubmit or withdraw a learner attempt` |
| Create an assignment with a cross-school or double anchor | PRODUCT-D3-BPB-LMS-ASSIGNMENT-MODEL | BP-BLUEPRINT-0634-001 | BP-BLUEPRINT-0634-AC-001 | `JEST-CASE backend/src/lms/lms-assignments.service.spec.ts::BPB-LMS-ASSIGNMENT-MODEL D3 server primitives BP-BLUEPRINT-0634-AC-001: Create an assignment with a cross-school or double anchor` |
| Change the due window or rubric after publication | PRODUCT-D3-BPB-LMS-ASSIGNMENT-MODEL | BP-BLUEPRINT-0635-001 | BP-BLUEPRINT-0635-AC-001 | `JEST-CASE backend/src/lms/lms-assignments.service.spec.ts::BPB-LMS-ASSIGNMENT-MODEL D3 server primitives BP-BLUEPRINT-0635-AC-001: Change the due window or rubric after publication` |
| Submit a prohibited file type under an otherwise valid format | PRODUCT-D3-BPB-LMS-ASSIGNMENT-MODEL | BP-BLUEPRINT-0636-001 | BP-BLUEPRINT-0636-AC-001 | `JEST-CASE backend/src/assignments/assignment-file-uploads.service.spec.ts::BPB-LMS-ASSIGNMENT-MODEL D3 server primitives BP-BLUEPRINT-0636-AC-001: Submit a prohibited file type under an otherwise valid format` |
| Retry a submitted assignment and replace its receipt timestamp | PRODUCT-D3-BPB-LMS-ASSIGNMENT-MODEL | BP-BLUEPRINT-0637-001 | BP-BLUEPRINT-0637-AC-001 | `JEST-CASE backend/src/lms/lms-submissions.service.spec.ts::BPB-LMS-ASSIGNMENT-MODEL D3 server primitives BP-BLUEPRINT-0637-AC-001: Retry a submitted assignment and replace its receipt timestamp` |
| Apply a lateness fact as a mutable before/after penalty score | PRODUCT-D3-BPB-LMS-ASSIGNMENT-MODEL | BP-BLUEPRINT-0639-001 | BP-BLUEPRINT-0639-AC-001 | `JEST-CASE backend/src/lms/lms-submit-policy.helper.spec.ts::BPB-LMS-ASSIGNMENT-MODEL D3 server primitives BP-BLUEPRINT-0639-AC-001: Apply a lateness fact as a mutable before/after penalty score` |
| Combine text, file and link under a single-format policy | PRODUCT-D3-BPB-LMS-ASSIGNMENT-MODEL | BP-BLUEPRINT-0640-001 | BP-BLUEPRINT-0640-AC-001 | `JEST-CASE backend/src/assignments/assignment-submit.helper.spec.ts::BPB-LMS-ASSIGNMENT-MODEL D3 server primitives BP-BLUEPRINT-0640-AC-001: Combine text, file and link under a single-format policy` |
| Resubmit or withdraw a learner attempt | PRODUCT-D3-BPB-LMS-ASSIGNMENT-MODEL | BP-BLUEPRINT-0641-001 | BP-BLUEPRINT-0641-AC-001 | `JEST-CASE backend/src/lms/lms-submissions.service.spec.ts::BPB-LMS-ASSIGNMENT-MODEL D3 server primitives BP-BLUEPRINT-0641-AC-001: Resubmit or withdraw a learner attempt` |
| Create an assignment with a cross-school or double anchor | PRODUCT-D4-BPB-LMS-ASSIGNMENT-MODEL | BP-BLUEPRINT-0634-001 | BP-BLUEPRINT-0634-AC-001 | `JEST-CASE backend/src/lms/lms-assignments.controller.spec.ts::BPB-LMS-ASSIGNMENT-MODEL D4 joined journey BP-BLUEPRINT-0634-AC-001: Create an assignment with a cross-school or double anchor` |
| Change the due window or rubric after publication | PRODUCT-D4-BPB-LMS-ASSIGNMENT-MODEL | BP-BLUEPRINT-0635-001 | BP-BLUEPRINT-0635-AC-001 | `VITEST-CASE apps/portal/src/pages/lms/AssignmentsDashboard.test.tsx::BPB-LMS-ASSIGNMENT-MODEL D4 joined journey BP-BLUEPRINT-0635-AC-001: Change the due window or rubric after publication` |
| Submit a prohibited file type under an otherwise valid format | PRODUCT-D4-BPB-LMS-ASSIGNMENT-MODEL | BP-BLUEPRINT-0636-001 | BP-BLUEPRINT-0636-AC-001 | `JEST-CASE backend/src/lms/lms-submissions.controller.spec.ts::BPB-LMS-ASSIGNMENT-MODEL D4 joined journey BP-BLUEPRINT-0636-AC-001: Submit a prohibited file type under an otherwise valid format` |
| Retry a submitted assignment and replace its receipt timestamp | PRODUCT-D4-BPB-LMS-ASSIGNMENT-MODEL | BP-BLUEPRINT-0637-001 | BP-BLUEPRINT-0637-AC-001 | `VITEST-CASE apps/portal/src/pages/lms/AssignmentSubmissions.test.tsx::BPB-LMS-ASSIGNMENT-MODEL D4 joined journey BP-BLUEPRINT-0637-AC-001: Retry a submitted assignment and replace its receipt timestamp` |
| Apply a lateness fact as a mutable before/after penalty score | PRODUCT-D4-BPB-LMS-ASSIGNMENT-MODEL | BP-BLUEPRINT-0639-001 | BP-BLUEPRINT-0639-AC-001 | `JEST-CASE backend/src/assignments/assignment-submissions.controller.spec.ts::BPB-LMS-ASSIGNMENT-MODEL D4 joined journey BP-BLUEPRINT-0639-AC-001: Apply a lateness fact as a mutable before/after penalty score` |
| Combine text, file and link under a single-format policy | PRODUCT-D4-BPB-LMS-ASSIGNMENT-MODEL | BP-BLUEPRINT-0640-001 | BP-BLUEPRINT-0640-AC-001 | `VITEST-CASE apps/portal/src/pages/lms/AssignmentSubmissions.test.tsx::BPB-LMS-ASSIGNMENT-MODEL D4 joined journey BP-BLUEPRINT-0640-AC-001: Combine text, file and link under a single-format policy` |
| Resubmit or withdraw a learner attempt | PRODUCT-D4-BPB-LMS-ASSIGNMENT-MODEL | BP-BLUEPRINT-0641-001 | BP-BLUEPRINT-0641-AC-001 | `JEST-CASE backend/src/lms/lms-submissions.controller.spec.ts::BPB-LMS-ASSIGNMENT-MODEL D4 joined journey BP-BLUEPRINT-0641-AC-001: Resubmit or withdraw a learner attempt` |
| Create an assignment with a cross-school or double anchor | PRODUCT-D5-BPB-LMS-ASSIGNMENT-MODEL | BP-BLUEPRINT-0634-001 | BP-BLUEPRINT-0634-AC-001 | `JEST-CASE backend/src/common/graph-lms-assignment-model-acceptance.spec.ts::graph-lms-assignment-model acceptance BP-BLUEPRINT-0634-AC-001: Create an assignment with a cross-school or double anchor` |
| Change the due window or rubric after publication | PRODUCT-D5-BPB-LMS-ASSIGNMENT-MODEL | BP-BLUEPRINT-0635-001 | BP-BLUEPRINT-0635-AC-001 | `JEST-CASE backend/src/common/graph-lms-assignment-model-acceptance.spec.ts::graph-lms-assignment-model acceptance BP-BLUEPRINT-0635-AC-001: Change the due window or rubric after publication` |
| Submit a prohibited file type under an otherwise valid format | PRODUCT-D5-BPB-LMS-ASSIGNMENT-MODEL | BP-BLUEPRINT-0636-001 | BP-BLUEPRINT-0636-AC-001 | `JEST-CASE backend/src/common/graph-lms-assignment-model-acceptance.spec.ts::graph-lms-assignment-model acceptance BP-BLUEPRINT-0636-AC-001: Submit a prohibited file type under an otherwise valid format` |
| Retry a submitted assignment and replace its receipt timestamp | PRODUCT-D5-BPB-LMS-ASSIGNMENT-MODEL | BP-BLUEPRINT-0637-001 | BP-BLUEPRINT-0637-AC-001 | `JEST-CASE backend/src/common/graph-lms-assignment-model-acceptance.spec.ts::graph-lms-assignment-model acceptance BP-BLUEPRINT-0637-AC-001: Retry a submitted assignment and replace its receipt timestamp` |
| Apply a lateness fact as a mutable before/after penalty score | PRODUCT-D5-BPB-LMS-ASSIGNMENT-MODEL | BP-BLUEPRINT-0639-001 | BP-BLUEPRINT-0639-AC-001 | `JEST-CASE backend/src/common/graph-lms-assignment-model-acceptance.spec.ts::graph-lms-assignment-model acceptance BP-BLUEPRINT-0639-AC-001: Apply a lateness fact as a mutable before/after penalty score` |
| Combine text, file and link under a single-format policy | PRODUCT-D5-BPB-LMS-ASSIGNMENT-MODEL | BP-BLUEPRINT-0640-001 | BP-BLUEPRINT-0640-AC-001 | `JEST-CASE backend/src/common/graph-lms-assignment-model-acceptance.spec.ts::graph-lms-assignment-model acceptance BP-BLUEPRINT-0640-AC-001: Combine text, file and link under a single-format policy` |
| Resubmit or withdraw a learner attempt | PRODUCT-D5-BPB-LMS-ASSIGNMENT-MODEL | BP-BLUEPRINT-0641-001 | BP-BLUEPRINT-0641-AC-001 | `JEST-CASE backend/src/common/graph-lms-assignment-model-acceptance.spec.ts::graph-lms-assignment-model acceptance BP-BLUEPRINT-0641-AC-001: Resubmit or withdraw a learner attempt` |

Anchor sufficiency rule: one anchor proves one AC in full. Where an AC has several sentences (for example BP-BLUEPRINT-0636-AC-001: the file limits and the per-format publication check), the named test asserts every sentence through the Gherkin scenarios that cite it; a test that proves only one half does not satisfy the anchor.

---

## Agent implementation request

Copy when asking the implementing agent to build this feature (`@` this file):

```text
Implement Feature 65 (BPB-LMS-ASSIGNMENT-MODEL) from @features/feature-65-lms-assignment-model.md on branch `feature/65-lms-assignment-model`.

Start from the existing partial implementation (`backend/src/lms/lms-assignments.*`, `lms-submissions.*`, `lms-submit-policy.helper.ts`, `backend/src/assignments/*`) and migrate it onto the contract; do not rewrite unrelated modules. New helper logic goes in `-helper.ts`/`-guard.ts` files because services cap at 200 lines and controllers at 150.
Never hand-edit generated OpenAPI clients or `apps/portal/src/integrations/supabase/*`. Ship a migration for each schema change and prove the exactly-one-anchor and exactly-one-payload CHECK constraints with SQL-level negative tests as well as service tests.

Layer order: D2 policy-input boundary (backend/src/common/graph-lms-assignment-model-policy-helper.ts) -> D3 server primitives -> D4 joined journey -> D5 acceptance (backend/src/common/graph-lms-assignment-model-acceptance.spec.ts).
Map every Gherkin scenario in the Test Coverage Map to the exact anchor named there; create each named case; run the canonical checks (never skip or todo a case).
Backend verification: docker info first, then node scripts/canonical-backend-verification.mjs run, then check. Portal: pnpm --filter @brightpath/portal test. Regenerate OpenAPI (cd backend && npm run swagger:export) and the TS/Dart client projections only through the pinned generation scripts.
Obey CLAUDE.md: tenant plus school/resource predicate on every backend query, DTO validation on every endpoint, MUI v7 for web, no Supabase business calls from clients, god-file caps (services 200, controllers 150, portal 300).
Every operation stays disabled unless an approved release profile lists it; the first-school profile lists none of this feature (see Release Status).
Do not implement behavior that is not in this spec. If the spec is wrong, stop and report the contradiction with its requirement id.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-LMS-ASSIGNMENT-MODEL.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPB-LMS-ASSIGNMENT-MODEL`: `backend/src/lms/lms-assignment-model.controller.ts`, `backend/src/lms/lms-assignment-model.helper.ts`, `backend/src/lms/dto/lms-assignment-model.dto.ts`

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated
- [ ] isolation / authorization negative tests pass
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] no read or write of `late_penalty_percent`, `allow_late_submission`, `is_published`, `course_id`-as-anchor, or the submission-side `score`, `letter_grade`, `feedback`, `graded_by`, `graded_at` and `file_urls` columns remains on any enabled assignment path
- [ ] `organization_id` exists on every table this feature adds or extends, is backfilled, and every new query predicates tenant and school
- [ ] a mutation test shows that removing the exactly-one-anchor check, the idempotent receipt return, or the prior-version retention makes the named anchor fail
- [ ] every limiter returns `429` under burst with a counter shared across two instances, and a replay of the same idempotency key is answered from the stored result without consuming the limit
- [ ] DTO bound tests: over-length text, non-`https` or over-length link, HTML in plain text, JSON-number score and unknown fields are each refused with the registered validation code and the draft is retained
- [ ] file-format code paths are proven unreachable when the release profile lists no `BP-FILE-*` row

---

## Out of Scope

- The result writer (grading, moderation, return, publication, correction) and the learner/teacher journey narrative: [feature 64](feature-64-lms-assignment-journey.md) `BPB-LMS-ASSIGNMENT-JOURNEY` and the `BP-GRADE-*` grade-lifecycle rows (no separate feature file yet). This feature declares the separation boundary (FR-005) and proves the submission-side refusal and the fact binding; the minimal consequence-record stub used by the 0639 anchors is a test double, not a result implementation.
- Quiz questions, attempts and scoring: `BPB-LMS-QUIZ-MODEL` and `BPB-LMS-QUIZ-JOURNEY` (an `online_quiz` format only references them).
- Material and forum content: `BPB-LMS-CONTENT`, `BPB-LMS-FORUM-MODEL`.
- File storage lifecycle, scanner policy and byte-transfer capabilities: `BPB-API-FILE-ISSUANCE`, `BPB-WORKFLOW-FILES-OFFLINE-JOBS`.
- SMS/USSD and email assignment notices: `BPB-PROVIDER-MONEY-MESSAGES-IDENTITY`.
- Native (Flutter) assignment screens and offline queues: not declared by this feature's graph tasks; a later native profile.
- Plagiarism detection, peer review, group-work scoring and rubric authoring UX beyond binding an existing rubric version.
- Any default late-penalty value, any automatic deduction, and any retention period (LB-07 and counsel supply policy values; this spec invents none).

---

## Release Status

- **FIRST_SCHOOL_PORTAL_V1 (draft profile):** none of this feature's requirement rows is listed. The profile's 141 pilot-template atomic rows are partitioned 46 proposed ENABLED (draft, unapproved) (list A), 45 owner-decision candidates (list B) and 50 disabled (list C); the 614 `FULL_SCOPE_PROPOSAL_UNAPPROVED` rows, which hold every `BP-BLUEPRINT-06xx` LMS row cited here, stay disabled. The profile cohort is staff only (no learner or guardian access), web portal only, and online-only (LB-18).
- **Waiting on owner decisions:** the rows become candidates only through a later release profile that names its learner and guardian actors (LB-04, LB-08), its file policy (OWNER-FILE-001 option C and the D3-FILE-FORMATS scanner policy) and each provider (OWNER-PROVIDER-001 decided Option A, Resend email only; any other provider needs a reopened decision and a separate profile). The decisions of 2026-10-07 were made under the owner's delegation and are not owner-approved until the owner signs the receipts.
- **Post-launch:** this feature is to be delivered as dormant, non-activating contracts and server primitives (the intended design, not a statement of what exists today; none of it is enabled). Nothing here may be reachable in the first-school build; disabled routes answer the single registered disabled-operation response at the server (today `503 RELEASE_AUTHORITY_UNAVAILABLE`; target `404 RELEASE.OPERATION.DISABLED`, decided O-53-4; `BP-RELEASE-AC-001`) and knowing a URL does not bypass that.
- **Rows in this feature:** `BP-BLUEPRINT-0634`, `0635`, `0636`, `0637`, `0639`, `0640`, `0641` (full-scope proposal, disabled). Disabled-until: a profile names learner actors and, for the file format, OWNER-FILE-001 option C plus a scanner policy.

**Activation blockers from the register (generated).** 7 of the 7 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? For this feature the honest answer is: it produces a VERIFIED, dormant, non-activating implementation; it cannot produce PRODUCTION-COMPLETE for `FIRST_SCHOOL_PORTAL_V1`, because none of its rows is listed there, and this spec does not pretend otherwise.

**1. Specification integrity.** Evidence that this is the correct, current, complete-enough expression of the intended outcome:
- Every requirement and acceptance criterion of the five graph tasks appears in Functional Requirements, the Gherkin section and the Test Coverage Map; `features/check_specs.py` and the anchor file (`features/anchors/BPB-LMS-ASSIGNMENT-MODEL.json`) prove one anchor per `ac_map` entry per task.
- Each statement traces to its Blueprint span(s) through `docs/architecture/BLUEPRINT_RECONCILIATION.json` (all ACCEPTED, `owner_decision` null) and to the owner decisions and draft profile named under Blueprint Reconciliation; every contradiction there is RESOLVED with its reason or OPEN with an owner.
- Falsifiers (evidence that would prove this specification wrong): an independent LB-06 review that finds an AC outside the feature's intent or a missing AC; a school or counsel decision (LB-04, LB-07, LB-08) that contradicts an assumption stated here; a retained measurement on the named device showing a stated behavior is infeasible; an owner decision that enables a row differently from the Release Status section; a new ADR (for example the module aggregate or the transition engine) that changes a stated boundary. Any of these reopens the spec before the zero anchor.
- **Feature falsifiers.** The first school or counsel requiring a default late-penalty rule (would add a policy value, not a mutable column); evidence that the legacy `assignment_submissions` rows cannot be mapped to attempts without loss; a decision that an assignment may have two anchors.

**2. Implementation conformance.** The chain requirement -> AC -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control:

| Requirement | AC | Decision | Implementation boundary | Independent evidence |
|---|---|---|---|---|
| BP-BLUEPRINT-0634-001 | BP-BLUEPRINT-0634-AC-001 | DECISION-49a1faa1712a8ded7b32, DECISION-ee8f5ad7e668abb05488 | PRODUCT-D2..D5-BPB-LMS-ASSIGNMENT-MODEL | BP-CAND-0634; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0635-001 | BP-BLUEPRINT-0635-AC-001 | DECISION-49a1faa1712a8ded7b32, DECISION-ee8f5ad7e668abb05488 | PRODUCT-D2..D5-BPB-LMS-ASSIGNMENT-MODEL | BP-CAND-0635; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0636-001 | BP-BLUEPRINT-0636-AC-001 | DECISION-49a1faa1712a8ded7b32, DECISION-ee8f5ad7e668abb05488 | PRODUCT-D2..D5-BPB-LMS-ASSIGNMENT-MODEL | BP-CAND-0636; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0637-001 | BP-BLUEPRINT-0637-AC-001 | DECISION-49a1faa1712a8ded7b32, DECISION-ee8f5ad7e668abb05488 | PRODUCT-D2..D5-BPB-LMS-ASSIGNMENT-MODEL | BP-CAND-0637; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0639-001 | BP-BLUEPRINT-0639-AC-001 | DECISION-49a1faa1712a8ded7b32, DECISION-ee8f5ad7e668abb05488 | PRODUCT-D2..D5-BPB-LMS-ASSIGNMENT-MODEL | BP-CAND-0639; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0640-001 | BP-BLUEPRINT-0640-AC-001 | DECISION-49a1faa1712a8ded7b32, DECISION-ee8f5ad7e668abb05488 | PRODUCT-D2..D5-BPB-LMS-ASSIGNMENT-MODEL | BP-CAND-0640; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0641-001 | BP-BLUEPRINT-0641-AC-001 | DECISION-49a1faa1712a8ded7b32, DECISION-ee8f5ad7e668abb05488 | PRODUCT-D2..D5-BPB-LMS-ASSIGNMENT-MODEL | BP-CAND-0641; anchors in the Test Coverage Map |

- **Production signals:** submission_payload_invalid, assignment_version_conflict and attempt_duplicate_suppressed.
- **Recovery control:** Retain draft and reservation evidence, expose typed correction or reconciliation and resubmit under the same intended attempt where policy permits.
- **Verification statement (plan):** Attempt wrong delivery anchor, payload XOR, score/unit, assignment version and duplicate attempt; assert validated exact content, independent authoritative receipt and immutable result/attempt history.
- **Detected:** the signals above plus the D5 acceptance cases (`backend/src/common/graph-lms-assignment-model-acceptance.spec.ts`). **Contained:** release-profile gating and the ADR-007 kill switch deny the operation at the server; disabled routes answer the single registered disabled-operation response (`RELEASE.OPERATION.DISABLED`, feature 53 O-53-4 (decided 2026-10-09); today `503 RELEASE_AUTHORITY_UNAVAILABLE`). **Reversed:** remove the operation from the profile; retained records are never dropped; compensating records (supersession, correction) repair state without rewriting history.

**3. Completion path.**
- **IMPLEMENTED:** D2 policy-input boundary, D3 server primitives and D4 journey code merged through a PR to `dev`.
- **VERIFIED:** every anchor in the Test Coverage Map is green in its canonical check on the exact tree (canonical backend battery, portal tests, OpenAPI freshness).
- **CODE-CONVERGED:** the frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H (MASTERPIECE_WORKFLOW).
- **RELEASE-READY:** not claimable for `FIRST_SCHOOL_PORTAL_V1` (rows not listed). It becomes possible only when a later release profile lists the rows and the artifact, migration, configuration, recovery, security and operational evidence for that profile are ready.
- **PRODUCTION-COMPLETE:** only after deployment of such a profile, with the critical journey and the signals above healthy through the observation window and follow-ups owned.
- **FIXED-NOT-LIVE until then, with named owner actions:** (a) the owner signs the profile receipts and approves a later profile that lists these rows; (b) the school names the actors and policy values it owns (LB-04, LB-07); (c) counsel approves the privacy, consent and retention values (LB-08); (d) where a file or provider is involved, the owner decisions OWNER-FILE-001 / OWNER-PROVIDER-001 are reopened for that profile. Nothing here is called deployed or closed before those actions.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
