# Feature: LMS Assignment Journey

**Feature ID:** 64
**BrightPath feature:** BPB-LMS-ASSIGNMENT-JOURNEY
**Branch pattern:** `feature/64-lms-assignment-journey`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Staff publish an assignment to a server-derived class audience, learners submit work with truthful transfer/quarantine/submission states, graders return versioned results, and lateness is recorded as facts without automatic penalties.
**Graph tasks:** PRODUCT-D1-BPB-LMS-ASSIGNMENT-JOURNEY (spec) · PRODUCT-D2..D5-BPB-LMS-ASSIGNMENT-JOURNEY (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): no cross-feature edge; always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): [Feature 65 — LMS Assignment Model](feature-65-lms-assignment-model.md) (versioned assignment, audience and attempt entities this journey runs on); the private-file lifecycle features (BP-FILE-RESERVE/CONFIRM/SCAN/ATTACH, OWNER-FILE-001) for the attachment steps; the grade-lifecycle rows `BP-GRADE-*` for the review/publish rule
**Related:** PRODUCT_SPEC `BP-BLUEPRINT-0653-001`, `BP-BLUEPRINT-0654-001`, `BP-BLUEPRINT-0655-001`, `BP-BLUEPRINT-0656-001`; BLUEPRINT.md "Assignment Workflow" (lines 6379-6420); ADR-005/006/007; owner decisions OWNER-FILE-001, OWNER-COMMS-001, LB-18, LB-07-ACADEMIC; `LMS_LESSONS_CANVAS_BLACKBOARD_2026-10-09.md` sections 3.4, 3.5, 4.1-4.3 (concepts only)

---

## User Stories

### US-64.1: Publish an assignment to a server-derived audience
**As a** teacher with a current class/offering assignment and the publish capability  
**I want to** publish an immutable assignment version to the class or course audience the server derives, with in-app delivery records created atomically and any email/SMS sent later as a separate effect  
**So that** learners see exactly what was published, and a failed notification can never un-publish, duplicate or invent an assignment

**Priority:** P1  
**Independent test:** Publish with a forced rollback before commit and confirm no audience-visible publication and no dispatchable delivery exists; publish again, force a provider outage, and confirm the publication stands with delivery PENDING  
**Acceptance scenarios:** see ### US-64.1 under Acceptance Criteria  
**Requirements:** BP-BLUEPRINT-0653-001

### US-64.2: Submit work and see truthful states
**As a** enrolled learner (or an authorized staff member acting for the learner)  
**I want to** view the exact assignment, transfer an attachment through its one-purpose capability and submit a version-bound attempt that I can retry safely  
**So that** I am never told my work was submitted when only a file transfer, quarantine or pending state exists

**Priority:** P1  
**Independent test:** Upload and confirm a file without submitting; the learner view shows the file state and "not submitted"; submit twice with the same intent and get one attempt  
**Acceptance scenarios:** see ### US-64.2 under Acceptance Criteria  
**Requirements:** BP-BLUEPRINT-0654-001

### US-64.3: Review and publish results with minimum disclosure
**As a** scoped grader (teacher, head of department or moderator under the school rule)  
**I want to** list the permitted submissions, record exact marks and feedback, and return or publish the result under the approved review rule  
**So that** learners receive the authorized result, delivery state and read state stay separate, and corrections never erase earlier results

**Priority:** P1  
**Independent test:** Publish a result, record a provider acknowledgement, then a correction; the learner projection shows the latest result, delivery and read are separate fields, and the earlier result is retrievable as lineage  
**Acceptance scenarios:** see ### US-64.3 under Acceptance Criteria  
**Requirements:** BP-BLUEPRINT-0655-001

### US-64.4: Record lateness as facts, not penalties
**As a** school administrator or teacher reviewing late work  
**I want to** see authoritative receipt time, assignment version, extension version and resulting lateness facts, and route indeterminate network delay to a typed review  
**So that** no learner is penalized or labelled for misconduct by a network interruption or a missing policy

**Priority:** P2  
**Independent test:** Receive work after a simulated interruption with an authorized extension; the lateness fact shows the extension and a review task exists, and no penalty or misconduct record is written  
**Acceptance scenarios:** see ### US-64.4 under Acceptance Criteria  
**Requirements:** BP-BLUEPRINT-0656-001

---

## Requirements

### Functional Requirements

- **FR-001** (BP-BLUEPRINT-0653-001): Publishing MUST create one immutable assignment version (title, instructions, marks scale, due instant, resource references) and an audience snapshot that the server derives from the class or course-offering roster and the caller's current staff assignment; the client MUST NOT supply recipients or an audience list.
- **FR-002** (BP-BLUEPRINT-0653-001): The publication record and every per-recipient in-app delivery record MUST commit in one database transaction. A rollback before the durable commit MUST leave no audience-visible publication, no dispatchable per-recipient notification record and no external effect.
- **FR-003** (BP-BLUEPRINT-0653-001): Email, SMS or push notification MUST be a separate effect created only after the publication commit, with its own durable idempotency key per (publication version, recipient, channel), and only when the active profile enables that provider, purpose, consent and budget. A provider outage or lost response MUST leave delivery `PENDING` or `INDETERMINATE` while the publication remains authoritative; a retry MUST NOT republish or duplicate an effect.
- **FR-004** (BP-BLUEPRINT-0654-001): A learner MUST only read the exact published version and permitted resources of an assignment addressed to a roster they are currently enrolled in within the same tenant and school leaf; any other assignment answers `404`.
- **FR-005** (BP-BLUEPRINT-0654-001): Attachments MUST use the reserve, transfer, confirm, scan, `USABLE`, attach chain with one-purpose capabilities issued by NestJS. Only `USABLE` bytes MAY be attached to an attempt. Transfer success, quarantine and inspection states MUST be shown as file states and MUST NOT change the submission state.
- **FR-006** (BP-BLUEPRINT-0654-001): Submitting MUST create a numbered, version-bound attempt carrying a stable `intent_id` and a bound idempotency key; a retry with the same intent MUST return the same attempt, and the outcome MUST be exactly one of `COMMITTED`, `REJECTED`, `PENDING`, `CONFLICTED` or `INDETERMINATE`, shown as such after retry.
- **FR-007** (BP-BLUEPRINT-0654-001): The legacy direct paths MUST be removed or denied: multipart upload straight into assignment storage and the free-form `file_urls` JSON on `assignment_submissions` (conformance with `BP-BLUEPRINT-0399-AC-001`); a submission references opaque file ids only.
- **FR-008** (BP-BLUEPRINT-0655-001): Only a grader whose current staff assignment covers the class/offering AND who holds the exact capability MAY list or retrieve submissions, record marks and feedback, and return or publish a result; a stale assignment, revoked grant or other-school submission MUST deny without confirming the submission exists.
- **FR-009** (BP-BLUEPRINT-0655-001): Marks MUST be stored as exact decimals bounded by the assignment version's maximum; a result MUST be a versioned record, and a correction MUST create a new version that supersedes, not overwrites, the earlier version while the earlier version and its permitted audience history remain retrievable.
- **FR-010** (BP-BLUEPRINT-0655-001): Result delivery state (provider accepted, delivered, failed, indeterminate) and the learner's read state MUST be separate fields updated by separate events; a human read MUST NOT be inferred from provider acknowledgement.
- **FR-011** (BP-BLUEPRINT-0656-001): On every receipt the server MUST record the authoritative school-local receipt instant, the assignment version, the extension/accommodation version in force and the resulting lateness fact (`ON_TIME`, `LATE`, `WITHIN_EXTENSION`, `REVIEW_REQUIRED`) as facts separate from marks.
- **FR-012** (BP-BLUEPRINT-0656-001): No penalty, mark reduction or misconduct label MAY be applied unless an approved effective-dated assessment policy exists, an authorized actor records the override or correction, and notice plus appeal are available. Missing policy or indeterminate transfer/network delay MUST route to a typed review outcome; a correction MUST retain the original facts and decision.
- **FR-013** (BP-BLUEPRINT-0653-001, BP-BLUEPRINT-0654-001, BP-BLUEPRINT-0655-001, BP-BLUEPRINT-0656-001): Every query and write on this journey MUST predicate tenant, school leaf and resource (assignment, offering, class) explicitly because Prisma runs as `service_role` and bypasses RLS; the learner identity MUST come from the verified principal, never from the body.
- **FR-014** (BP-BLUEPRINT-0653-001, BP-BLUEPRINT-0654-001, BP-BLUEPRINT-0655-001, BP-BLUEPRINT-0656-001): Every endpoint MUST have a class-validator DTO and an OpenAPI description; every list is paginated (max 100); every effectful mutation (publish, submit, result, extension) implements the declared durable idempotency contract.
- **FR-015** (BP-BLUEPRINT-0654-001, BP-BLUEPRINT-0656-001): The journey is online-only in `FIRST_SCHOOL_PORTAL_V1` and in the portal generally (LB-18): no queued write, no cached private file URL. An offline draft on a native device is a separate admitted operation and is not created here.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0653-001`, `BP-BLUEPRINT-0654-001`, `BP-BLUEPRINT-0655-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-BLUEPRINT-0656-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- Learner, guardian and file operations are not in `FIRST_SCHOOL_PORTAL_V1` (staff-only cohort; OWNER-FILE-001 disables every BP-FILE row; OWNER-COMMS-001 disables messaging), so this whole journey is specified for a later profile and verified in test; nothing here ships in the first-school release.
- The assignment/attempt/result entities are owned by [Feature 65](feature-65-lms-assignment-model.md); this feature specifies the journey over them and does not redefine their keys.
- Notification channels are candidates only. The in-app delivery record is the default; email/SMS/push exist only when a profile enables the provider, purpose, consent and budget (CLAUDE.md rule 7).
- The review rule (who may return or publish) comes from the school's approved assessment policy (`BP-ASSESSMENT-POLICY-001`, LB-07-ACADEMIC); this feature never invents a default review stage or penalty.
- Learners are individuals with their own principal; a shared device or parent submission on behalf of a learner needs the guardian-link and delegation features and is not assumed.

---

## Edge Cases

- Publish is retried after a lost response: the same `intent_id` returns the same publication version; a new version is created only by an explicit edit.
- A learner is added to the roster after publication: the audience is a snapshot, so access requires an explicit audience-extension operation recorded as its own event; the new learner never sees an unpublished draft.
- The class roster is empty or the teacher's assignment is revoked between draft and publish: publication refuses with a typed reason and writes nothing.
- Two reconnect retries of one submission arrive concurrently: one attempt is committed, the other returns the same attempt.
- The file is `QUARANTINED`, `REJECTED` or still being scanned when the learner presses submit: the attempt is refused (or committed without it if the learner explicitly chooses text-only) and the learner view lists the file with its true state.
- The grade is corrected after the learner has read the first result: a new version is created and the learner sees the latest with a "revised" marker; the earlier read event stays attached to the earlier version.
- A timestamp arrives from a device with a skewed clock: only the server receipt instant is authoritative.
- An extension is granted after the work is already marked `LATE`: the lateness fact is re-derived as a new fact version; the original fact stays.

---

## Success Criteria

- **SC-001**: All 5 acceptance-criterion entries have an executable anchor for each of D1..D5 (25 anchor rows) and every Gherkin scenario passes in the canonical backend check.
- **SC-002**: Forced rollback before commit leaves zero audience-visible publications and zero dispatchable delivery records in a transaction-level assertion; forced provider outage after commit leaves exactly one publication and one delivery effect per recipient/channel after any number of retries.
- **SC-003**: A transfer-only (unsubmitted) file never produces a `COMMITTED` attempt; every attempt state after a retry equals the state before it.
- **SC-004**: No result, penalty or lateness fact is written by a request from a user outside the current scoped-grader set (cross-tenant, cross-school, stale-grant negative tests all deny).
- **SC-005**: Zero automatic penalty rows or mark changes are created from lateness alone in any test.

---

## Data Ownership & Isolation

Scope = tenant + school leaf + resource (assignment version, class or course offering). Role labels never create authority; the exact capability plus a current staff assignment (or learner enrolment) does (ADR-006, `RBAC.md`).

| Rule | Requirement |
|------|-------------|
| **Publish** | Caller needs capability `assignment.publish` (name assigned by the operation catalogue) AND a current staff assignment to the target class/offering in the same school leaf. The audience is derived from the roster of that class/offering in that leaf; a group-root administrator with no leaf grant cannot publish. |
| **View / attempt** | Learner principal resolved from the session; requires current enrolment in the audience snapshot of that published version, same tenant and leaf. Cross-tenant or other-class ids answer `404` (never `403`) to avoid confirming existence. |
| **Grade / return / publish result** | Needs `assignment.grade` plus current staff assignment to the submission's class/offering; the approval step uses the school's separation-of-duties rule (author cannot approve their own result when the policy says so). |
| **Extension / lateness review** | Needs `assignment.extend` or `assignment.lateness.review`; a teacher may extend only for learners in their own offering. |
| **Delivery state** | Provider callbacks authenticate with the provider's verification, resolve to the original delivery row, and never carry a caller-chosen tenant. |
| **Parents / guardians** | Out of this profile; any future read goes through the guardian-link relationship feature, never through the learner's credentials. |
| **Delegation ceiling** | A teacher can delegate marking only within the ceiling set by the grant (OWNER-GRANT-001); a delegate never exceeds the delegator's scope. |
| **Denial logging** | Denials log operation id, denial class and a hashed resource reference; they do not log submission text, marks or file names. |

Current-state facts the implementation must correct: `lms_assignments` has `tenant_id` and `class_id/course_offering_id` but no `school/organization` column, so a same-tenant other-school class id is not excluded by a column predicate today; `assignment_files`, `submission_files` and `assignment_reminders` have no foreign keys and (for the first two) no school scope.

---

## Key Entities

- **Assignment version**: immutable published snapshot of title, instructions, mark scale, due instant, resource references (owner: Feature 65).
- **Publication**: the committed event binding one version to one audience snapshot; carries `intent_id`, actor, capability, time.
- **Audience snapshot**: the server-derived list of recipient principals at the publication instant.
- **Delivery**: one per (publication, recipient, channel): in-app record plus optional provider effect, with state `PENDING`, `PROVIDER_ACCEPTED`, `DELIVERED`, `FAILED`, `INDETERMINATE`.
- **Attempt**: a numbered, immutable submission by one learner for one version, with `intent_id` and idempotency key.
- **File reference**: an opaque BrightPath file id with a lifecycle state (`RESERVED`, `QUARANTINED`, `USABLE`, `REJECTED`) attached to an attempt.
- **Extension / accommodation**: an authorized, versioned change to the effective due instant for one learner.
- **Lateness fact**: derived, versioned record of receipt instant, version, extension version and classification; never a mark.
- **Result**: a versioned mark/feedback record (`DRAFT`, `RETURNED`, `PUBLISHED`, `SUPERSEDED`) with lineage to the superseded version.
- **Read receipt**: the learner's own view event for a result version.

---

## API Requirements

Existing routes (from `backend/src/assignments` and `backend/src/lms`) are reused where compatible. New operations are proposed; `catalogue_operation_id` values are assigned by LB-09. All lists: `limit <= 100`, cursor pagination. All mutations require the durable idempotency contract (`Idempotency-Key` header plus body `intent_id`). Rate limits: the assignment and LMS controllers declare no `@Throttle` today and rely on the global provisional throttlers, so each route here MUST declare a named throttle keyed on the verified principal plus tenant (SECURITY_SPEC 1.2; counters in the shared `PostgresThrottlerStorage`, fail closed when the store is unavailable). Provisional planning values until the enabling profile records its deadline-hour measurement: publish 10 per minute per principal; attempt submit 6 per minute per learner and 600 per minute per school leaf (sized for the 200-learner deadline burst in Non-Functional Requirements); results 60 per minute per grader; read receipts 60 per minute per learner. Over-limit answers 429 with `Retry-After` and the typed envelope, and a retry with the same `intent_id` after the window returns the original attempt.

| Method | Path | Purpose | DTO / response | Errors | Predicate |
|--------|------|---------|----------------|--------|-----------|
| `PATCH` | `/assignments/:id/publish` (existing, to be replaced by the next row) | legacy flag flip `is_published` | - | - | to be retired for the new flow |
| `POST` | `/assignments/:id/publications` | publish an immutable version to the server-derived audience | body `{ intent_id, version }` (no recipients); `201 { publicationId, version, audienceCount }`; replay returns the same body with `200` | `400` validation, `403` capability, `404` assignment/roster, `409` stale version, `422` empty audience | tenant, leaf, assignment, staff assignment |
| `GET` | `/assignments/:id/publications/:publicationId/deliveries` | per-recipient delivery state | cursor page of `{ recipientRef, channel, state, updatedAt }` | `403`, `404` | same + grader/owner |
| `GET` | `/assignments/:id` (existing) | learner/staff view of the exact published version | version DTO | `404` | audience membership |
| `POST` | `/assignments/:id/attempts` | submit a numbered attempt | body `{ intent_id, text?, linkUrl?, fileIds[] }` (file ids only); `201 { attemptNo, state }` | `400`, `404`, `409 CONFLICTED`, `422 FILE_NOT_USABLE`, `409 ASSIGNMENT_CLOSED` (the registered error map has no 423 status; closed-for-submission is a state conflict) | learner enrolment |
| `GET` | `/assignments/:id/attempts/me` | the caller's attempts with file states | page of attempts | `404` | learner |
| `POST` | `/assignments/:id/extensions` | grant an extension/accommodation fact | `{ studentRef, dueInstant, reasonCode }` | `403`, `404`, `409` | staff assignment, own offering |
| `GET` | `/assignments/:id/submissions` (existing) | grader list | page, `limit<=100` | `403` | grader scope |
| `POST` | `/assignments/submissions/:attemptId/results` | record marks/feedback and optionally return/publish | `{ intent_id, score (decimal string), feedback, action: 'SAVE' or 'RETURN' or 'PUBLISH' }`; `201 { resultVersion, state }` | `400`, `403`, `404`, `409` stale base, `422` over max | grader scope + review rule |
| `POST` | `/assignments/results/:resultId/read` | learner read receipt | `204` | `404` | learner |
| `POST` | `/assignments/lateness/:attemptId/review` | typed review outcome for late/indeterminate work | `{ outcome: 'ACCEPT' or 'ACCEPT_WITH_EXTENSION' or 'APPLY_POLICY' or 'REFER', reasonCode }` | `403`, `404`, `409` | lateness reviewer |

Files: `POST /files/upload-url` and `POST /files/confirm` (existing) become the reserve and confirm steps for the one-purpose capability; the multipart routes `POST /assignments/:assignmentId/files` and `POST /assignments/submissions/:submissionId/files` are removed or denied. Provider webhooks (if a channel is enabled) are separate, signature-verified routes owned by the communications features.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (React + MUI v7; `apps/portal/src/pages/lms/*`) is the staff surface in this feature; learner screens belong to the native app (phone-first, Material 3 / Flutter) and the PWA only if the profile admits it.

- **AssignmentsDashboard (staff)**: list with filter by class; "Publish" opens a confirmation dialog showing the server-derived audience count and the due time in school-local time; loading skeleton; empty state ("No assignments yet"); error alert with retry; denied state ("You are not assigned to this class"); duplicate publish shows the existing publication, not an error.
- **Delivery status panel**: per-recipient state with `PENDING`/`INDETERMINATE` labels and a "retry delivery" action that never republishes.
- **AssignmentSubmissions (grader)**: paginated submission list with lateness chip, file state chips, mark entry with decimal validation against the maximum, "Return" and "Publish" actions gated by the review rule, history drawer showing result versions.
- **Learner view (native, Flutter)**: assignment detail with exact version and resources, attachment tile showing `Uploading`, `Scanning`, `Ready`, `Rejected`; a "Submitted" banner appears only for a `COMMITTED` attempt; a separate "Not submitted yet" banner while only files exist; explicit `Pending` and `Could not confirm` states with a safe retry; online-only message when there is no connection (no local queue in this feature).
- **Accessibility**: WCAG 2.2 AA; status is text plus icon; focus is moved to the result banner after submit; screen-reader labels for file states; touch targets at least 48 dp on native.
- **Offline / online-only**: portal shows an explicit offline state and saves nothing (LB-18); native shows online-only for submit.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Migrations under `supabase/migrations/YYYYMMDDHHMMSS_*.sql`; Prisma schema regenerated; RLS enabled on every new table; every table carries `tenant_id` and a school-leaf `organization_id` (ADR-006). Table names are proposals shared with Feature 65 and must be reconciled with it before the first migration.

| Table | Key columns | Constraints |
|-------|-------------|-------------|
| `assignment_versions` | `id`, `tenant_id`, `organization_id`, `assignment_id`, `version_no`, `title`, `instructions`, `max_score numeric(6,2)`, `due_at timestamptz`, `payload_hash` | `unique(assignment_id, version_no)`; rows immutable (no update trigger); `max_score > 0` |
| `assignment_publications` | `id`, tenant, leaf, `version_id`, `intent_id`, `idempotency_key`, `published_by`, `published_at`, `audience_hash` | `unique(tenant_id, intent_id)`; written in the same transaction as deliveries |
| `assignment_deliveries` | `id`, tenant, leaf, `publication_id`, `recipient_principal_id`, `channel`, `state`, `idempotency_key`, `provider_ref`, `updated_at` | `unique(publication_id, recipient_principal_id, channel)`; state check constraint |
| `assignment_attempts` | `id`, tenant, leaf, `assignment_id`, `version_id`, `student_id`, `attempt_no`, `intent_id`, `idempotency_key`, `state`, `text_body`, `receipt_at` | `unique(assignment_id, student_id, attempt_no)`; `unique(tenant_id, intent_id)` |
| `assignment_attempt_files` | `attempt_id`, `file_id`, tenant, leaf | FK to the file lifecycle record; requires `USABLE` at attach |
| `assignment_extensions` | `id`, tenant, leaf, `assignment_id`, `student_id`, `due_at`, `reason_code`, `granted_by`, `version_no` | append-only versions |
| `assignment_lateness_facts` | `id`, tenant, leaf, `attempt_id`, `receipt_at`, `version_id`, `extension_version`, `classification`, `review_state` | append-only; never carries a mark change |
| `assignment_results` | `id`, tenant, leaf, `attempt_id`, `result_version`, `score numeric(6,2)`, `feedback`, `state`, `supersedes_id`, `decided_by` | `unique(attempt_id, result_version)`; score `<= version max_score` enforced in service and by trigger |
| `assignment_result_reads` | `result_id`, `student_id`, `read_at`, tenant, leaf | `unique(result_id, student_id)` |

Existing columns to retire or neutralise: `assignment_submissions.file_urls` (Json), `lms_assignments.late_penalty_percent` (no automatic effect), the single `status` string on `assignment_submissions`. Backfill: map existing rows to attempt 1 / result version 1 with `state` derived from `status` and keep the old columns read-only until the contract step. Migration order: expand (new tables) -> dual write -> read cutover -> contract. Every migration has a reverse script; money is not involved (marks are decimal).

---

## Security, Privacy & Offline

- **Threats**: IDOR across tenants/schools on assignment, attempt and result ids; a learner reading another learner's attempt or result; double publication or double notification on retry; a transfer-only file shown as "submitted"; grade publication by an unauthorized or stale grader; penalty or misconduct label from a network delay; public file URLs; mass assignment of `tenant_id` or recipient lists.
- **PII classes**: learner identity and academic performance (marks, feedback, attempt text) are student-record data; attachments are private files; delivery rows hold recipient refs and provider ids, not message bodies beyond the template reference. Learners may be minors: minimum disclosure applies (a result is visible only to the learner and authorized staff).
- **Audit events** (atomic with the mutation): `assignment.published`, `assignment.delivery.state_changed`, `assignment.attempt.committed|rejected|conflicted`, `assignment.extension.granted`, `assignment.lateness.reviewed`, `assignment.result.saved|returned|published|superseded`. Payloads hold ids and states, not text.
- **Offline**: online-only. No allowlisted offline operation is created by this feature; an offline draft or queued attempt requires its own admitted operation, encrypted partition and custody rules (see the API-sync feature) and is not enabled. Private signed file URLs are never cached.
- **Signals** (from the source candidate): `submission_indeterminate_age`, `lateness_review_age`, `result_publication_conflict`. Recovery: reconcile the original submission and receipt evidence, allow authorized extension/correction review and issue a superseding result without discarding prior work.

---

## Non-Functional Requirements

| Area | Requirement |
|------|-------------|
| **Performance (p95, production tier)** | Publish (class of 60 learners) under 800 ms; attempt submit under 400 ms; grader list page (100 rows) under 500 ms; learner assignment view under 300 ms. |
| **Phone / data budget** | Learner list and detail responses under 20 KB gzipped per screen; attachments transfer in resumable parts only on explicit tap; works on a 2-3 GB RAM Android phone over 3G, with first useful paint of the assignment screen under 4 s on the profile's measured low-end device (thresholds are versioned profile evidence, not set here). |
| **Scale** | Per school: up to 1,500 learners, 150 staff; a publication fans out to at most the roster of one class/offering (typically <= 120); deliveries are inserted in batches of 500 inside the transaction. Concurrency: 200 simultaneous submissions per school at deadline without attempt duplication. |
| **Availability / RPO / RTO** | acknowledged commits are durable in the primary database (server holds them); an unacknowledged client submit is lost if the device is lost (stated in the UI). RTO follows the backend profile; the deadline hour is the peak, so submit routes have their own throttle class. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent. |
| **Localisation** | School-local time zone for due/receipt instants; English first (OWNER-UX-001); right-to-left and local numerals are not assumed; marks use the school's decimal convention. |
| **Accessibility** | WCAG 2.2 AA portal and native; status never by colour alone. |
| **Retention** | Attempts, results and lateness facts follow the school's retention schedule (LB-08); files follow the file-lifecycle retention; results are retained with lineage and are not deleted by a correction. |

---

## Observability & Operations

- **Logs**: structured and redacted - operation id, tenant/leaf hashes, assignment id, state transitions; never text bodies, marks or file names.
- **Metrics**: `assignment_publish_total{outcome}`, `assignment_delivery_pending_age_seconds`, `assignment_attempt_state_total{state}`, `assignment_attempt_indeterminate_age_seconds`, `assignment_lateness_review_age_seconds`, `assignment_result_conflict_total`.
- **Traces**: one trace per publish with child spans for the transaction and each delivery effect; the idempotency key is a span attribute (hashed).
- **Alerts / SLO**: SLO: 99.5 percent of submits resolve to a non-indeterminate state within 60 s over a rolling 28-day window. Page when the oldest `assignment_attempt_indeterminate_age_seconds` exceeds 300 s (five times the SLO window) or when more than 0.5 percent of submits in any 15-minute window stay indeterminate past 60 s; ticket when the oldest `assignment_delivery_pending_age_seconds` exceeds 900 s or `assignment_lateness_review_age_seconds` exceeds 7 days. These values are provisional and are replaced by the enabling profile's measured thresholds (OPEN item 5).
- **Audit**: the events listed above; searchable through `BP-AUDIT-SEARCH-001`.
- **Runbook**: "Stuck indeterminate submissions" and "Publication fan-out failed" entries in the launch runbook: query attempts by `state`, reconcile with the original `intent_id`, never delete an attempt.
- **Support tooling**: a read-only lateness review queue for administrators; operators have no routine access to school content.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Idempotency / reconciliation / recovery |
|---------|-----------|------------------------|-----------------------------------------|
| Network loss during submit | Client timeout; server has no attempt for the `intent_id` | "Could not confirm - your work is not submitted yet. Retry." | Retry with the same `intent_id` returns the committed attempt or creates exactly one |
| Lost response after commit | Retry finds the committed attempt | Banner switches to Submitted on retry | Same attempt returned; no second attempt number |
| Provider outage after publication commit | Delivery effect fails; state `PENDING`/`INDETERMINATE` | Publication visible; delivery panel shows pending | Effect retried by key; never republishes |
| Partial write | Single transaction rolls back publication + deliveries | Publish fails with a retryable error | No audience-visible rows remain |
| Duplicate publish request | `unique(tenant_id, intent_id)` | Existing publication returned | None needed |
| Concurrent edit of marks | Compare-and-set on `result_version` | `409` with the latest version | Grader reloads and re-applies |
| File rejected after attach | Scan result `REJECTED` | File chip shows Rejected; attempt flagged for the learner | Learner submits a new attempt; old one retained |
| Revoked grader mid-flow | Next call fails scope check | `403`, draft retained for a new grader | Reassign and continue |
| Learner un-enrolled mid-attempt | Enrolment check at commit | Attempt refused with a typed reason | Draft retained for review |
| Clock skew | Server receipt instant authoritative | Client times ignored | Lateness fact from server time |

---

## Rollout, Migration & Feature Flags

- **Release-profile gating**: every operation here is a new catalogue operation, disabled by default and absent from `FIRST_SCHOOL_PORTAL_V1`. A later profile enables them one by one after owner decisions on files, communications and learner access. Legacy routes stay denied by `ReleaseAdmissionGuard` in production until then.
- **Migration order (expand/contract)**: (1) create new tables with RLS; (2) dual-write attempts and results alongside the old `assignment_submissions` columns; (3) backfill historic rows (`attempt_no=1`, `result_version=1`) in idempotent batches of 500; (4) switch reads; (5) retire `file_urls` and the free-text `status`. Each step is reversible until step 5.
- **Data import**: no import from an external LMS in this feature.
- **Flag / kill-switch**: the signed profile row is the switch; there is no environment flag. Disabling the `publications` row stops new publications while existing ones stay readable.
- **Rollback plan**: revert to reading the old tables (kept in sync until contract); published versions and attempts are never deleted by rollback.

---

## Dependencies, Risks & Open Questions

| Risk | Mitigation |
|------|------------|
| Two parallel submit paths (`/assignments/:id/submit` and `/lms/assignments/:id/submit`) drift | One shared attempt service; the LMS route delegates to it; a parity test per anchor |
| Deadline traffic spike causes duplicate attempts | Unique `(assignment, student, attempt_no)` and `intent_id`; load test at 200 concurrent |
| Notification cost/consent unknown | In-app only until OWNER-COMMS-001 is re-decided; channel table is data, not code |
| Penalty policy pressure from schools | The lateness fact is stored separately; a penalty needs the approved policy feature |
| Files disabled in release 1 | Text and link attempts work without files; file steps tested with a fake capability |
| Naming drift with Feature 65 | Reconcile table names in one review before the first migration |

**Upstream**: Feature 65 (entities), file lifecycle rows, grade lifecycle rows, academic assignment rows (`BP-ACADEMIC-ASSIGNMENT-001`), ADR-005/006/007. **Downstream**: [Feature 63](feature-63-lms-analytics-recognition.md) reads participation facts from this journey.

**Open questions**
1. Which review rule applies to returning versus publishing results in the first LMS profile? - owner, via LB-07-ACADEMIC (assessment policy), before D3.
2. Are email/SMS notifications wanted at all for assignments? - owner, OWNER-COMMS-001 re-decision.
3. Maximum attempts per assignment and whether redo is a separate operation - school policy value (LB-07), no default invented.
4. Do guardians receive result notices? - guardian-link and LB-08 decisions; assumed no.
5. OPEN - throttle values (API Requirements) and alert thresholds (Observability) are provisional engineering defaults - owner: technical owner with the operations owner, due with the load run of the profile that first enables this journey; recommended default: keep the stated values.

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **DC-1** (DECIDED). Consistency-pass change 1: lms_attempts split into lms_assignment_attempts (feature 65) and lms_quiz_attempts (feature 71). **Decided value:** Confirmed. Two tables with separate lifecycles: assignment attempts (submission versions, lateness fact, review/return) and quiz attempts (server-timed window, answer saves, protected answer keys). Each carries tenant_id and organization_id, intent_id with unique(tenant_id, intent_id), and unique (item, learner, attempt_no). Feature 65's online_quiz format references a quiz attempt by id and version (see O-65-3).
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-07-VALUES** (DECIDED-PENDING-EVIDENCE). School policy values needed by many specs (README: LB-07 in 8 specs; plus every spec item owned by 'school via LB-07'): assessment moderation/appeal (01), eligibility/recognition (03), admission policy and states (04), safeguarding/placement/handover and clinical protocols (06, 07), emergency authority (09), fee schedule, cash custody, allocation, discounts, due policy (18, 19), promotion/repeat/graduation (22), curriculum, calendar and levels (24), library fines (23), attendance registers/statuses/correction window (31), vehicle safety evidence (38), event holds/waitlists (46), quiet hours (47), alumni fund catalogue (48), asset approval thresholds and accounting fields (58, 59), independent safety reviewer (60), cue reviewer and window (63), review rules (64), late/missing work and text ceiling (65), content categories (66), topic publishers and appeal windows (67, 68), quiz policy and categories (70, 71), timetable values (89). **Decided value:** LB-07 Option A governs: the school's own written policies are encoded as versioned configuration the school signs off; BrightPath invents no policy value. Product-safety defaults that bind until a signed version exists: every dependent operation is disabled (absent); no default-present attendance, no mark-all; no self-approval of grades, no preparer-approver overlap in finance; corrections append with a reason; allocation is an explicit preparer act; no fine, penalty, waitlist, hold, appeal window or category exists until the school supplies it (create is refused, not defaulted); quiz post-deadline saves are not authorised; late/missing treatment is the explicit value 'none'. Dates: assessment policy 2026-11-06 (else the eight grade rows leave the profile), attendance and finance 2026-11-13. Evidence that changes it: the school's signed policy version for that domain.
- **LB-07-SCHOOL-FACTS** (OWNER-ONLY). School decisions for which the specs deliberately state no default: whether restorative practice is offered (60 Q5), maximum attempts per assignment and whether redo is a separate operation (64 Q3), disposal accounting treatment (58 Q4), clinical authority and protocol content (07), emergency authority holders and templates (09). **Decided value:** Not decided here: each is a fact the school's competent authority supplies through the LB-07 questionnaire (sent within one working day of the school being named, latest 2026-10-26). Until supplied the dependent capability does not exist. Stays open, owner-only.
- **LB-34** (DECIDED-PENDING-EVIDENCE). Rate-limit calibration: every provisional per-operation throttle a spec introduces (04, 08, 24, 28, 29 FR-032, 44, 54, 59, 64, 68, 69 FR-012, 75, 84, 89) plus the live tiers. **Decided value:** Adopt each spec's stated value as the provisional planning value, implemented as a per-route @Throttle override read from configuration, on the shared PostgresThrottlerStorage across Vercel instances, fail-closed on counter-store failure, answering 429 with Retry-After and a neutral body. Live tiers stay short 5/1 s, medium 30/10 s, long 120/60 s. Calibration rule: after the LB-34 staging load run a value may be lowered freely and raised only by a recorded decision citing the measurement; final values are frozen in the release receipt. Named values: alumni writes 20/min per principal and 300/h per tenant (44); payroll 10/10/5 per principal per hour (29); LMS offline preload 10/h and renewals 30/h per principal (69); provider prompts 3 per payer per 10 min, 30 per tenant per min, payouts/mandates 10 per approver per hour (75); barcode lookups 60/min per principal (59). Evidence that changes it: the LB-34 staging load run (150 staff on one address, credential-stuffing test).
- **OPS-ALERTING-THRESHOLDS** (DECIDED-PENDING-EVIDENCE). Alert thresholds and on-call routes introduced by specs (README item 'alert thresholds under OPS-ALERTING-001'): 03, 05, 09, 16, 23, 28, 29, 33, 36, 38, 55, 56, 63, 64, 66, 68, 73, 78, 82, 83, 86, 91, 93, 95, 96. **Decided value:** Adopt each spec's stated recommended default as the provisional threshold, routed through the OPS-ALERTING-001 stack (Checkly plus Pushover default, Better Stack fallback) to the solo on-call owner. Invariant breaches page at a threshold of one and are never tuned away: publication without consent read or public projection without PUBLISHED record (03), double open loan for one copy (23), any job_effect_duplicate_total increment (95), any admission without a capability owner or impersonation row without expires_at (82), any committed audit-write failure (03). Age/ratio alerts start at the spec defaults (for example 09: 1 h/24 h indeterminate, 10 min outbox, 2 school days untriaged; 56: provider-effect indeterminate ticket 15 min, page 4 h, payment-class 1 h; 95: pending > 10 min, 3 lease losses in 1 h, lag > 2x interval; 96: accept failures > 5 per invitation per hour or 3x trailing rate; 82: cross-scope denials > 5x trailing 7-day hourly mean, minimum 20/h; 28: > 20 denials per class in 15 min or 3x median after a generation change; 38: open uncertain handover 10 min; 63: stale cue 5 school days; 91: conflicted component 10 school days as a rule value). Evidence that changes it: alert volume and false-positive rate over staging and the 28-day observation window (only age/ratio thresholds may move; invariant pages stay at one).
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-09-1** (DECIDED). Which channels and providers does the first communication profile enable? **Decided value:** None in release 1: messaging, announcements, comms, event feed and push are absent from the build; Resend sends only invitation and recovery mail. A later communication profile names country, channel, provider and consent basis under OWNER-PROVIDER-001.
- **O-64-2** (DECIDED). Are email/SMS notifications wanted for assignments; do guardians receive result notices? **Decided value:** In-app only until OWNER-COMMS-001 is re-decided; no guardian notices.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

Anchor mix for this feature: JEST-CASE x19, SPEC-CASE x5, VITEST-CASE x1.

| Layer | Plan for this feature |
|---|---|
| Unit (Jest, mocked Prisma) | Policy helper (`graph-lms-assignment-journey-policy-helper.spec.ts`): publication atomicity rule, attempt state machine (`COMMITTED`/`REJECTED`/`PENDING`/`CONFLICTED`/`INDETERMINATE`), lateness classification, result-version lineage; table-driven and property tests (retry never changes state). Services and helpers in `backend/src/assignments` and `backend/src/lms` with mocked Prisma. |
| Integration (real PostgreSQL via the canonical Docker battery) | Real PostgreSQL: forced rollback inside the publish transaction (throw after delivery insert) leaves zero rows; unique `(tenant_id, intent_id)` and `(assignment_id, student_id, attempt_no)` under 200 concurrent submits; compare-and-set on `result_version`; RLS present on every new table. |
| Contract (OpenAPI + generated TypeScript/Dart clients) | OpenAPI for the new publication, attempt, extension, result and lateness-review operations; generated TypeScript and Dart projections regenerated; DTOs reject `tenant_id`, recipient lists, `file_urls` and client-supplied `student_id`; error codes registered. |
| End-to-end (Playwright, portal) | Playwright (portal staff): teacher publishes and sees the audience count, delivery panel shows `PENDING` after a stubbed provider outage, grader enters decimal marks and sees a correction history. Learner journey is native and is not asserted in Playwright. |
| Device (Flutter integration_test) | Flutter `integration_test` for the learner submit flow once the native assignment screens exist: airplane-mode submit shows "Could not confirm", retry yields one attempt (the offline queue itself is out of scope). |
| Load / performance (k6) | k6: 200 learners submit in the last 60 seconds before a deadline for one school; p95 under 400 ms, zero duplicate attempts, zero 5xx. |

**Security and isolation negative cases (each is a required test):**

- Cross-tenant and cross-school assignment, attempt and result ids answer `404` on every route (IDOR matrix).
- A learner cannot read another learner's attempt or result, nor peers' marks.
- A teacher not assigned to the class cannot publish, list, grade, return, extend or review lateness.
- A revoked or expired grant fails on the next call (stale-grant test).
- Multipart and public-URL attachment paths are denied by direct call (`BP-BLUEPRINT-0399-AC-001`).
- Mass assignment of `tenant_id`, `score` over the version maximum and recipient lists is rejected.

**Mutation proofs (revert, watch fail, restore, watch pass):**

- Remove the same-transaction delivery insert and watch the rollback anchor (0653) fail; restore.
- Let a transfer response set attempt state to committed and watch the 0654 anchor fail; restore.
- Let provider acknowledgement set `read_at` and watch the 0655 anchor fail; restore.
- Apply `late_penalty_percent` to the mark and watch the 0656 anchor fail; restore.

Standard gates for every task of this feature: `docker info` first (a dead daemon makes a run exit 0 with an empty log), then `node scripts/canonical-backend-verification.mjs run` followed immediately by `check`; coverage gate 99/99/99/81 (lines/statements/functions/branches); `bash scripts/ci-local-gates.sh` including the `tsc` gate (ts-jest is transpile-only); god-file caps (backend services <= 200 lines, controllers <= 150, portal source <= 300, Flutter lib <= 200; specs exempt, extract `-helper.ts` files instead); `backend/openapi.json` freshness (`cd backend && npm run swagger:export`) and regenerated TypeScript/Dart projections; semgrep invariants ratchet (`scripts/semgrep-invariants-ratchet.sh`, finding count may not exceed `.semgrep-baseline`); portal `pnpm --filter @brightpath/portal test`; Flutter `flutter test` with `FLUTTER_SUPPRESS_ANALYTICS=true`. Every guard is proven by a mutation proof (revert the guard, watch the anchor fail, restore, watch it pass) and recorded in `scripts/masterpiece/state.json` with the clause id (`spec_clauses`).

---

## DevSecOps & Supply Chain

**STRIDE per operation group**

| Threat | Scenario | Control |
|---|---|---|
| Spoofing | Learner id taken from the body to submit as someone else | Learner principal from the verified session only |
| Tampering | Marks edited after publication or file swapped after confirm | Immutable versions; result supersession; object identity and digest verified at confirm |
| Repudiation | Grader denies a mark or learner denies a submission | Atomic audit events with actor, capability, time and version |
| Information disclosure | Another learner's work or marks leaked; signed URLs shared | Scoped reads, `404` on foreign ids; no bearer-style file links (re-authorize on every read) |
| Denial of service | Deadline spike or upload flooding | Dedicated throttle class; size limits from the file profile; idempotent retries |
| Elevation of privilege | Learner uses grader endpoint; stale teacher grades | Capability plus current staff assignment on each call; review rule server-side |

**OWASP API Top 10 / ASVS mapping**

- API1 Broken object level authorization: assignment/attempt/result ids scoped by tenant, leaf, class.
- API3 Broken object property level authorization: DTO whitelist (no `score` from learners).
- API4 Unrestricted resource consumption: page size <= 100, body limits, throttles.
- API6 Unrestricted access to sensitive business flows: publish and submit are idempotent and rate limited.
- API8 Security misconfiguration: multipart direct upload removed.

- OWASP API Top 10 mapping for this feature is given per row; ASVS V4 (access control), V5 (validation), V7 (error handling and logging) and V13 (API) are the controlling chapters.

**SAST / DAST / semgrep:** Semgrep rule: a Prisma write on `assignment_*` tables without `tenant_id` in the predicate fails; rule: no `late_penalty_percent` read in mark computation. Baseline must not grow.

**Secrets:** No new secrets. Provider credentials for any enabled channel stay in the provider-custody lane; they never enter attempt, delivery or audit payloads.

**Dependencies and SBOM:** No new runtime dependency planned. Any virus-scanner or file-type library belongs to the file lifecycle feature with its own licence, CVE and lockfile review. SBOM unchanged.

**Least privilege:** Backend uses `service_role` (bypasses RLS) so every query carries explicit tenant + leaf + resource predicates; migrations create RLS policies for non-bypass roles; no table grants to `anon`.

---

## Code Quality & Consistency

**Layering.** controller (`assignments*.controller.ts`, `lms-*.controller.ts`) -> service (`assignments.service.ts`, `assignment-submissions.service.ts`, `lms-submissions.service.ts`) -> helpers (`assignment-submit.helper.ts`, `lms-submit-policy.helper.ts`, new `assignment-publication.helper.ts`, `assignment-lateness.helper.ts`).

**Reuse (named modules).**

- `assignment-grade-authz.ts` and `assignment-tenant-guard.ts` for scope predicates
- `assignment-submit.helper.ts` (student/enrolment resolution) shared by both submit routes
- `assignment-file-object-delete.helper.ts` and the `files` module (`/files/upload-url`, `/files/confirm`) for the capability steps
- `assignment-reminders.service.ts` for scheduled reminders (separate effect lane)
- portal pages `AssignmentsDashboard.tsx`, `AssignmentSubmissions.tsx`

**Naming and errors.** Registered error codes (`ASSIGNMENT_AUDIENCE_EMPTY`, `FILE_NOT_USABLE`, `ATTEMPT_CONFLICT`, `RESULT_STALE_BASE`); snake_case columns, camelCase DTO properties already used in the module; one attempt service for both routes.

**File-size caps.** Services <= 200 lines, controllers <= 150: extract publication, lateness and result-lineage logic into `-helper.ts` files; `assignments.service.ts` must not grow.

**Generated code.** Prisma client, OpenAPI and client projections are regenerated only through pinned scripts; `apps/portal/src/integrations/supabase/types.ts` untouched.

**Sibling consistency.** Mirror Feature 65 table and state names, Feature 63 participation facts, and the grade-lifecycle state enum; avoid a second `status` string.

---

## UX Content, Design System & Accessibility

**Design system.** Portal: MUI v7 `DataGrid`/`Table`, `Chip`, `Alert`, `Dialog`, `Snackbar` with `sx`/`styled`; native: Material 3 components and Cupertino adaptations, no WebView.

**Information architecture.** Staff: Assignments (list, detail with Publications and Submissions tabs). Learner (native): Today -> Assignment -> Submission. Results appear on the assignment, never as a mute/hide switch.

**Copy and microcopy (plain language, say what to do).**

| Situation | Text |
|---|---|
| Before submit | Your file is uploaded. It is not submitted yet - tap Submit to hand it in. |
| Unconfirmed | We could not confirm your submission. Your work is not handed in yet. Try again. |
| Committed | Submitted on {date} at {time}. Receipt {id}. |
| Late with extension | Received within your extension. Your teacher will review if needed. |
| Delivery pending | Notification is waiting to be sent. The assignment is already published. |
| Offline | You are offline. Connect to submit; nothing is saved on this device. |

**Localisation / RTL readiness.** School-local time and dates; English first; strings externalised; no assumption of Latin numerals; logical properties for RTL readiness; long names wrap.

**Responsive and low-bandwidth.** List endpoints return <= 20 KB; attachments transfer on explicit tap with resumable parts; no images in lists; skeleton loaders; works on a 2-3 GB RAM Android over 3G.

**WCAG 2.2 AA checks and how they are tested.**

| Check | How tested |
|---|---|
| Keyboard operation of publish dialog, grid and mark entry | Vitest + testing-library; Playwright keyboard run |
| Screen reader: file state and attempt state announced as text | Axe + manual TalkBack/NVDA pass |
| Contrast >= 4.5:1, state never by colour alone | Axe color-contrast |
| Touch targets >= 48 dp native, >= 48 x 48 CSS px web (24 px only as a recorded exception) | Flutter widget test with semantics; visual snapshot |
| Focus moves to result banner after submit | Integration test asserting focus node |

---

## Compliance & Data Governance

**Data classes and minimisation.**

| Class | Examples in this feature | Minimisation rule |
|---|---|---|
| Student record (minor) | attempt text, marks, feedback, lateness facts | Visible only to the learner and scoped staff; no use for profiling |
| Private file | attachments | File lifecycle retention; never public URL |
| Delivery metadata | recipient ref, channel, state | No message body stored beyond template reference |
| Audit fact | actor, capability, version | Ids and states only |

**Lawful basis and consent.** Processing is for the school's educational task; the school is the controller. Consent for optional channels (email/SMS/push) is required where the profile enables them; minors' guardians as applicable under LB-08 (open).

**Retention and deletion.** Attempts, results and lateness facts follow the school's student-record schedule; deletion of a result is not available, only supersession; erasure requests follow the rights process of LB-08.

**Subject access / export.** Learner/guardian access export includes attempts, results and lateness facts with lineage; correction is by new version; erasure/restriction handled through the school as controller.

**Cross-border transfer.** Data stays in the hosting region chosen in LB-28; notification providers (if enabled) receive only the minimum template parameters; cross-border transfer assessed in LB-08/LB-08-SUBPROCESSORS.

**Processors.** Hosting (Vercel, Supabase) and any enabled notification provider are processors; each needs a processor agreement before activation.

**Audit trail.** Atomic audit events listed in Security; retained and searchable by school administrator and operator under policy.

All values that need a legal or policy decision are tracked in owner decision LB-08 (legal matrix) and are not invented here.

---

## Documentation & Support

- Swagger for every new operation with examples of each attempt state and error code.
- Teacher guide: publishing, delivery status, extensions, grading and corrections.
- Learner guide (native): what "submitted", "pending" and "could not confirm" mean; what happens to a file that is scanned.
- Admin guide: lateness review queue and what the system will not do automatically.
- Runbook entries: stuck indeterminate submissions, publication fan-out failure.
- Release notes and `docs/architecture/ROUTE_CLASSIFICATION.md` updates; support route: school administrator first, then platform support with no content access.

---

## Blueprint Reconciliation

BLUEPRINT.md "Assignment Workflow" (lines 6379-6420) describes teacher creation, immutable publication to a server-derived class/course audience, per-recipient in-app delivery records, the student reserve/transfer/confirm submission steps, grading and lateness. Candidates BP-CAND-0653..0656 reconcile it as `ACCEPTED` future specifications. The profile cells `BP_GLOBAL_AC_001..012` of all four rows remain `PENDING`; this feature supplies none of them.

| Requirement | Kind | Candidate(s) | BLUEPRINT.md source | Disposition |
|---|---|---|---|---|
| `BP-BLUEPRINT-0653-001` | atomic requirement | BP-CAND-0653 | L6379 Assignment Workflow | DECISION::BP-BLUEPRINT-0653-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0654-001` | atomic requirement | BP-CAND-0654 | L6389 Assignment Workflow | DECISION::BP-BLUEPRINT-0654-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0655-001` | atomic requirement | BP-CAND-0655 | L6401 Assignment Workflow | DECISION::BP-BLUEPRINT-0655-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0656-001` | control prerequisite | BP-CAND-0656 | L6411 Assignment Workflow | DECISION::BP-BLUEPRINT-0656-001 / APPROVED_REQUIREMENT (future specification) |

**Contradictions and resolutions**

| # | Blueprint statement | Contradicts | Resolution |
|---|---------------------|-------------|------------|
| 1 | Student reserves an authorized attachment and transfers bytes by a one-purpose capability (step 4). | OWNER-FILE-001: no uploads or attachments in release 1; every BP-FILE row disabled. | Resolved by scope: the journey is specified for a later profile; text and link attempts are the release-1-capable subset. File steps are tested with a fake capability until the file lifecycle ships. |
| 2 | Per-recipient in-app delivery records; email/SMS only when the profile enables them. | OWNER-COMMS-001: messaging, announcements, events and push stay disabled in V1; release profile has no learner or guardian actors. | Resolved: the journey is not enabled in `FIRST_SCHOOL_PORTAL_V1`; in-app records are the only default channel. |
| 3 | A penalty is never inferred; it needs an approved effective-dated policy (line 6411). | Code today writes status `late` "so `late_penalty_percent` can actually be applied downstream" (`lms-submit-policy.helper.ts`). | Resolved by this feature: lateness is a fact; `late_penalty_percent` is inert until the policy feature exists. |
| 4 | "Publishes an immutable version to a server-derived audience." | Code today flips `lms_assignments.is_published` (mutable) and the audience is implicit in `class_id`. | Resolved by this feature and Feature 65 (versioned publication + audience snapshot). |
| 5 | Provider acceptance is not evidence the grade was read. | None; matches PRODUCT_SPEC. | Kept; read receipt is its own event. |
| 6 | BLUEPRINT.md says a teacher "optionally attaches resources" with no storage statement. | `assignment_files.file_path` and multipart direct-insert today. | Resolved: attachments use the file lifecycle; the multipart direct path is denied (BP-BLUEPRINT-0399-AC-001). OPEN part: the file lifecycle features and a named scanner policy (OWNER-FILE-001, `D3-FILE-FORMATS`) are not decided. |

---

## Acceptance Criteria (Gherkin)

### US-64.1 — Publish an assignment to a server-derived audience

#### Scenario: Publication is atomic and notification failure never changes it
*Acceptance criteria:* BP-BLUEPRINT-0653-AC-001, BP-BLUEPRINT-0653-FRESH019-AC-001

*   **Given** a teacher with a current staff assignment to class 8B and the publish capability
*   **And** a draft assignment version whose roster of 31 learners is derived by the server
*   **When** the publication transaction is forced to roll back before the durable commit
*   **And** then a publish succeeds and the provider is forced into an outage with a lost response, and the request is retried
*   **Then** after the rollback no audience-visible publication and no dispatchable per-recipient notification record or effect exists
*   **And** after the successful commit the publication is immutable and authoritative
*   **And** delivery stays `PENDING` or `INDETERMINATE` and is shown as such
*   **And** the retry does not republish and creates no duplicate effect for any (recipient, channel)

*Anchor scope:* the D2-D5 anchors prove the server contract (rollback leaves no audience-visible publication or dispatchable record, delivery state `PENDING`/`INDETERMINATE`, replay creates no second effect) at the assignments admin controller and service. The staff dashboard's delivery-state labels are covered by a portal component test named in the Testing Strategy but carry no graph anchor.

---

### US-64.2 — Submit work and see truthful states

#### Scenario: Transfer or quarantine alone never reads as submitted
*Acceptance criteria:* BP-BLUEPRINT-0654-AC-001

*   **Given** an enrolled learner viewing the exact published version and its permitted resources
*   **And** a file reserved and transferred through its one-purpose capability
*   **When** the file is confirmed (quarantined, then `USABLE`) but the learner does not submit
*   **And** the learner then submits an attempt that references only `USABLE` file ids, and the response is lost and retried
*   **Then** UI and backend keep the file states and the submission state distinct and show "not submitted"
*   **And** a transfer response never creates an attempt
*   **And** the retry returns one attempt in an explicit state: committed, rejected, pending, conflicted or indeterminate
*   **And** a file that is not `USABLE` cannot be attached

*Anchor scope:* the anchors prove the backend half (file states and submission state are separate fields, a transfer never creates an attempt, replay returns one attempt in an explicit state). The learner-facing "not submitted" text lives on the native learner surface (the portal has no learner submission screen), whose device test is outside this feature's write paths.

---

### US-64.3 — Review and publish results with minimum disclosure

#### Scenario: Result delivery, learner read and corrections stay separate
*Acceptance criteria:* BP-BLUEPRINT-0655-AC-001

*   **Given** a scoped grader with a current staff assignment and the grade capability
*   **And** a committed attempt and a result under the approved review rule
*   **When** the result is published and the provider then acknowledges delivery
*   **And** the grader later corrects the mark, and a stale or unauthorized actor tries to list or return the same submission
*   **Then** learner projection shows the published result and delivery state updates independently of read state
*   **And** no human read is inferred from the acknowledgement
*   **And** the correction creates a new result version and the earlier version remains as lineage
*   **And** the stale or unauthorized access is denied

---

### US-64.4 — Record lateness as facts, not penalties

#### Scenario: Indeterminate delay routes to review instead of a penalty
*Acceptance criteria:* BP-BLUEPRINT-0656-AC-001

*   **Given** an assignment version with an authorized extension for the learner
*   **And** no approved effective penalty policy, and a network interruption during transfer
*   **When** the work arrives after the original due instant
*   **And** later an approved effective policy exists and an authorized actor records a reasoned override, then a correction is made
*   **Then** the server stores receipt instant, assignment version, extension version and lateness fact
*   **And** a policy-review task is created and no misconduct label or penalty is applied
*   **And** a penalty is possible only with the policy, the authorized actor, accessible notice and appeal
*   **And** the correction retains the original facts and decision

---

---

## Test Coverage Map

This map has 25 rows: each of the 5 PRODUCT_SPEC acceptance-criterion entries (ac_map) appears once per graph task D1..D5, exactly matching `features/anchors/BPB-LMS-ASSIGNMENT-JOURNEY.json`. D1 rows are `SPEC-CASE requirement-trace` (specification task). D2 rows are policy-helper cases, D3 rows are service/domain cases, D4 rows are controller/DTO or surface cases, D5 rows are acceptance cases. "Case status" says whether the named case already exists in the live repository ("existing case") or must be written ("new case, declared file" = added to an already declared spec file; "new case, new file" = the file itself is new and listed under `new_paths`). No test in the live repository was found that fully proves a criterion unless a row says "existing case".

| Scenario | Task | Requirement | AC | Executable anchor | Case status |
|----------|------|-------------|----|-------------------|-------------|
| Publication is atomic and notification failure never changes it | D1 | `BP-BLUEPRINT-0653-001` | `BP-BLUEPRINT-0653-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Publication is atomic and notification failure never changes it | D1 | `BP-BLUEPRINT-0653-001` | `BP-BLUEPRINT-0653-FRESH019-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Transfer or quarantine alone never reads as submitted | D1 | `BP-BLUEPRINT-0654-001` | `BP-BLUEPRINT-0654-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Result delivery, learner read and corrections stay separate | D1 | `BP-BLUEPRINT-0655-001` | `BP-BLUEPRINT-0655-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Indeterminate delay routes to review instead of a penalty | D1 | `BP-BLUEPRINT-0656-001` | `BP-BLUEPRINT-0656-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Publication is atomic and notification failure never changes it | D2 | `BP-BLUEPRINT-0653-001` | `BP-BLUEPRINT-0653-AC-001` | `JEST-CASE backend/src/common/graph-lms-assignment-journey-policy-helper.spec.ts::graph lms-assignment-journey policy BP-BLUEPRINT-0653-AC-001: Publication is atomic and notification failure never changes it` | new case, new file |
| Publication is atomic and notification failure never changes it | D2 | `BP-BLUEPRINT-0653-001` | `BP-BLUEPRINT-0653-FRESH019-AC-001` | `JEST-CASE backend/src/common/graph-lms-assignment-journey-policy-helper.spec.ts::graph lms-assignment-journey policy BP-BLUEPRINT-0653-FRESH019-AC-001: Publication is atomic and notification failure never changes it` | new case, new file |
| Transfer or quarantine alone never reads as submitted | D2 | `BP-BLUEPRINT-0654-001` | `BP-BLUEPRINT-0654-AC-001` | `JEST-CASE backend/src/common/graph-lms-assignment-journey-policy-helper.spec.ts::graph lms-assignment-journey policy BP-BLUEPRINT-0654-AC-001: Transfer or quarantine alone never reads as submitted` | new case, new file |
| Result delivery, learner read and corrections stay separate | D2 | `BP-BLUEPRINT-0655-001` | `BP-BLUEPRINT-0655-AC-001` | `JEST-CASE backend/src/common/graph-lms-assignment-journey-policy-helper.spec.ts::graph lms-assignment-journey policy BP-BLUEPRINT-0655-AC-001: Result delivery, learner read and corrections stay separate` | new case, new file |
| Indeterminate delay routes to review instead of a penalty | D2 | `BP-BLUEPRINT-0656-001` | `BP-BLUEPRINT-0656-AC-001` | `JEST-CASE backend/src/common/graph-lms-assignment-journey-policy-helper.spec.ts::graph lms-assignment-journey policy BP-BLUEPRINT-0656-AC-001: Indeterminate delay routes to review instead of a penalty` | new case, new file |
| Publication is atomic and notification failure never changes it | D3 | `BP-BLUEPRINT-0653-001` | `BP-BLUEPRINT-0653-AC-001` | `JEST-CASE backend/src/assignments/assignments.service.spec.ts::BP-BLUEPRINT-0653-001 BP-BLUEPRINT-0653-AC-001: Publication is atomic and notification failure never changes it` | new case, declared file |
| Publication is atomic and notification failure never changes it | D3 | `BP-BLUEPRINT-0653-001` | `BP-BLUEPRINT-0653-FRESH019-AC-001` | `JEST-CASE backend/src/assignments/assignments.service.spec.ts::BP-BLUEPRINT-0653-001 BP-BLUEPRINT-0653-FRESH019-AC-001: Publication is atomic and notification failure never changes it` | new case, declared file |
| Transfer or quarantine alone never reads as submitted | D3 | `BP-BLUEPRINT-0654-001` | `BP-BLUEPRINT-0654-AC-001` | `JEST-CASE backend/src/assignments/assignment-submit.helper.spec.ts::BP-BLUEPRINT-0654-001 BP-BLUEPRINT-0654-AC-001: Transfer or quarantine alone never reads as submitted` | new case, declared file |
| Result delivery, learner read and corrections stay separate | D3 | `BP-BLUEPRINT-0655-001` | `BP-BLUEPRINT-0655-AC-001` | `JEST-CASE backend/src/assignments/assignment-submissions.service.spec.ts::BP-BLUEPRINT-0655-001 BP-BLUEPRINT-0655-AC-001: Result delivery, learner read and corrections stay separate` | new case, declared file |
| Indeterminate delay routes to review instead of a penalty | D3 | `BP-BLUEPRINT-0656-001` | `BP-BLUEPRINT-0656-AC-001` | `JEST-CASE backend/src/lms/lms-submit-policy.helper.spec.ts::BP-BLUEPRINT-0656-001 BP-BLUEPRINT-0656-AC-001: Indeterminate delay routes to review instead of a penalty` | new case, declared file |
| Publication is atomic and notification failure never changes it | D4 | `BP-BLUEPRINT-0653-001` | `BP-BLUEPRINT-0653-AC-001` | `JEST-CASE backend/src/assignments/assignments-admin.controller.spec.ts::BP-BLUEPRINT-0653-001 BP-BLUEPRINT-0653-AC-001: Publication is atomic and notification failure never changes it` | new case, declared file |
| Publication is atomic and notification failure never changes it | D4 | `BP-BLUEPRINT-0653-001` | `BP-BLUEPRINT-0653-FRESH019-AC-001` | `JEST-CASE backend/src/assignments/assignments-admin.controller.spec.ts::BP-BLUEPRINT-0653-001 BP-BLUEPRINT-0653-FRESH019-AC-001: Publication is atomic and notification failure never changes it` | new case, declared file |
| Transfer or quarantine alone never reads as submitted | D4 | `BP-BLUEPRINT-0654-001` | `BP-BLUEPRINT-0654-AC-001` | `JEST-CASE backend/src/assignments/assignment-submissions.controller.spec.ts::BP-BLUEPRINT-0654-001 BP-BLUEPRINT-0654-AC-001: Transfer or quarantine alone never reads as submitted` | new case, declared file |
| Result delivery, learner read and corrections stay separate | D4 | `BP-BLUEPRINT-0655-001` | `BP-BLUEPRINT-0655-AC-001` | `VITEST-CASE apps/portal/src/pages/lms/AssignmentSubmissions.test.tsx::AssignmentSubmissions BP-BLUEPRINT-0655-AC-001: Result delivery, learner read and corrections stay separate` | new case, new file |
| Indeterminate delay routes to review instead of a penalty | D4 | `BP-BLUEPRINT-0656-001` | `BP-BLUEPRINT-0656-AC-001` | `JEST-CASE backend/src/lms/lms-submissions.controller.spec.ts::BP-BLUEPRINT-0656-001 BP-BLUEPRINT-0656-AC-001: Indeterminate delay routes to review instead of a penalty` | new case, declared file |
| Publication is atomic and notification failure never changes it | D5 | `BP-BLUEPRINT-0653-001` | `BP-BLUEPRINT-0653-AC-001` | `JEST-CASE backend/src/common/graph-lms-assignment-journey-acceptance.spec.ts::graph lms-assignment-journey acceptance BP-BLUEPRINT-0653-AC-001: Publication is atomic and notification failure never changes it` | new case, new file |
| Publication is atomic and notification failure never changes it | D5 | `BP-BLUEPRINT-0653-001` | `BP-BLUEPRINT-0653-FRESH019-AC-001` | `JEST-CASE backend/src/common/graph-lms-assignment-journey-acceptance.spec.ts::graph lms-assignment-journey acceptance BP-BLUEPRINT-0653-FRESH019-AC-001: Publication is atomic and notification failure never changes it` | new case, new file |
| Transfer or quarantine alone never reads as submitted | D5 | `BP-BLUEPRINT-0654-001` | `BP-BLUEPRINT-0654-AC-001` | `JEST-CASE backend/src/common/graph-lms-assignment-journey-acceptance.spec.ts::graph lms-assignment-journey acceptance BP-BLUEPRINT-0654-AC-001: Transfer or quarantine alone never reads as submitted` | new case, new file |
| Result delivery, learner read and corrections stay separate | D5 | `BP-BLUEPRINT-0655-001` | `BP-BLUEPRINT-0655-AC-001` | `JEST-CASE backend/src/common/graph-lms-assignment-journey-acceptance.spec.ts::graph lms-assignment-journey acceptance BP-BLUEPRINT-0655-AC-001: Result delivery, learner read and corrections stay separate` | new case, new file |
| Indeterminate delay routes to review instead of a penalty | D5 | `BP-BLUEPRINT-0656-001` | `BP-BLUEPRINT-0656-AC-001` | `JEST-CASE backend/src/common/graph-lms-assignment-journey-acceptance.spec.ts::graph lms-assignment-journey acceptance BP-BLUEPRINT-0656-AC-001: Indeterminate delay routes to review instead of a penalty` | new case, new file |

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement Feature 64 (BPB-LMS-ASSIGNMENT-JOURNEY) from @features/feature-64-lms-assignment-journey.md on branch `feature/64-lms-assignment-journey`.

Scope: D2 policy helper (publication atomicity rule, attempt state machine, lateness classification), D3 services over assignments and lms modules, D4 controllers/DTOs/portal pages, D5 acceptance. Replace the legacy publish flag flip and the two parallel submit paths with one attempt service. Do not enable any BP-FILE or communications row. Do not apply any penalty.

Map every Gherkin scenario in the Test Coverage Map to its anchor in features/anchors/BPB-LMS-ASSIGNMENT-JOURNEY.json; a case marked "new" is written in the named declared file (or the listed new path) with exactly the anchor case name.
Order: migrations and Prisma schema -> DTOs and policy helpers (D2) -> services (D3) -> controllers, portal and native surfaces (D4) -> acceptance cases (D5).
Run the canonical backend verification (docker info first, then `node scripts/canonical-backend-verification.mjs run` and `check`), regenerate backend/openapi.json plus the TypeScript and Dart projections through the pinned scripts, and update the living reference docs named in this file.
Do not implement behavior that is not in this spec. A disabled row must have no reachable success path in the active release profile.
```

**Reference updates for this feature:** `docs/architecture/ROUTE_CLASSIFICATION.md`, `backend/openapi.json` and both client projections, `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` (trace only), `docs/architecture/RBAC.md` (new capabilities).

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-LMS-ASSIGNMENT-JOURNEY.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPB-LMS-ASSIGNMENT-JOURNEY`: `backend/src/assignments/lms-assignment-journey.controller.ts`, `backend/src/assignments/lms-assignment-journey.helper.ts`, `backend/src/assignments/dto/lms-assignment-journey.dto.ts`

---

## Definition of Done

- [ ] every anchor in the Test Coverage Map implemented and passing in its canonical check (`CANONICAL-SPECIFICATION-V1` for D1, `CANONICAL-BACKEND-V1` or the surface recipe for D2-D5)
- [ ] migrations applied and reversible; Prisma schema, `backend/openapi.json` and generated TypeScript/Dart clients regenerated through the pinned scripts and the whole diff reviewed
- [ ] isolation / authorization negative tests pass (cross-tenant, cross-school, cross-resource, stale-grant, group-root-without-leaf)
- [ ] UX states (loading, empty, error, offline/online-only, denied) and accessibility verified on the surfaces this feature touches; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated and no surface claims a row the active profile has not enabled
- [ ] transaction-level proof that a rollback before commit leaves zero audience-visible publications and zero dispatchable deliveries (mutation proof recorded)
- [ ] direct-call test that the multipart upload route and the `file_urls` path are denied (BP-BLUEPRINT-0399-AC-001)
- [ ] no code path reads `late_penalty_percent` to change a mark

---

## Out of Scope

- Versioned assignment entity, audience and attempt table design details: [Feature 65 — LMS Assignment Model](feature-65-lms-assignment-model.md).
- Participation indicators, engagement cues and badges: [Feature 63 — LMS Analytics and Recognition](feature-63-lms-analytics-recognition.md).
- The private-file lifecycle (reserve, scan, attach, cleanup) and scanner policy: file-lifecycle features and OWNER-FILE-001.
- Email, SMS, WhatsApp and push providers and consent: communications features, OWNER-COMMS-001, OWNER-PROVIDER-001.
- Penalty and late policy engine; guardian notices; plagiarism checks; rubrics; peer review; group assignments.
- Offline drafts and queued attempts on the native app: API-sync feature ([Feature 57](feature-57-api-sync.md)) and native features.

---

## Release Status

| Row | State |
|-----|-------|
| `BP-BLUEPRINT-0653-001`, `0654-001`, `0655-001`, `0656-001` | Not in list A of `FIRST_SCHOOL_PORTAL_V1` (staff-only cohort, no learner access, files and messaging disabled). Disabled in the controlled first-school release; routes absent or denied. |
| Waiting on owner decisions | Learner access and guardian identity (LB-04, LB-08), files (OWNER-FILE-001), communications (OWNER-COMMS-001), review rule and late policy (LB-07-ACADEMIC), scanner policy (`D3-FILE-FORMATS`). |
| Post-launch | Entire journey, starting with text/link attempts and in-app delivery, then files, then provider notifications. |

**Activation blockers from the register (generated).** 4 of the 4 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer for this feature:

**1. Specification integrity** - evidence that this spec is the correct, current, complete-enough expression of the intended outcome, and what would prove it wrong.

- The four PRODUCT_SPEC requirements trace to BLUEPRINT.md "Assignment Workflow" (lines 6379-6411) and are consistent with the Canvas/Blackboard lessons (concepts only): publication as one event, numbered immutable attempts, reserve-transfer-confirm, lateness kept out of the mark.
- Observed code reality was read in the live repo: publish flips `is_published`, two parallel submit paths, `file_urls` JSON, `late_penalty_percent` used downstream, multipart upload - each is called out as a gap with the clause that closes it.
- Owner decisions OWNER-FILE-001 (no files), OWNER-COMMS-001 (no messaging) and the release profile (no learners) show the journey cannot be exercised in the first-school release, so the spec states the truthful release status instead of implying value now.

*Falsifiers (any of these returns the work to the earliest affected phase and repairs the clause before code is made green):*

- A school workflow review shows teachers publish to audiences that are not a class/offering roster (for example mixed ad-hoc groups).
- Counsel or the owner decides learners may not submit via the platform in the first profile.
- The grade-lifecycle rows define result publication differently from the versioned result model here.
- A transfer-only file is found to be countable as a submission under the school's policy.

**2. Implementation conformance** - requirement -> AC -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control:

| Requirement | AC | Decision | Implementation boundary | Independent evidence | Production signal | Recovery control |
|---|---|---|---|---|---|---|
| `BP-BLUEPRINT-0653-001` | `BP-BLUEPRINT-0653-AC-001`, `BP-BLUEPRINT-0653-FRESH019-AC-001` | DECISION::BP-BLUEPRINT-0653-001 | PRODUCT-D2..D5-BPB-LMS-ASSIGNMENT-JOURNEY | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | submission_indeterminate_age, lateness_review_age and result_publication_conflict | Reconcile original submission and receipt evidence, allow authorized extension/correction review and issue a superseding result without discarding prior work. |
| `BP-BLUEPRINT-0654-001` | `BP-BLUEPRINT-0654-AC-001` | DECISION::BP-BLUEPRINT-0654-001 | PRODUCT-D2..D5-BPB-LMS-ASSIGNMENT-JOURNEY | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | submission_indeterminate_age, lateness_review_age and result_publication_conflict | Reconcile original submission and receipt evidence, allow authorized extension/correction review and issue a superseding result without discarding prior work. |
| `BP-BLUEPRINT-0655-001` | `BP-BLUEPRINT-0655-AC-001` | DECISION::BP-BLUEPRINT-0655-001 | PRODUCT-D2..D5-BPB-LMS-ASSIGNMENT-JOURNEY | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | submission_indeterminate_age, lateness_review_age and result_publication_conflict | Reconcile original submission and receipt evidence, allow authorized extension/correction review and issue a superseding result without discarding prior work. |
| `BP-BLUEPRINT-0656-001` | `BP-BLUEPRINT-0656-AC-001` | DECISION::BP-BLUEPRINT-0656-001 | PRODUCT-D2..D5-BPB-LMS-ASSIGNMENT-JOURNEY | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | submission_indeterminate_age, lateness_review_age and result_publication_conflict | Reconcile original submission and receipt evidence, allow authorized extension/correction review and issue a superseding result without discarding prior work. |

*Detect:* Anchors (D2-D5), the transaction rollback assertion, `submission_indeterminate_age`, `lateness_review_age` and `result_publication_conflict` signals, and the semgrep rule against unscoped assignment writes.

*Contain:* Signed profile rows per operation (publications, attempts, extensions, results); the file and communications rows are separate kill switches; no environment bypass.

*Reverse:* Switch reads back to the legacy columns kept in sync until the contract step; published versions and attempts are never deleted; delivery effects are retried or cancelled by key.

**3. Completion path**

| State | What makes it true for this feature |
|---|---|
| IMPLEMENTED | All five D2-D5 anchor sets written and the legacy publish/submit paths replaced by the attempt and publication services. |
| VERIFIED | Anchors pass with recorded mutation proofs (rollback, transfer-only, read-vs-ack, penalty). |
| CODE-CONVERGED | The INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H with the Feature 65 table names reconciled. |
| RELEASE-READY | A later profile enables learner access, files and the chosen channels after the owner decisions listed under Release Status and the independent review. |
| PRODUCTION-COMPLETE | A full term of live assignments with zero duplicate attempts, zero unreconciled indeterminate submissions older than the window, and delivery state matching provider records. |

*Critical journeys and SLO signals:* Critical journeys: publish, submit, grade/return, lateness review; signals `submission_indeterminate_age`, `lateness_review_age`, `result_publication_conflict`; 99.5 percent of submits resolve non-indeterminate within 60 s.

*Observation window:* 28 days from go-live of the profile that first enables this (the OWNER-OPS-001-ONCALL convention: S3 to S3+28 with paper dual-running for FIRST_SCHOOL_PORTAL_V1); extending it to one full school term after the first learner-enabled profile is an OPEN recommendation for that profile's owner, not an approved value.

*Owned follow-ups:* Penalty policy engine, guardian notices, group assignments, rubrics (separate features). Owner: engineering lead; product owner for policy.

*FIXED-NOT-LIVE rule:* nothing in this feature may be reported fixed-but-not-live without a named owner action; the owner actions are: owner decisions on learner access (LB-04/LB-08), files (OWNER-FILE-001), communications (OWNER-COMMS-001) and the review/late policy (LB-07-ACADEMIC).

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

---
