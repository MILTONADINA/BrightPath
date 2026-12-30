# Feature: LMS Quiz Model: anchored quizzes, typed questions, protected keys and server-allocated attempts

**Feature ID:** 71
**BrightPath feature:** BPB-LMS-QUIZ-MODEL
**Branch pattern:** `feature/71-lms-quiz-model`
**Status:** Draft
**Created:** 2026-10-09
**Input:** A quiz is an immutable, versioned assessment definition on one exact delivery anchor with typed questions whose points reconcile exactly, answer keys held in a protected partition, deterministic version-bound order, and attempts allocated once on the server, so that no learner payload leaks a key and no attempt number, order or total can be chosen by a client
**Graph tasks:** PRODUCT-D1-BPB-LMS-QUIZ-MODEL (spec) · PRODUCT-D2..D5-BPB-LMS-QUIZ-MODEL (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): no cross-feature edge; always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): BPA-ACADEMIC-STRUCTURE and BPA-LEARNER-MEMBERSHIP (anchor and audience relationships); BPA-ACADEMIC-PUBLICATION (assessment publication states); BPA-DURABLE-PROCESS (idempotent intents); BPB-LMS-CONTENT (capability separation and protected partitions)
**Related:** PRODUCT_SPEC BP-BLUEPRINT-0642..0649 (each with its -AC-001); BLUEPRINT.md §23 spans BP-SPAN-1100, 1101, 1103..1106, 1108, 1109; ADR-006, ADR-007; LB-07; siblings BPB-LMS-QUIZ-JOURNEY, BPB-LMS-ASSIGNMENT-MODEL, BPB-LMS-OFFLINE-EXPERIENCE

---

## User Stories

### US-71.1: Define a quiz on one anchor with a versioned policy
**As a** teacher or lecturer with a current staff assignment  
**I want to** create a quiz on exactly one scoped delivery anchor with a versioned assessment category and score, publication, timing, attempt, integrity and availability policy  
**So that** no quiz exists without an audience anchor and no nullable duration, Boolean or example threshold silently supplies assessment authority

**Priority:** P1  
**Independent test:** Create quizzes with no anchor and with a cross-school class and subject (both refused with no attempts allocated); omit scoring, publication, timing and attempt rules (publication refused)  
**Acceptance scenarios:** see ### US-71.1 under Acceptance Criteria

### US-71.2: Author typed questions with exact points
**As a** teacher authoring questions  
**I want to** each question type to accept exactly its own payload shape with positive points that reconcile exactly to the quiz maximum without floating-point arithmetic  
**So that** type confusion, missing or conflicting options and arithmetic drift can never be published

**Priority:** P1  
**Independent test:** Create a matching question carrying multiple-choice options and fractional points that exceed the maximum; both type confusion and arithmetic mismatch are rejected  
**Acceptance scenarios:** see ### US-71.2 under Acceptance Criteria

### US-71.3: Keep keys, rubrics and explanations out of learner reach
**As a** examiner and learner  
**I want to** answer keys and rubrics to live in a protected audited partition and explanations to be disclosed only by the exact published policy  
**So that** no learner API, source map, cache or offline package ever carries a key and submitting a quiz never reveals answers by itself

**Priority:** P1  
**Independent test:** Scan every learner API response and package with answer-key canaries (zero hits); submit a quiz with explanations unpublished and see neither keys, explanation nor result  
**Acceptance scenarios:** see ### US-71.3 under Acceptance Criteria

### US-71.4: Fix order to the published version
**As a** teacher and learner  
**I want to** question order to be deterministic and bound to the exact published quiz version  
**So that** reordering after publication creates a new version and existing attempts keep the exact assessment they started

**Priority:** P1  
**Independent test:** Reorder questions after publishing; an in-progress attempt still shows its original version and order  
**Acceptance scenarios:** see ### US-71.4 under Acceptance Criteria

### US-71.5: Record versioned attempts and allocate them atomically
**As a** learner and platform  
**I want to** attempts to be allocated by the server once per exact learner and version identity and answer saves to be versioned entries with an explicit attempt lifecycle  
**So that** a caller-selected attempt number, a reordered save or a killed app can never create an extra attempt or lose an answer, and grading cannot overwrite attempt state

**Priority:** P1  
**Independent test:** Race two attempt creations with a caller-chosen number; exactly one server-allocated identity exists within the allowance; reorder saves and reconnect at the deadline; entries and final status are preserved  
**Acceptance scenarios:** see ### US-71.5 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-BLUEPRINT-0642-001; control prerequisite; BP-BLUEPRINT-0642-AC-001): A quiz MUST carry exactly one scoped delivery anchor (a tertiary offering, or a K-12 class-plus-subject composite whose members share tenant and leaf-school scope) and a versioned assessment category. A quiz with no audience anchor or with a cross-school class and subject MUST be rejected without allocating any learner attempt.
- **FR-002** (BP-BLUEPRINT-0643-001; control prerequisite; BP-BLUEPRINT-0643-AC-001): A quiz MUST bind versioned score, publication, timing and accommodation, attempt, delivery and integrity policies and an authoritative school-local availability interval. Publication MUST require an exact score and unit with a reconciled component total; approved timing and accommodation, feedback and answer disclosure, attempts and delivery/integrity rules; current creator authority; and unambiguous inclusive/exclusive local boundaries. A nullable duration, Boolean or example threshold MUST NOT supply assessment authority, and missing proctoring review MUST NOT be supplied by a Boolean or a provider SDK.
- **FR-003** (BP-BLUEPRINT-0644-001; control prerequisite; BP-BLUEPRINT-0644-AC-001): Each enabled question type (multiple choice, true/false, short answer, essay, matching, fill-in-the-blank) MUST accept exactly the payload its versioned schema permits, with localized and accessibility variants retaining the same semantics. Missing or conflicting prompts, options, pairs, blanks or key references MUST be refused at publication, and points MUST be exact decimals that reconcile to the quiz maximum without floating-point arithmetic; zero points are allowed only where the rubric permits.
- **FR-004** (BP-BLUEPRINT-0645-001; control prerequisite; BP-BLUEPRINT-0645-AC-001): Answer keys and rubrics MUST live in a protected, independently authorized and audited partition and MUST NOT be serialized into any learner question payload, cache, source map or offline package. A currently authorized examiner may read the exact protected key or rubric for a minimum audited purpose; a learner, stale examiner or wrong-purpose actor MUST NOT, and an examiner read MUST NOT make that content serializable into learner or offline packages.
- **FR-005** (BP-BLUEPRINT-0646-001; control prerequisite; BP-BLUEPRINT-0646-AC-001): Explanations MUST be disclosed only when the exact published policy authorizes explanation access; submission alone MUST grant no answer-key, explanation or result access.
- **FR-006** (BP-BLUEPRINT-0647-001; control prerequisite; BP-BLUEPRINT-0647-AC-001): Question order MUST be deterministic and bound to the exact quiz version. Reordering after publication MUST NOT change what an existing attempt sees; existing attempts retain their exact version and order.
- **FR-007** (BP-BLUEPRINT-0648-001; atomic requirement; BP-BLUEPRINT-0648-AC-001): A server-authorized, timed attempt MUST record learner relationship version, quiz version, attempt id and idempotency key, server-authorized start and deadline, monotonic timing evidence and authoritative submission receipt. Its lifecycle (authorized, in-progress, submitted, auto-submitted, expired, abandoned, conflicted, invalidated) MUST be versioned and independent of grading and result publication; answers MUST be versioned entries bound to question version, response type, sequence and save/submit state so one mutable JSON document cannot hide partial or concurrent loss.
- **FR-008** (BP-BLUEPRINT-0649-001; atomic requirement; BP-BLUEPRINT-0649-AC-001): Attempt allocation MUST be atomic under tenant, school, quiz-version, learner and attempt identity with idempotency; a caller-chosen attempt number MUST NOT be authority. The server allocates one current scoped identity and cannot exceed the approved allowance.
- **FR-009** (OWNER-GRANT-001, provisional 2026-12-29; CLAUDE.md rule 8): A refusal of `lms.quiz.author` on an existing-quiz authoring route MUST log the denial signal `quiz_authority_denied` with the capability id only. An absent quiz and a quiz of a school the caller cannot author MUST log the same line and answer the same refusal; the line MUST NOT carry a quiz, person, school or tenant identifier.
- **FR-010** (OWNER-GRANT-001, provisional 2026-12-29; feature 30 FR-072): The capability `lms.quiz.author` MUST be held only through the one reader of a school capability: a named grant of that capability at the school of the quiz anchor to a staff member of that school. The teaching assignment check stays beside it. No role, administrator status or claim confers it. An impersonated request, another tenant, a sibling school, an ended, revoked or absent grant MUST be refused with no effect. PROVISIONAL defaults: the creator assignment version is a provenance stamp that no decision reads; the read count of a refusal MAY differ between causes while its answer and denial line do not. PROVISIONAL: a create on an existing anchor by a caller who holds the capability only at another school MUST be refused `QUIZ_AUTHORITY_DENIED` before any row.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0642-001`, `BP-BLUEPRINT-0643-001`, `BP-BLUEPRINT-0644-001`, `BP-BLUEPRINT-0645-001`, `BP-BLUEPRINT-0646-001`, `BP-BLUEPRINT-0647-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-BLUEPRINT-0648-001`, `BP-BLUEPRINT-0649-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- Existing schema and code: `schema.prisma` has no quiz, question or attempt model and no backend module uses one, but the baseline migration (`supabase/migrations/20260117000000_baseline.sql`) created `online_quizzes` (with `organization_id`, nullable `course_offering_id`/`class_id`/`subject_id`, `is_published` Boolean, `time_limit_minutes`, `attempts_allowed`, `show_correct_answers`, `randomize_questions`), `quiz_questions` (with `correct_answer JSONB NOT NULL` and `explanation` in the ordinary row, no `organization_id`) and `quiz_attempts` (caller-set `attempt_number`, one mutable `answers JSONB`, `score`, `graded_by`, `time_spent_seconds`, no `organization_id`); a later migration added only a nullable `tenant_id` to the last two. These tables are unmodelled and no backend module serves or writes quizzes (only the academic delete-guard and cascade helpers, for example `subject-delete-guard.helper.ts` and `live-cascade-children.helper.ts`, name them); they are the legacy shape the Blueprint replaces; the new model supersedes them and none of their columns is read on an enabled path. `backend/src/assessments/` is the grade-assessment module (marks-based assessments with create/edit CAS, idempotency, release races and ownership specs); the portal page `apps/portal/src/pages/assessments/AssessmentsManagement.tsx` manages those assessments. The quiz model is therefore greenfield and extends, not replaces, the assessments publication and compare-and-set patterns.
- Quizzes are one delivery of the wider assessment-plan model: a quiz may be a component of an assessment plan; its score/weight binding comes from the approved assessment-plan version (LB-07), never from a quiz-local percentage.
- Answer keys, rubrics and explanations are stored in protected partitions with distinct capabilities; research data and accommodations are separate partitions again (BP-BLUEPRINT-0628).
- Exact arithmetic: points are exact decimals serialized as strings; no floating-point comparison anywhere in validation.
- Times are school-local with timezone/calendar version plus canonical instants; client clocks are display-only.
- Proctoring or integrity tooling is not part of release 1; a provider SDK is never a substitute for the reviewed policy.
- Backend queries bypass RLS: every query carries tenant, leaf-school, quiz-version and learner predicates.
- Anchor test names that do not exist yet are contract names defined by the Test Coverage Map.

## Edge Cases

- Fractional points (for example 0.5 + 0.25 + 0.25) that sum exactly to the maximum are accepted; a sum off by 0.01 is refused.
- Zero-point question in a graded quiz: refused unless the rubric version permits it.
- Quiz published to a cohort that later loses a member: the member's new access is denied; their prior attempt records stay.
- Duplicate option text or empty option in multiple choice: refused with the index named.
- Matching with unequal sides or duplicated pair ids: refused.
- A true/false question carrying more than two options: refused as type confusion.
- Essay with an auto-grade key: refused (essays have a rubric, not an auto key).
- Question text containing script markup: stored as inert text; rendered safely.
- Attempt requested after the availability end boundary: refused; at exactly the boundary the inclusive/exclusive rule decides.
- Reordering requested while an attempt is mid-save: a new version is created; the attempt is untouched.
- Two examiners reading the same key concurrently: both audited; neither makes the key serializable to a learner path.
- Disabled operation (profile lists none of these rows): the single registered disabled-operation response (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4) before any domain read; no side effect and no existence leak.

## Success Criteria

- **SC-001**: Every Gherkin scenario has at least one automated test at the anchor named in the Test Coverage Map before merge.
- **SC-002**: Zero quizzes exist with zero or multiple anchors or cross-school members (CHECK constraints plus service negative tests).
- **SC-003**: A canary scan over all learner-reachable surfaces (APIs, source maps, caches, offline packages) finds zero key, rubric or explanation content.
- **SC-004**: A fuzz run of at least 10,000 generated question payloads yields only schema-valid publishable questions; every invalid shape is rejected with a typed error and no exception.
- **SC-005**: Under at least 1,000 concurrent allocation attempts per learner/version, the number of attempts never exceeds the allowance and attempt numbers are gap-free and unique.
- **SC-006**: Signals `question_schema_invalid`, `answer_key_access_denied` and `attempt_allocation_conflict` carry opaque identifiers only.

---

## Data Ownership & Isolation

| Rule | Requirement |
|------|-------------|
| **Anchor scope** | One offering or class-plus-subject in the caller's tenant and leaf school (ADR-006); school re-derived from the anchor. |
| **Creator authority** | Current staff assignment plus the exact quiz-authoring capability; their versions are stored on the quiz. |
| **Learner attempt** | Tenant, school, quiz-version, learner and relationship version; one learner never reads another's attempt or answers. |
| **Answer keys and rubrics** | Protected partition with its own RLS and an examiner capability that requires a stated, audited purpose; never joined into learner queries. |
| **Accommodations** | Separate partition; the attempt references the approved accommodation version by opaque id. |
| **Research data** | Separate partition under LB-08; never read by quiz paths. |
| **Cross-scope** | A foreign tenant/school/quiz answers 404, not 403. |
| **Delegation** | A head of department or moderator sees only quizzes in assigned departments; no blanket role authority. |

---

## Key Entities

- **Quiz**: anchored assessment definition; versioned category; draft/published lifecycle as transitions.
- **Quiz policy versions**: scoring/publication, timing/accommodation, attempt, delivery/integrity, availability.
- **Question version**: typed, versioned payload with exact points, position and accessibility variants.
- **Protected key/rubric record**: answer-key and rubric partition entry; examiner-only.
- **Explanation**: optional text disclosed by policy.
- **Quiz version**: immutable published snapshot with deterministic question order.
- **Attempt**: server-allocated identity per learner and quiz version, with lifecycle states.
- **Answer entry**: versioned response bound to question version, sequence and save/submit state.
- **Submission receipt**: authoritative instant, local value, timezone/calendar version and source.
- **Result reference**: pointer to the separate immutable result/publication aggregate (grading is out of the attempt).

---

## API Requirements

NestJS, capability-guarded, class-validator DTOs, Swagger decorators, lists capped at 100, `Idempotency-Key` on mutations, disabled operations deny at the server.

| Method | Path | Purpose | Notes |
|--------|------|---------|-------|
| `POST` | `/lms/quizzes` | Create a draft quiz | 400 `QUIZ_ANCHOR_INVALID` for none/both/cross-school; no attempt allocation. |
| `PATCH` | `/lms/quizzes/:id` | Edit a draft | Published versions immutable; reorder after publish yields a new version. |
| `PUT` | `/lms/quizzes/:id/policies` | Bind policy versions | Exact decimals as strings; unit and precision required. |
| `POST` | `/lms/quizzes/:id/questions` | Add a typed question | Discriminated DTO by `question_type`; 422 `QUESTION_SCHEMA_INVALID` with the failing path. |
| `PUT` | `/lms/quizzes/:id/questions/order` | Reorder | Creates a new draft version. |
| `PUT` | `/lms/quizzes/:id/keys/:questionId` | Write protected key/rubric | Examiner capability; audited; response never echoes the key. |
| `GET` | `/lms/quizzes/:id/keys/:questionId` | Read protected key/rubric | Examiner capability plus `purpose`; audited. |
| `POST` | `/lms/quizzes/:id/attempts` | Allocate an attempt | Idempotent; server picks the number; 409 when the allowance is exhausted. |
| `PUT` | `/lms/attempts/:id/answers/:questionId` | Save a versioned answer | Sequence-checked; idempotent; bounded size. |
| `GET` | `/lms/attempts/:id` | Attempt state | Learner payload omits keys and (until policy opens) explanations and results. |

Publication and submission belong to BPB-LMS-QUIZ-JOURNEY. Error codes: `QUIZ_ANCHOR_INVALID`, `QUESTION_SCHEMA_INVALID`, `ATTEMPT_ALLOWANCE_EXHAUSTED`, `KEY_ACCESS_DENIED`. Rate limits (provisional defaults, versioned profile values recalibrated by LB-34 before any profile lists these rows; `429` with `Retry-After`, never counted as an attempt or a lost save because retries reuse the idempotency key): attempt allocation 10/min per learner principal; answer saves 120/min per attempt; protected key reads 30/hour per examiner; authoring writes 60/min per principal. Body bounds (provisional, OPEN O-71-1): one question payload at most 32 KB, one answer entry at most 64 KB of text (essay) and 4 KB for other types, at most 200 questions per quiz version; an oversized body is refused with `413`/`QUESTION_SCHEMA_INVALID` before any write.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI v7): the declared surface path is the assessments management page (`AssessmentsManagement`) plus the LMS pages; no native screen is declared.

- **Quiz authoring:** anchor chooser limited to the caller's school; policy panel with required fields flagged; typed question editors that show only the fields their type needs; a points reconciliation bar showing exact total against the maximum; the Publish button is disabled with the failing reasons listed.
- **Examiner key view:** separate page requiring a purpose; clearly marked confidential; never printed or cached.
- **States:** loading skeleton; empty "No quizzes yet."; error alerts with the failing path; denied state without existence leak.
- **Offline:** online-only in release 1; authoring state is in memory only and the UI says unsaved edits are lost.
- **Accessibility:** WCAG 2.2 AA; every question requires an accessible text alternative before publish; editors keyboard operable; errors announced and focused; no color-only status.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Migrations in `supabase/migrations/`, reversible, RLS enabled, `tenant_id` and `organization_id` on every table.

| Table | Key columns and rules |
|-------|----------------------|
| `online_quizzes`, `quiz_questions`, `quiz_attempts` (legacy baseline) | superseded by the tables below; no enabled path reads their Booleans, `correct_answer`, `explanation`, `answers JSONB`, `attempt_number`, `score` or `time_spent_seconds`; they are retained read-only (never dropped on rollback) until a recorded zero-read period, and `quiz_questions.correct_answer` is purged from the ordinary row as part of the key migration. |
| `lms_quizzes` | CHECK exactly one anchor; composite FK school equality; `assessment_category_version`; creator principal and assignment version; lifecycle by transitions. |
| `lms_quiz_policy_versions` | immutable; max score numeric, unit, precision, scoring/publication policy ref, timing/accommodation ref, attempts allowed and attempt-policy ref, delivery/integrity ref, availability (local interval, tz/calendar version, instants, inclusive/exclusive). |
| `lms_quiz_versions` | immutable published snapshots; deterministic order array bound to the version. |
| `lms_questions` | `question_type` enum, version, prompt, points numeric(unit, precision), payload jsonb with per-type schema CHECK, accessibility variants. |
| `lms_question_keys` | protected partition: answer key and rubric reference; own RLS; examiner-only; no FK from learner tables. |
| `lms_question_explanations` | explanation text gated by policy. |
| `lms_quiz_attempts` (named apart from feature 65's `lms_assignment_attempts`) | unique (`tenant_id`,`organization_id`,`quiz_version_id`,`student_id`,`attempt_no`); server-allocated; idempotency key; start/deadline instants and monotonic evidence; lifecycle by transitions. |
| `lms_answer_entries` | versioned entries (question version, response type, sequence, state); append-only. |
| `lms_attempt_receipts` | authoritative instant, local value, tz/calendar version, source; immutable. |

Result/publication data stays in the separate result aggregate. Generic timestamps are server instants and never authority for availability or receipt.

---

## Security, Privacy & Offline

- **Threats:** answer-key leak through any learner surface; type-confused or arithmetic-drifting questions; caller-chosen attempt numbers; attempt over-allocation by races; reorder-after-publish changing an assessment under learners; explanation or result disclosure on submit; cross-learner attempt access; stale examiner access; hostile markup in prompts.
- **PII classes:** learner answers and timing (education records), accommodation references, results; keys and rubrics are confidential assessment IP.
- **Audit events:** quiz created/published/versioned; key and rubric reads and writes (with purpose); attempt allocated/transitioned; answer saves counted; denials without payloads.
- **Signals and recovery:** `question_schema_invalid`, `answer_key_access_denied`, `attempt_allocation_conflict`; recovery: withdraw malformed unpublished questions, revoke affected attempt packages and correct through versioned publication with retained learner work where lawful.
- **Offline:** online-only in release 1. Offline quizzes require the separate proof in BPB-LMS-OFFLINE-EXPERIENCE (bounded package, anti-replay, no keys, crash and clock-tamper cases); until then no quiz content is cached.
- **Idempotency:** allocation and saves carry idempotency keys; replays return the existing identity or entry.

---

## Non-Functional Requirements

- **Performance:** no numeric latency, bundle, memory or battery budget is approved yet (OWNER-UX-001 question 1: thresholds are frozen from measurement, not set in advance). This feature supplies the measurement cases and records the numbers it obtains on the named low-end Android phone (new, at most 3 GB RAM, current Chrome) and on a constrained mobile profile no better than Lighthouse "Slow 4G" (about 1.6 Mbps, 150 ms round trip); any threshold it proposes is a versioned profile value, not a constant in code.
- **Scale and bounds:** every list endpoint paginates with a hard maximum of 100 per page; no unbounded result set; page tokens are opaque and tenant-scoped. Per-school record volumes are measured in the first school, not assumed here.
- **Availability and RPO/RTO:** no new availability promise. Effectful mutations use durable idempotent intents so a retry after a lost response reconciles to the original outcome; the recovery point for committed records follows the platform backup contract and states no tighter figure than the platform evidences. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent.
- **Localisation:** English only in release 1 (OWNER-UX-001); text is externalised so later locales need no code change; dates are school-local with the stored timezone/calendar version; no currency is involved.
- **Accessibility:** WCAG 2.2 AA on every enabled screen; keyboard and screen-reader operable; touch targets at least 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception); text alternatives and captions where media exist.
- **Data retention:** no retention period is invented here. Retention, legal hold and deletion plans come from the counsel-approved matrix (LB-08); this feature only requires that purge executes an approved plan, honors holds and reports completed and excepted copy outcomes.
- **Feature-specific:** answer saves must complete within a single request on the constrained profile and tolerate loss of response (idempotent); a quiz of the maximum approved size must load on the named low-end phone within a threshold frozen from measurement; payload size and question counts are bounded by profile values; exact decimal math has no performance carve-out.

---

## Observability & Operations

- **Logging:** structured, redacted logs; identifiers are opaque UUIDs; no learner content, answers, names, tokens, capability URLs or provider secrets are logged. Authorization denials are logged without protected identifiers or payloads (CLAUDE.md rule 8).
- **Audit:** every protected mutation writes its audit fact in the same transaction (`BP-AUDIT-ATOMICITY-001`); audit rows are append-only with UPDATE/DELETE revoked.
- **Signals:** the production signals named below are emitted by the server with tenant-safe, low-cardinality dimensions only; each has a named owner and threshold in the runbook before activation (thresholds are profile values, not invented here).
- **Runbook entries:** one entry per signal giving detection, containment, the authorized correction path and the user-visible state; support staff read opaque ids and states only and never see protected evidence without the separate capability.
- **Kill switch:** release admission (ADR-007) disables the operation at the server; the runbook states how to restrict the tenant without deleting records.
- **Metrics:** `question_schema_invalid` (by type and path code), `answer_key_access_denied` (by reason), `attempt_allocation_conflict`, key-read counts per examiner, allocation retries.
- **Alerts:** any non-zero canary hit in CI blocks release; 5 or more `answer_key_access_denied` events for one learner principal within one hour, or any denial carrying a learner-route origin, raises a security ticket (provisional threshold, confirmed with OWNER-OPS-001 before activation); `attempt_allocation_conflict` above 1 percent of allocations over 15 minutes pages the on-call role (a race or retry storm).
- **Privacy of signals:** no question text, answers or keys in any signal.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behavior | Reconciliation and recovery |
|---|---|---|---|
| Lost response on attempt allocation | idempotency key | the same attempt is returned on retry | no duplicate; allowance respected |
| Concurrent allocation | unique key plus transaction | one wins; the loser gets the existing outcome | `attempt_allocation_conflict` incremented |
| Out-of-order or concurrent answer saves | sequence check | saves ordered by sequence; gaps flagged | versioned entries preserve every save; conflicted attempts stay recoverable |
| App killed mid-quiz | server attempt state | learner resumes with saved answers | last durable entries restored; deadline unchanged |
| Malformed question discovered after publish | signal and review | affected package withdrawn | new version published; learner work retained where lawful |
| Examiner authority revoked | authority version check | key read denied | another examiner; history retained |
| Key accidentally serialized | canary test or signal | none to learners if caught in CI | contain the package, revoke affected attempt packages, publish a corrected version |
| Reorder during attempts | version binding | attempt unchanged | new version for new attempts |
| Partial write | transaction rollback | no half-created quiz or attempt | audit in the same transaction |

---

## Rollout, Migration & Feature Flags

- **Release-profile gating:** nothing here is reachable until an approved release profile lists the operation and the ADR-007 catalogue assigns its `catalogue_operation_id` (none exists today). In `FIRST_SCHOOL_PORTAL_V1` the rows are not listed, so the routes are absent or deny at the server and the portal shows no navigation to them.
- **Migrations:** expand/contract only. Step 1 adds new tables and nullable columns (expand); step 2 dual-reads old and new on a non-enabled path; step 3 backfills with a resumable, idempotent job that reports counts; step 4 switches the enabled path; step 5 drops legacy columns in a later release after a recorded zero-read period (contract). Every migration has a tested down-path or a documented forward-only reason, and RLS is enabled on every new table.
- **Data import:** no import from an external LMS is in scope; the first school's existing records enter by the typed/pasted route the owner chose (OWNER-FILE-001), not by file upload.
- **Rollback:** removing the operation from the release profile restores the previous behavior; data written under the new tables is retained (never dropped on rollback); mixed-version rollout is proved in the D5 acceptance (old and new readers over the same rows).
- **Feature-specific order:** (1) add tables and validators behind the profile guard (no data exists, so no backfill); (2) ship the canary and fuzz suites in CI before any endpoint is reachable; (3) enable authoring for a test profile; (4) enable attempts only after QUIZ-JOURNEY acceptance; (5) never enable offline delivery from this feature. Rollback: remove the operation from the profile; written rows remain.

---

## Dependencies, Risks & Open Questions

- **Upstream:** BPA-ACADEMIC-STRUCTURE, BPA-LEARNER-MEMBERSHIP, BPA-ACADEMIC-PUBLICATION, BPA-DURABLE-PROCESS, BPB-LMS-CONTENT (partitions and capability profile).
- **Downstream:** BPB-LMS-QUIZ-JOURNEY, BPB-LMS-OFFLINE-EXPERIENCE, BPB-LMS-ANALYTICS-RECOGNITION, grade-publication features.
- **Owner decisions:** LB-07 (assessment policy values and categories), LB-08 (research data and retention), OWNER-UX-001 (accessibility and device).
- **Risks:** (1) key leakage through a convenience serializer; mitigated by the canary test and DTO allowlists. (2) Greenfield schema drifting from assessments patterns; mitigated by reuse of CAS helpers. (3) Exact decimal handling across TypeScript and Dart; mitigated by string serialization and shared fixtures.
- **Open questions:** (OPEN, decision ids `LB-07` and `DECISION::BP-BLUEPRINT-0642-001`) which quiz categories the first profile approves; (OPEN, engineering ADR attached to decision id `DECISION::BP-BLUEPRINT-0643-001`) how a quiz component binds to an assessment-plan component version; (OPEN, decision id `DECISION::BP-BLUEPRINT-0636-001`, shared with feature 65) the quiz-reference submission payload mapping; (OPEN O-71-1, owner: LB-07 assessment policy with the engineering lead, before any profile lists these rows) the maximum question count, question payload size and answer size per type. Recommended default: the provisional bounds under API Requirements, frozen from the first measured quiz on the named low-end phone.

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **DC-1** (DECIDED). Consistency-pass change 1: lms_attempts split into lms_assignment_attempts (feature 65) and lms_quiz_attempts (feature 71). **Decided value:** Confirmed. Two tables with separate lifecycles: assignment attempts (submission versions, lateness fact, review/return) and quiz attempts (server-timed window, answer saves, protected answer keys). Each carries tenant_id and organization_id, intent_id with unique(tenant_id, intent_id), and unique (item, learner, attempt_no). Feature 65's online_quiz format references a quiz attempt by id and version (see O-65-3).
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-07-VALUES** (DECIDED-PENDING-EVIDENCE). School policy values needed by many specs (README: LB-07 in 8 specs; plus every spec item owned by 'school via LB-07'): assessment moderation/appeal (01), eligibility/recognition (03), admission policy and states (04), safeguarding/placement/handover and clinical protocols (06, 07), emergency authority (09), fee schedule, cash custody, allocation, discounts, due policy (18, 19), promotion/repeat/graduation (22), curriculum, calendar and levels (24), library fines (23), attendance registers/statuses/correction window (31), vehicle safety evidence (38), event holds/waitlists (46), quiet hours (47), alumni fund catalogue (48), asset approval thresholds and accounting fields (58, 59), independent safety reviewer (60), cue reviewer and window (63), review rules (64), late/missing work and text ceiling (65), content categories (66), topic publishers and appeal windows (67, 68), quiz policy and categories (70, 71), timetable values (89). **Decided value:** LB-07 Option A governs: the school's own written policies are encoded as versioned configuration the school signs off; BrightPath invents no policy value. Product-safety defaults that bind until a signed version exists: every dependent operation is disabled (absent); no default-present attendance, no mark-all; no self-approval of grades, no preparer-approver overlap in finance; corrections append with a reason; allocation is an explicit preparer act; no fine, penalty, waitlist, hold, appeal window or category exists until the school supplies it (create is refused, not defaulted); quiz post-deadline saves are not authorised; late/missing treatment is the explicit value 'none'. Dates: assessment policy 2026-11-06 (else the eight grade rows leave the profile), attendance and finance 2026-11-13. Evidence that changes it: the school's signed policy version for that domain.
- **OWNER-UX-001-BUDGETS** (DECIDED-PENDING-EVIDENCE). Numeric UX budgets: offline storage/queue/purge budgets (27), native retry/queue/age thresholds (25), native offline envelope values (39), TVET offline bounds (92 Q4), quiz size bounds (O-71-1), numeric performance budgets (40). **Decided value:** No numeric budget is approved now. Provisional targets to measure against: release 1 retains nothing offline, so no storage budget is needed (27); native, when a profile is drafted, at most 500 queued intents per principal per device with the 501st refused visibly, at most 8 automatic attempts with exponential backoff from 5 s capped at 15 min plus full jitter, 72 h to attention, 30 min indeterminate-provider alert (25); TVET at most one plan period of unsynced entries with a hard truthful refusal (92); quiz bounds as stated in feature 71 API Requirements (O-71-1). Values are frozen only from measurement on the named low-end Android phone over the constrained profile (no better than Slow 4G). Evidence that changes it: LB-24 measurements on the purchased device.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-65-3** (DECIDED). Mapping of the online_quiz assignment format to a quiz attempt reference (65, 71 BP-0636). **Decided value:** The assignment stores a reference to the quiz by quiz id and published quiz version; the submission references one lms_quiz_attempts row (id plus version); no quiz answers are copied into the assignment record. Recorded in a short engineering ADR when feature 71 is accepted.
- **O-71-2** (DECIDED). How does a quiz component bind to an assessment-plan component version? **Decided value:** By the exact immutable assessment-plan component version id at quiz publication; a later plan version does not rebind a published quiz.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

- **Test pyramid.** Unit (Jest) at the D2 policy-input boundary (`backend/src/common/graph-lms-quiz-model-policy-helper.spec.ts`) and the D3 server primitives (the existing LMS/domain specs named in the Test Coverage Map); integration against real PostgreSQL through the canonical backend runner (RLS, CHECK constraints, unique keys, append-only revokes are proved at SQL level, not mocked); contract tests for the OpenAPI document and the generated TypeScript and Dart projections; portal component tests (Vitest) for the named pages where the journey has a screen; end-to-end (Playwright) only for enabled journeys, so release 1 has a disabled-state check, not a journey; device (Flutter integration) is not declared by this feature's tasks; load/performance cases are measurement cases on the named low-end phone and constrained profile (thresholds frozen from measurement); security cases cover IDOR, cross-tenant and cross-school access, capability-denied, replay and stale-version.
- **Anchor discipline.** D1 is `SPEC-CASE requirement-trace`; D2 anchors live in the policy-helper spec; D3 anchors extend existing specs under a top-level `BPB-LMS-QUIZ-MODEL D3 server primitives` describe; D4 anchors prove the joined journey; D5 anchors live in `backend/src/common/graph-lms-quiz-model-acceptance.spec.ts` and cover adverse cases, mutation and mixed-version recovery. A case is never skipped, todo, duplicated or substituted.
- **Mutation proof.** For each clause, revert the guarded behavior, watch the named anchor fail, restore, watch it pass (INV-VERIFY); record the proof in the round entry.
- **Coverage and static gates.** Backend coverage gate 99/99/99/81 (lines/statements/functions/branches); `tsc` build gate (ts-jest is transpile-only, so type errors are caught only by the gate); lint zero; god-file caps (services 200, controllers 150, portal 300, specs exempt); semgrep invariants ratchet (`.semgrep-baseline` may not grow); `openapi-freshness` (regenerate `backend/openapi.json` with `npm run swagger:export`).
- **Canonical battery.** `docker info` first (a dead daemon gives a false green), then `node scripts/canonical-backend-verification.mjs run`, then `check` immediately before reporting; `bash scripts/ci-local-gates.sh` for the fast mirror; portal `pnpm --filter @brightpath/portal test`.
- **Feature-specific cases.** A schema fuzzer over question types (type confusion, missing and conflicting options/pairs/blanks, oversized payloads); exact-decimal point-total tests including fractional components; an answer-key canary scan over learner APIs, source maps, caches and offline packages; a race test for attempt allocation with caller-chosen numbers; a version-binding test for question reorder after publication.

---

## DevSecOps & Supply Chain

- **STRIDE per operation.**

| Threat | Operation | Mitigation |
|---|---|---|
| Spoofing | authorize attempt | learner relationship and published version checked server-side |
| Tampering | questions, order, points | immutable published versions; exact decimal; reorder creates a new version |
| Repudiation | publish, access key | publication transition and audited protected-key reads with purpose |
| Information disclosure | questions, keys, explanations | keys and rubrics in a protected partition; explanations gated; canary tests |
| Denial of service | allocate, save | atomic allocation within the allowance; bounded payloads; throttles |
| Elevation of privilege | examiner read, publish | exact examiner capability with minimum audited purpose; creator authority checked at publication |

- **OWASP API Top 10 (2023) mapping.** API1 object-level authorization: explicit tenant, school and resource predicates plus 404-not-403; API2 broken authentication: ADR-005 BFF session, no browser provider token; API3 object property level: DTO allowlists and response projections that omit protected partitions; API4 resource consumption: pagination at most 100, body-size bounds, rate limits per principal; API5 function-level authorization: one catalogue operation per effect (ADR-007); API6 sensitive business flows: idempotent intents and race tests; API7 SSRF: no server-side fetch of user-supplied URLs; API8 misconfiguration: Helmet headers, no wildcard CORS; API9 inventory: OpenAPI regenerated and diffed; API10 unsafe consumption: provider callbacks authenticated and reconciled.
- **Feature-specific.** API3: learner DTOs are allowlisted projections that omit key and rubric references entirely; API1: attempts are scoped by tenant, school, quiz version and learner.
- **SAST/DAST.** Add the feature's invariants to `.claude/semgrep/brightpath-invariants.yml` (not to one-off scripts) and keep the ratchet non-increasing; the authenticated DAST profile covers the enabled routes only, and disabled routes are asserted to deny.
- **Rules to add.** Flag floating-point arithmetic on points, flag any DTO or serializer exposing `answer_key`, `rubric` or `explanation` to learner routes, flag accepting `attempt_number` from a request body.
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
- **Reuse.** Extend the `assessments` module's publication and CAS helpers (`assessment-edit-cas`, `assessment-release-edit-race` patterns) and the shared transition engine; keep question-type schemas as data-driven validators, one file per type.

---

## UX Content, Design System & Accessibility

- **Design system.** MUI v7 only on web: theme tokens for colour, spacing and typography, `sx`/`styled()` for styling, no Tailwind in new code; native uses Material 3 / Cupertino and is not declared by this feature.
- **Information architecture.** LMS screens live under the portal's role-scoped areas; navigation entries render only when the server returns the capability; a disabled operation has no entry and a direct URL shows a neutral "not available" state.
- **Copy and microcopy.** Plain language; every error says what happened and what to do next, never blames the user, never echoes submitted content and never confirms that a hidden object exists. English only in release 1 (OWNER-UX-001); strings are externalised for later locales; no hard-coded date formats (school-local dates and times with the school's timezone).
- **Localisation and RTL readiness.** Logical CSS properties (`marginInlineStart`), no text baked into images, expansion room for longer translations, bidirectional text isolated in user content.
- **Responsive and low bandwidth.** Mobile-first layouts, no layout shift on the named low-end phone, content-hashed long-cache assets (no service worker business caching in release 1), media opt-in with a data-cost note, no auto-playing media.
- **WCAG 2.2 AA checks and how they are tested.** Keyboard-only walkthrough of each enabled screen; screen-reader names and roles via component tests (`getByRole`) and the existing `apps/portal/e2e/accessibility.spec.ts` pattern for enabled routes; contrast against theme tokens; touch targets at least 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception); focus management after dialogs; error summaries with programmatic focus; no timing traps (an authoritative timer always has an accessible announcement and an accommodation route).
- **Copy examples.** "Question 3 of 10 (2 points)." "Each part must add up to the quiz total of 20.00 points." "This quiz cannot be published: question 4 has no accessible text alternative." Authoring shows the exact failing reason per question.

---

## Compliance & Data Governance

- **Data classes and minimisation.** Collect only what each operation needs; the classes touched are listed in Security, Privacy & Offline. Learner records are education records of children and receive the strictest handling; analytics and telemetry are minimised, bounded and never carry content.
- **Lawful basis and consent.** The school is the controller and BrightPath the processor for school content; lawful basis, consent and notice wording are counsel decisions under LB-08. This spec claims none; features that need consent (recording, SMS, guardian access) stay disabled until it is recorded.
- **Retention and deletion.** No retention period is invented here. Deletion and purge execute an approved plan (LB-08), honor legal holds, keep immutable evidence the plan requires, and report completed and excepted copy outcomes; backups age out under the platform backup contract.
- **Subject access, correction and export.** Release 1 handles rights requests manually through the school (`BP-RIGHTS-*` rows are list B, handled by runbook); this feature keeps its records addressable by subject through opaque ids so a later rights operation can find them.
- **Cross-border transfer.** None is claimed. The first school's country is the only supported country (`BP-COUNTRY-PROFILE-EVIDENCE-001`); hosting and subprocessors (Vercel, Supabase, Resend) are listed in the LB-08 matrix; any provider listed in this spec as a candidate is not a subprocessor until enabled.
- **Processor obligations.** Subprocessor changes go through the LB-08 register; provider credentials are custodied per environment; the incident runbook names the notification route.
- **Audit trail.** Append-only audit facts with actor, authority, reason and authoritative time for every protected mutation; denials are logged without protected identifiers; audit export stays disabled in release 1 (`BP-AUDIT-EXPORT-001` is list C).
- **Feature data classes.** Assessment content and keys (confidential), learner attempt data, accommodation settings. Keys are never exported; research data is a separate partition under LB-08.

---

## Documentation & Support

- **API documentation.** Swagger decorators on every endpoint with error codes and examples that contain no real data; `backend/openapi.json` regenerated; the TypeScript and Dart projections regenerated through the pinned scripts.
- **Living references.** Update `docs/architecture/ROUTE_CLASSIFICATION.md` (routes and surface ownership), `docs/architecture/RBAC.md` (capabilities introduced), `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` (any new clause, written before or with its fix) and `scripts/masterpiece/state.json` (round record with `spec_clauses`).
- **Guides.** Teacher/administrator guides for the enabled screens are written only when a profile enables them; release 1 ships none for this feature and states "not available in this release".
- **Runbooks.** One entry per production signal listed in Observability & Operations, including the non-recall boundary for delivered bytes and the manual route when a provider or store is unavailable.
- **Release notes and training.** Dated release-note entries per manifest revision state exactly what is and is not enabled; staff training material is deferred to the enabling profile.
- **Support routes.** Support reads opaque ids and states only; escalation to the owner role for safeguarding or legal matters follows the incident runbook (LB-08).
- **Feature docs.** Question-type reference, scoring-unit and rounding reference, and an examiner guide on protected key access.

---

## Blueprint Reconciliation

BLUEPRINT.md section 23.2 (`online_quizzes`, `quiz_questions`, `quiz_attempts`) holds the eight spans behind this feature. They are reconciled as the eight ACCEPTED candidates below (`BLUEPRINT_RECONCILIATION.json`, all NORMATIVE, `owner_decision` null). The related Quiz Workflow (section 23.3) is reconciled in feature 70. Canonical Blueprint admission (`INV-VERIFY-056`) is still pending, so nothing here is canonically admitted.

The spans are already consistent with PRODUCT_SPEC: span 1100 requires a delivery-anchor constraint, span 1101 says a nullable integer "is not the rule" for timing and booleans "do not silently enable" integrity policy, span 1104 puts keys in a protected partition, and span 1108 says one mutable JSON document cannot hide partial loss. The conflicts below are therefore between those statements and the live baseline tables, the spans' own policy deferrals, and the release profile.

| Candidate | Reviewed outcome | Blueprint spans | Disposition | Requirement in this feature |
|---|---|---|---|---|
| BP-CAND-0642 | Require one scoped quiz delivery anchor and a versioned assessment category. | BP-SPAN-1100 (BLUEPRINT.md L6082-6108, 23.2 LMS Database Tables / online_quizzes) | ACCEPTED | `BP-BLUEPRINT-0642-001` |
| BP-CAND-0643 | Version quiz score, publication, timing, attempts, integrity and availability policy. | BP-SPAN-1101 (BLUEPRINT.md L6109-6148, 23.2 LMS Database Tables / online_quizzes) | ACCEPTED | `BP-BLUEPRINT-0643-001` |
| BP-CAND-0644 | Validate exact typed question payloads and reconcile component points without float arithmetic. | BP-SPAN-1103 (BLUEPRINT.md L6157-6183, 23.2 LMS Database Tables / quiz_questions) | ACCEPTED | `BP-BLUEPRINT-0644-001` |
| BP-CAND-0645 | Keep answer keys and rubrics out of learner payloads and offline packages. | BP-SPAN-1104 (BLUEPRINT.md L6184-6188, 23.2 LMS Database Tables / quiz_questions) | ACCEPTED | `BP-BLUEPRINT-0645-001` |
| BP-CAND-0646 | Gate explanations separately from submission and result access. | BP-SPAN-1105 (BLUEPRINT.md L6189-6192, 23.2 LMS Database Tables / quiz_questions) | ACCEPTED | `BP-BLUEPRINT-0646-001` |
| BP-CAND-0647 | Preserve deterministic question order bound to the exact quiz version. | BP-SPAN-1106 (BLUEPRINT.md L6193-6200, 23.2 LMS Database Tables / quiz_questions) | ACCEPTED | `BP-BLUEPRINT-0647-001` |
| BP-CAND-0648 | Record server-authorized timed attempts and versioned answer saves separately from publication. | BP-SPAN-1108 (BLUEPRINT.md L6209-6252, 23.2 LMS Database Tables / quiz_attempts) | ACCEPTED | `BP-BLUEPRINT-0648-001` |
| BP-CAND-0649 | Allocate quiz attempts atomically under exact scoped learner/version identity. | BP-SPAN-1109 (BLUEPRINT.md L6253-6256, 23.2 LMS Database Tables / quiz_attempts) | ACCEPTED | `BP-BLUEPRINT-0649-001` |

### Contradictions and resolutions

| # | BLUEPRINT.md statement / PRODUCT_SPEC position | Conflict with | Resolution | Status |
|---|---|---|---|---|
| 1 | Span 1100: `course_offering_id`, `class_id` and `subject_id` are "Optional", with a delivery-anchor constraint (exactly one tertiary offering or one class-plus-subject composite in one tenant and leaf school). | Live baseline `online_quizzes` has the three nullable anchor columns and `organization_id` but no CHECK or composite school-equality rule. | The span's constraint governs: add the CHECK and composite FK; legacy rows with an invalid anchor are listed for the school, never auto-repaired. | RESOLVED (design); implementation pending D3 |
| 2 | Span 1100: `quiz_type` values `practice`, `graded`, `exam`, `survey`. | Span 1101 requires delivery/integrity policy to be separately reviewed; `exam` and `survey` imply integrity and research policies that are not approved for release 1. | Only a category the release profile approves is usable; `exam` needs the reviewed integrity policy and `survey` data is a research partition. | RESOLVED (design) / OPEN: which categories the first quiz profile approves, decision ids `DECISION::BP-BLUEPRINT-0642-001` and `LB-07` |
| 3 | Span 1101: maximum score, scoring/publication, timing/accommodation, attempt, delivery/integrity and availability are versioned policy; booleans do not enable integrity tooling. | Live `online_quizzes` stores `total_marks`, `time_limit_minutes`, `attempts_allowed`, `randomize_questions`, `show_correct_answers` and `is_published` as plain nullable or Boolean columns. | Bound immutable policy versions; the plain columns leave the enabled path. | RESOLVED (design); implementation pending D3 |
| 4 | Span 1103: the question payload follows a versioned per-type schema; `options` is "JSON, Optional" for MCQ and matching. | Live `quiz_questions.options JSONB` has no per-type constraint, so type confusion is possible. | Typed per-type schema CHECK and rejection at publication (0644). | RESOLVED (design); implementation pending D3 |
| 5 | Span 1104: the answer-key/rubric reference is a protected versioned partition, never serialized to learners or packages. | Live `quiz_questions.correct_answer JSONB NOT NULL` and `explanation` sit in the ordinary question row beside learner-visible fields, and the table has no `organization_id` or version. | Keys move to `lms_question_keys` (examiner-only); the live columns are never selected by a learner-reachable query and are dropped after migration. | RESOLVED (design); implementation pending D3 |
| 6 | Span 1106: `order` (Integer, Required) on questions. | Mutable `order` conflicts with 0647 (order bound to the exact published version); live `quiz_questions.display_order` is mutable. | Order is a deterministic array in the immutable quiz version; reordering creates a new version. | RESOLVED (design) |
| 7 | Span 1108: `attempt_number` ("1, 2, 3..."), `time_spent_seconds`, one attempt row plus versioned answer entries; span 1109: a caller-chosen number is not authority. | Live `quiz_attempts` carries caller-settable `attempt_number`, a single mutable `answers JSONB`, `score`, `percentage`, `passed`, `graded_by` and `time_spent_seconds` (a client-reportable duration, not monotonic evidence). | Server allocation and unique identity; append-only answer entries; result in a separate aggregate; timing evidence is server/monotonic, and `time_spent_seconds` is a derived display value only. | RESOLVED (design); implementation pending D3 |
| 8 | Span 1108: grading and result publication are separate states; the result aggregate holds score, pass decision, grader and provenance. | Live `quiz_attempts` holds `score`, `passed`, `graded_by`, `graded_at` and `feedback` on the attempt row. | Attempt state is never overwritten by grading or publication; those columns leave the enabled path. | RESOLVED (design); implementation pending D3 |
| 9 | Span 1100/1101 define a quiz in the abstract; submission format `online_quiz` in the assignment table (feature 65, span 1092) references it. | The assignment `submission_format` and `submission_type` enums disagree on whether a quiz payload exists. | A quiz-reference payload type is defined with feature 65; the mapping is closed once this model is accepted. | OPEN: decision id `DECISION::BP-BLUEPRINT-0636-001` (same open item as feature 65) |
| 10 | Quizzes in the first school. | FIRST_SCHOOL_PORTAL_V1 is staff-only and lists none of these rows. | Dormant in release 1; the server denies. | RESOLVED (recorded) |

---

## Acceptance Criteria (Gherkin)

### US-71.1 — Define a quiz on one anchor with a versioned policy

#### Scenario: Create a quiz with no audience anchor or a cross-school class and subject (BP-BLUEPRINT-0642-AC-001; BP-BLUEPRINT-0642-001)
*   **Given** I am a teacher with a current staff assignment in school X
*   **When** I create a quiz with no anchor, then with class 7A from school X and a subject from school Y, then with both an offering and a class-plus-subject
*   **Then** every request is rejected before any quiz row exists and no learner attempt is allocated
*   **And** a valid single anchor and a versioned assessment category create a non-published draft

#### Scenario: Omit scoring, publication, timing or attempt rules from a quiz (BP-BLUEPRINT-0643-AC-001; BP-BLUEPRINT-0643-001)
*   **Given** a quiz draft has questions but no scoring policy version, no timing policy and no attempt rule
*   **When** I request publication
*   **Then** publication is refused listing each missing policy input
*   **And** a nullable duration, a Boolean flag or an example threshold is not accepted as a substitute
*   **And** a draft with every policy bound, a reconciled component total, current creator authority and an unambiguous local interval can publish
*   **And** proctoring is enabled only when a separately reviewed policy exists, never by a Boolean or SDK

---

### US-71.2 — Author typed questions with exact points

#### Scenario: Use a matching question with multiple-choice options and fractional totals that exceed the maximum (BP-BLUEPRINT-0644-AC-001; BP-BLUEPRINT-0644-001)
*   **Given** a quiz has maximum 10.00 and a matching question payload containing multiple-choice options
*   **When** I add fractional component points that sum to 10.01 and request publication
*   **Then** both the type confusion and the arithmetic mismatch are rejected with typed errors
*   **And** a question with a missing or conflicting prompt, option, pair, blank or key reference is refused
*   **And** localized and accessibility variants keep the same versioned semantics, and exact component totals reconcile

---

### US-71.3 — Keep keys, rubrics and explanations out of learner reach

#### Scenario: Inspect every learner API, source map, cache and offline package with answer-key canaries (BP-BLUEPRINT-0645-AC-001; BP-BLUEPRINT-0645-001)
*   **Given** a quiz is seeded with unique canary strings in its keys and rubrics
*   **When** I scan learner API responses, build source maps, caches and offline packages for the canaries
*   **Then** zero canary content is found anywhere learner-reachable
*   **And** an authorized examiner with a stated purpose can read the exact key and the read is audited
*   **And** a learner, a stale examiner and a wrong-purpose actor are denied, and a permitted examiner read does not place the key in any learner or offline payload

#### Scenario: Submit a quiz while explanations are unpublished (BP-BLUEPRINT-0646-AC-001; BP-BLUEPRINT-0646-001)
*   **Given** the published policy does not yet authorize explanation or result disclosure
*   **When** a learner submits the quiz successfully
*   **Then** the response contains no answer key, explanation or result
*   **And** a later read before the policy opens still returns none of them
*   **And** once the policy authorizes disclosure only the authorized projection appears

---

### US-71.4 — Fix order to the published version

#### Scenario: Reorder questions after publishing a quiz version (BP-BLUEPRINT-0647-AC-001; BP-BLUEPRINT-0647-001)
*   **Given** quiz version V1 is published with questions in order Q1, Q2, Q3 and learner L has an in-progress attempt on V1
*   **When** a teacher reorders the questions
*   **Then** the reorder creates version V2 and L continues to see Q1, Q2, Q3 on V1
*   **And** new attempts use V2 and no attempt silently sees a different assessment

---

### US-71.5 — Record versioned attempts and allocate them atomically

#### Scenario: Reorder and race answer saves, kill the app and reconnect at the deadline (BP-BLUEPRINT-0648-AC-001; BP-BLUEPRINT-0648-001)
*   **Given** an in-progress attempt with a server deadline D
*   **When** answer saves arrive out of order and concurrently, the app is killed, and the learner reconnects at D
*   **Then** durable versioned answer entries are preserved with their sequence and save state
*   **And** the final attempt status is explicit (submitted, auto-submitted, expired or conflicted) with exact learner, quiz, start, deadline and receipt provenance
*   **And** the lifecycle can also reach authorized, in-progress, abandoned and invalidated, each as a versioned transition with exact provenance
*   **And** grading or result publication cannot overwrite attempt state and versioned answers stay recoverable after a conflicted transition

#### Scenario: Race attempt creation using a caller-selected attempt number (BP-BLUEPRINT-0649-AC-001; BP-BLUEPRINT-0649-001)
*   **Given** the attempt allowance is 2 and the learner has used 1
*   **When** two concurrent requests create an attempt, one with a caller-chosen attempt number of 7
*   **Then** the server allocates exactly one new scoped identity (attempt 2) and the allowance is not exceeded
*   **And** the caller-chosen number is ignored and a replay of the same idempotency key returns the same attempt

---

## Test Coverage Map

One row per `ac_map` entry of every graph task; the same rows are in `features/anchors/BPB-LMS-QUIZ-MODEL.json`. A case named here that does not exist yet is the contract name the implementer creates (describe + test title); it is not a claim that the case exists today.

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| Create a quiz with no audience anchor or a cross-school class and subject | PRODUCT-D1-BPB-LMS-QUIZ-MODEL | BP-BLUEPRINT-0642-001 | BP-BLUEPRINT-0642-AC-001 | `SPEC-CASE requirement-trace` |
| Omit scoring, publication, timing or attempt rules from a quiz | PRODUCT-D1-BPB-LMS-QUIZ-MODEL | BP-BLUEPRINT-0643-001 | BP-BLUEPRINT-0643-AC-001 | `SPEC-CASE requirement-trace` |
| Use a matching question with multiple-choice options and fractional totals that exceed the maximum | PRODUCT-D1-BPB-LMS-QUIZ-MODEL | BP-BLUEPRINT-0644-001 | BP-BLUEPRINT-0644-AC-001 | `SPEC-CASE requirement-trace` |
| Inspect every learner API, source map, cache and offline package with answer-key canaries | PRODUCT-D1-BPB-LMS-QUIZ-MODEL | BP-BLUEPRINT-0645-001 | BP-BLUEPRINT-0645-AC-001 | `SPEC-CASE requirement-trace` |
| Submit a quiz while explanations are unpublished | PRODUCT-D1-BPB-LMS-QUIZ-MODEL | BP-BLUEPRINT-0646-001 | BP-BLUEPRINT-0646-AC-001 | `SPEC-CASE requirement-trace` |
| Reorder questions after publishing a quiz version | PRODUCT-D1-BPB-LMS-QUIZ-MODEL | BP-BLUEPRINT-0647-001 | BP-BLUEPRINT-0647-AC-001 | `SPEC-CASE requirement-trace` |
| Reorder and race answer saves, kill the app and reconnect at the deadline | PRODUCT-D1-BPB-LMS-QUIZ-MODEL | BP-BLUEPRINT-0648-001 | BP-BLUEPRINT-0648-AC-001 | `SPEC-CASE requirement-trace` |
| Race attempt creation using a caller-selected attempt number | PRODUCT-D1-BPB-LMS-QUIZ-MODEL | BP-BLUEPRINT-0649-001 | BP-BLUEPRINT-0649-AC-001 | `SPEC-CASE requirement-trace` |
| Create a quiz with no audience anchor or a cross-school class and subject | PRODUCT-D2-BPB-LMS-QUIZ-MODEL | BP-BLUEPRINT-0642-001 | BP-BLUEPRINT-0642-AC-001 | `JEST-CASE backend/src/common/graph-lms-quiz-model-policy-helper.spec.ts::graph-lms-quiz-model policy helper BP-BLUEPRINT-0642-AC-001: Create a quiz with no audience anchor or a cross-school class and subject` |
| Omit scoring, publication, timing or attempt rules from a quiz | PRODUCT-D2-BPB-LMS-QUIZ-MODEL | BP-BLUEPRINT-0643-001 | BP-BLUEPRINT-0643-AC-001 | `JEST-CASE backend/src/common/graph-lms-quiz-model-policy-helper.spec.ts::graph-lms-quiz-model policy helper BP-BLUEPRINT-0643-AC-001: Omit scoring, publication, timing or attempt rules from a quiz` |
| Use a matching question with multiple-choice options and fractional totals that exceed the maximum | PRODUCT-D2-BPB-LMS-QUIZ-MODEL | BP-BLUEPRINT-0644-001 | BP-BLUEPRINT-0644-AC-001 | `JEST-CASE backend/src/common/graph-lms-quiz-model-policy-helper.spec.ts::graph-lms-quiz-model policy helper BP-BLUEPRINT-0644-AC-001: Use a matching question with multiple-choice options and fractional totals that exceed the maximum` |
| Inspect every learner API, source map, cache and offline package with answer-key canaries | PRODUCT-D2-BPB-LMS-QUIZ-MODEL | BP-BLUEPRINT-0645-001 | BP-BLUEPRINT-0645-AC-001 | `JEST-CASE backend/src/common/graph-lms-quiz-model-policy-helper.spec.ts::graph-lms-quiz-model policy helper BP-BLUEPRINT-0645-AC-001: Inspect every learner API, source map, cache and offline package with answer-key canaries` |
| Submit a quiz while explanations are unpublished | PRODUCT-D2-BPB-LMS-QUIZ-MODEL | BP-BLUEPRINT-0646-001 | BP-BLUEPRINT-0646-AC-001 | `JEST-CASE backend/src/common/graph-lms-quiz-model-policy-helper.spec.ts::graph-lms-quiz-model policy helper BP-BLUEPRINT-0646-AC-001: Submit a quiz while explanations are unpublished` |
| Reorder questions after publishing a quiz version | PRODUCT-D2-BPB-LMS-QUIZ-MODEL | BP-BLUEPRINT-0647-001 | BP-BLUEPRINT-0647-AC-001 | `JEST-CASE backend/src/common/graph-lms-quiz-model-policy-helper.spec.ts::graph-lms-quiz-model policy helper BP-BLUEPRINT-0647-AC-001: Reorder questions after publishing a quiz version` |
| Reorder and race answer saves, kill the app and reconnect at the deadline | PRODUCT-D2-BPB-LMS-QUIZ-MODEL | BP-BLUEPRINT-0648-001 | BP-BLUEPRINT-0648-AC-001 | `JEST-CASE backend/src/common/graph-lms-quiz-model-policy-helper.spec.ts::graph-lms-quiz-model policy helper BP-BLUEPRINT-0648-AC-001: Reorder and race answer saves, kill the app and reconnect at the deadline` |
| Race attempt creation using a caller-selected attempt number | PRODUCT-D2-BPB-LMS-QUIZ-MODEL | BP-BLUEPRINT-0649-001 | BP-BLUEPRINT-0649-AC-001 | `JEST-CASE backend/src/common/graph-lms-quiz-model-policy-helper.spec.ts::graph-lms-quiz-model policy helper BP-BLUEPRINT-0649-AC-001: Race attempt creation using a caller-selected attempt number` |
| Create a quiz with no audience anchor or a cross-school class and subject | PRODUCT-D3-BPB-LMS-QUIZ-MODEL | BP-BLUEPRINT-0642-001 | BP-BLUEPRINT-0642-AC-001 | `JEST-CASE backend/src/assessments/assessments.service.spec.ts::BPB-LMS-QUIZ-MODEL D3 server primitives BP-BLUEPRINT-0642-AC-001: Create a quiz with no audience anchor or a cross-school class and subject` |
| Omit scoring, publication, timing or attempt rules from a quiz | PRODUCT-D3-BPB-LMS-QUIZ-MODEL | BP-BLUEPRINT-0643-001 | BP-BLUEPRINT-0643-AC-001 | `JEST-CASE backend/src/assessments/assessments.service.spec.ts::BPB-LMS-QUIZ-MODEL D3 server primitives BP-BLUEPRINT-0643-AC-001: Omit scoring, publication, timing or attempt rules from a quiz` |
| Use a matching question with multiple-choice options and fractional totals that exceed the maximum | PRODUCT-D3-BPB-LMS-QUIZ-MODEL | BP-BLUEPRINT-0644-001 | BP-BLUEPRINT-0644-AC-001 | `JEST-CASE backend/src/assessments/dto/create-assessment.dto.spec.ts::BPB-LMS-QUIZ-MODEL D3 server primitives BP-BLUEPRINT-0644-AC-001: Use a matching question with multiple-choice options and fractional totals that exceed the maximum` |
| Inspect every learner API, source map, cache and offline package with answer-key canaries | PRODUCT-D3-BPB-LMS-QUIZ-MODEL | BP-BLUEPRINT-0645-001 | BP-BLUEPRINT-0645-AC-001 | `JEST-CASE backend/src/assessments/assessment-read.helper.spec.ts::BPB-LMS-QUIZ-MODEL D3 server primitives BP-BLUEPRINT-0645-AC-001: Inspect every learner API, source map, cache and offline package with answer-key canaries` |
| Submit a quiz while explanations are unpublished | PRODUCT-D3-BPB-LMS-QUIZ-MODEL | BP-BLUEPRINT-0646-001 | BP-BLUEPRINT-0646-AC-001 | `JEST-CASE backend/src/assessments/assessment-read.helper.spec.ts::BPB-LMS-QUIZ-MODEL D3 server primitives BP-BLUEPRINT-0646-AC-001: Submit a quiz while explanations are unpublished` |
| Reorder questions after publishing a quiz version | PRODUCT-D3-BPB-LMS-QUIZ-MODEL | BP-BLUEPRINT-0647-001 | BP-BLUEPRINT-0647-AC-001 | `JEST-CASE backend/src/assessments/assessment-release-edit-race.spec.ts::BPB-LMS-QUIZ-MODEL D3 server primitives BP-BLUEPRINT-0647-AC-001: Reorder questions after publishing a quiz version` |
| Reorder and race answer saves, kill the app and reconnect at the deadline | PRODUCT-D3-BPB-LMS-QUIZ-MODEL | BP-BLUEPRINT-0648-001 | BP-BLUEPRINT-0648-AC-001 | `JEST-CASE backend/src/assessments/assessments.service.spec.ts::BPB-LMS-QUIZ-MODEL D3 server primitives BP-BLUEPRINT-0648-AC-001: Reorder and race answer saves, kill the app and reconnect at the deadline` |
| Race attempt creation using a caller-selected attempt number | PRODUCT-D3-BPB-LMS-QUIZ-MODEL | BP-BLUEPRINT-0649-001 | BP-BLUEPRINT-0649-AC-001 | `JEST-CASE backend/src/assessments/assessment-authorization-race.spec.ts::BPB-LMS-QUIZ-MODEL D3 server primitives BP-BLUEPRINT-0649-AC-001: Race attempt creation using a caller-selected attempt number` |
| Create a quiz with no audience anchor or a cross-school class and subject | PRODUCT-D4-BPB-LMS-QUIZ-MODEL | BP-BLUEPRINT-0642-001 | BP-BLUEPRINT-0642-AC-001 | `JEST-CASE backend/src/assessments/assessments.controller.spec.ts::BPB-LMS-QUIZ-MODEL D4 joined journey BP-BLUEPRINT-0642-AC-001: Create a quiz with no audience anchor or a cross-school class and subject` |
| Omit scoring, publication, timing or attempt rules from a quiz | PRODUCT-D4-BPB-LMS-QUIZ-MODEL | BP-BLUEPRINT-0643-001 | BP-BLUEPRINT-0643-AC-001 | `VITEST-CASE apps/portal/src/pages/assessments/AssessmentsManagement.test.tsx::BPB-LMS-QUIZ-MODEL D4 joined journey BP-BLUEPRINT-0643-AC-001: Omit scoring, publication, timing or attempt rules from a quiz` |
| Use a matching question with multiple-choice options and fractional totals that exceed the maximum | PRODUCT-D4-BPB-LMS-QUIZ-MODEL | BP-BLUEPRINT-0644-001 | BP-BLUEPRINT-0644-AC-001 | `JEST-CASE backend/src/assessments/assessments.controller.spec.ts::BPB-LMS-QUIZ-MODEL D4 joined journey BP-BLUEPRINT-0644-AC-001: Use a matching question with multiple-choice options and fractional totals that exceed the maximum` |
| Inspect every learner API, source map, cache and offline package with answer-key canaries | PRODUCT-D4-BPB-LMS-QUIZ-MODEL | BP-BLUEPRINT-0645-001 | BP-BLUEPRINT-0645-AC-001 | `JEST-CASE backend/src/assessments/assessments-read.controller.spec.ts::BPB-LMS-QUIZ-MODEL D4 joined journey BP-BLUEPRINT-0645-AC-001: Inspect every learner API, source map, cache and offline package with answer-key canaries` |
| Submit a quiz while explanations are unpublished | PRODUCT-D4-BPB-LMS-QUIZ-MODEL | BP-BLUEPRINT-0646-001 | BP-BLUEPRINT-0646-AC-001 | `JEST-CASE backend/src/assessments/assessments-read.controller.spec.ts::BPB-LMS-QUIZ-MODEL D4 joined journey BP-BLUEPRINT-0646-AC-001: Submit a quiz while explanations are unpublished` |
| Reorder questions after publishing a quiz version | PRODUCT-D4-BPB-LMS-QUIZ-MODEL | BP-BLUEPRINT-0647-001 | BP-BLUEPRINT-0647-AC-001 | `VITEST-CASE apps/portal/src/pages/assessments/AssessmentsManagement.test.tsx::BPB-LMS-QUIZ-MODEL D4 joined journey BP-BLUEPRINT-0647-AC-001: Reorder questions after publishing a quiz version` |
| Reorder and race answer saves, kill the app and reconnect at the deadline | PRODUCT-D4-BPB-LMS-QUIZ-MODEL | BP-BLUEPRINT-0648-001 | BP-BLUEPRINT-0648-AC-001 | `JEST-CASE backend/src/assessments/assessments.controller.spec.ts::BPB-LMS-QUIZ-MODEL D4 joined journey BP-BLUEPRINT-0648-AC-001: Reorder and race answer saves, kill the app and reconnect at the deadline` |
| Race attempt creation using a caller-selected attempt number | PRODUCT-D4-BPB-LMS-QUIZ-MODEL | BP-BLUEPRINT-0649-001 | BP-BLUEPRINT-0649-AC-001 | `JEST-CASE backend/src/assessments/assessments.controller.spec.ts::BPB-LMS-QUIZ-MODEL D4 joined journey BP-BLUEPRINT-0649-AC-001: Race attempt creation using a caller-selected attempt number` |
| Create a quiz with no audience anchor or a cross-school class and subject | PRODUCT-D5-BPB-LMS-QUIZ-MODEL | BP-BLUEPRINT-0642-001 | BP-BLUEPRINT-0642-AC-001 | `JEST-CASE backend/src/common/graph-lms-quiz-model-acceptance.spec.ts::graph-lms-quiz-model acceptance BP-BLUEPRINT-0642-AC-001: Create a quiz with no audience anchor or a cross-school class and subject` |
| Omit scoring, publication, timing or attempt rules from a quiz | PRODUCT-D5-BPB-LMS-QUIZ-MODEL | BP-BLUEPRINT-0643-001 | BP-BLUEPRINT-0643-AC-001 | `JEST-CASE backend/src/common/graph-lms-quiz-model-acceptance.spec.ts::graph-lms-quiz-model acceptance BP-BLUEPRINT-0643-AC-001: Omit scoring, publication, timing or attempt rules from a quiz` |
| Use a matching question with multiple-choice options and fractional totals that exceed the maximum | PRODUCT-D5-BPB-LMS-QUIZ-MODEL | BP-BLUEPRINT-0644-001 | BP-BLUEPRINT-0644-AC-001 | `JEST-CASE backend/src/common/graph-lms-quiz-model-acceptance.spec.ts::graph-lms-quiz-model acceptance BP-BLUEPRINT-0644-AC-001: Use a matching question with multiple-choice options and fractional totals that exceed the maximum` |
| Inspect every learner API, source map, cache and offline package with answer-key canaries | PRODUCT-D5-BPB-LMS-QUIZ-MODEL | BP-BLUEPRINT-0645-001 | BP-BLUEPRINT-0645-AC-001 | `JEST-CASE backend/src/common/graph-lms-quiz-model-acceptance.spec.ts::graph-lms-quiz-model acceptance BP-BLUEPRINT-0645-AC-001: Inspect every learner API, source map, cache and offline package with answer-key canaries` |
| Submit a quiz while explanations are unpublished | PRODUCT-D5-BPB-LMS-QUIZ-MODEL | BP-BLUEPRINT-0646-001 | BP-BLUEPRINT-0646-AC-001 | `JEST-CASE backend/src/common/graph-lms-quiz-model-acceptance.spec.ts::graph-lms-quiz-model acceptance BP-BLUEPRINT-0646-AC-001: Submit a quiz while explanations are unpublished` |
| Reorder questions after publishing a quiz version | PRODUCT-D5-BPB-LMS-QUIZ-MODEL | BP-BLUEPRINT-0647-001 | BP-BLUEPRINT-0647-AC-001 | `JEST-CASE backend/src/common/graph-lms-quiz-model-acceptance.spec.ts::graph-lms-quiz-model acceptance BP-BLUEPRINT-0647-AC-001: Reorder questions after publishing a quiz version` |
| Reorder and race answer saves, kill the app and reconnect at the deadline | PRODUCT-D5-BPB-LMS-QUIZ-MODEL | BP-BLUEPRINT-0648-001 | BP-BLUEPRINT-0648-AC-001 | `JEST-CASE backend/src/common/graph-lms-quiz-model-acceptance.spec.ts::graph-lms-quiz-model acceptance BP-BLUEPRINT-0648-AC-001: Reorder and race answer saves, kill the app and reconnect at the deadline` |
| Race attempt creation using a caller-selected attempt number | PRODUCT-D5-BPB-LMS-QUIZ-MODEL | BP-BLUEPRINT-0649-001 | BP-BLUEPRINT-0649-AC-001 | `JEST-CASE backend/src/common/graph-lms-quiz-model-acceptance.spec.ts::graph-lms-quiz-model acceptance BP-BLUEPRINT-0649-AC-001: Race attempt creation using a caller-selected attempt number` |

Anchor sufficiency rule: one anchor proves one AC in full. Where an AC has several sentences, the named test asserts every sentence through the Gherkin scenarios that cite it (including the "continued" scenarios); a test that proves only one half does not satisfy the anchor. Existing specs named in D3/D4 anchors are baseline patterns only, and every anchored case is created or extended with its contract title.

---

## Agent implementation request

Copy when asking the implementing agent to build this feature (`@` this file):

```text
Implement Feature 71 (BPB-LMS-QUIZ-MODEL) from @features/feature-71-lms-quiz-model.md on branch `feature/71-lms-quiz-model`.

Greenfield: create the quiz tables, the typed-question validators (one file per type), the protected key partition with the audited examiner read, the attempt allocator (single SQL statement or serializable transaction with a unique key) and the answer-entry log. Reuse the `assessments` module's compare-and-set and publication-race helpers and the shared transition engine. Put new logic in `-helper.ts`/`-guard.ts` files (services 200, controllers 150, portal 300). Never serialize a key or rubric into any learner DTO; add the canary test first. Never hand-edit generated clients.

Layer order: D2 policy-input boundary (backend/src/common/graph-lms-quiz-model-policy-helper.ts) -> D3 server primitives -> D4 joined journey -> D5 acceptance (backend/src/common/graph-lms-quiz-model-acceptance.spec.ts).
Map every Gherkin scenario in the Test Coverage Map to the exact anchor named there; create each named case; run the canonical checks (never skip or todo a case).
Backend verification: docker info first, then node scripts/canonical-backend-verification.mjs run, then check. Portal: pnpm --filter @brightpath/portal test. Regenerate OpenAPI (cd backend && npm run swagger:export) and the TS/Dart client projections only through the pinned generation scripts.
Obey CLAUDE.md: tenant plus school/resource predicate on every backend query, DTO validation on every endpoint, MUI v7 for web, no Supabase business calls from clients, god-file caps (services 200, controllers 150, portal 300).
Every operation stays disabled unless an approved release profile lists it; the first-school profile lists none of this feature (see Release Status).
Do not implement behavior that is not in this spec. If the spec is wrong, stop and report the contradiction with its requirement id.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-LMS-QUIZ-MODEL.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPB-LMS-QUIZ-MODEL`: `backend/src/assessments/lms-quiz-model.controller.ts`, `backend/src/assessments/lms-quiz-model.helper.ts`, `backend/src/assessments/dto/lms-quiz-model.dto.ts`

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated
- [ ] isolation / authorization negative tests pass
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] the answer-key canary test exists, fails on a seeded leak and passes on the fix
- [ ] the academic delete-guard and cascade helpers that name `online_quizzes`, `quiz_questions` and `quiz_attempts` also cover the new quiz tables, so deleting a subject, class or offering cannot orphan or silently cascade-delete attempts
- [ ] a mutation test shows that removing the anchor check, the exact-decimal reconciliation, the version-bound order or the atomic allocation makes the named anchor fail
- [ ] no floating-point arithmetic on points exists in the quiz code (static check)

---

## Out of Scope

- Quiz publication workflow and timed attempt delivery, deadline and reconciliation behavior: `BPB-LMS-QUIZ-JOURNEY`.
- Offline quiz packages and leakage/timing proofs: `BPB-LMS-OFFLINE-EXPERIENCE`.
- Grading, moderation, result publication and grade reports: the grade-publication and academic features.
- Assignment definitions and attempts: `BPB-LMS-ASSIGNMENT-MODEL`.
- Question banks, randomized pools, adaptive testing, item analysis and plagiarism checks.
- External proctoring or provider SDK integration; any "integrity Boolean" shortcut.
- Quiz analytics and recognition: `BPB-LMS-ANALYTICS-RECOGNITION`.
- Native Flutter quiz screens.
- Policy values (pass thresholds, attempt allowances, time limits, rounding) which come from LB-07 and the assessment-plan features.

---

## Release Status

- **FIRST_SCHOOL_PORTAL_V1 (draft profile):** none of this feature's requirement rows is listed. The profile's 141 pilot-template atomic rows are partitioned 46 proposed ENABLED (list A of the draft, unapproved profile), 45 owner-decision candidates (list B) and 50 disabled (list C); the 614 `FULL_SCOPE_PROPOSAL_UNAPPROVED` rows, which hold every `BP-BLUEPRINT-06xx` LMS row cited here, stay disabled. The profile cohort is staff only (no learner or guardian access), web portal only, and online-only (LB-18).
- **Waiting on owner decisions:** the rows become candidates only through a later release profile that names its learner and guardian actors (LB-04, LB-08), its file policy (OWNER-FILE-001 option C and the D3-FILE-FORMATS scanner policy) and each provider (OWNER-PROVIDER-001 decided Option A, Resend email only; any other provider needs a reopened decision and a separate profile). The decisions of 2026-10-07 were made under the owner's delegation and are not owner-approved until the owner signs the receipts.
- **Post-launch:** this feature is to be delivered as dormant, non-activating contracts and server primitives (the intended design, not a statement of what exists today; none of it is enabled). Nothing here may be reachable in the first-school build; disabled routes answer the single registered disabled-operation response at the server (today `503 RELEASE_AUTHORITY_UNAVAILABLE`; target `404 RELEASE.OPERATION.DISABLED`, decided O-53-4; `BP-RELEASE-AC-001`) and knowing a URL does not bypass that.
- **Rows in this feature:** `BP-BLUEPRINT-0642`, `0643`, `0644`, `0645`, `0646`, `0647`, `0648`, `0649` (full-scope proposal, disabled). Disabled-until: a profile names learner actors, approves quiz categories and policies, and records the assessment-plan binding; offline delivery needs its own proofs.

**Activation blockers from the register (generated).** 8 of the 8 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? For this feature the honest answer is: it produces a VERIFIED, dormant, non-activating implementation; it cannot produce PRODUCTION-COMPLETE for `FIRST_SCHOOL_PORTAL_V1`, because none of its rows is listed there, and this spec does not pretend otherwise.

**1. Specification integrity.** Evidence that this is the correct, current, complete-enough expression of the intended outcome:
- Every requirement and acceptance criterion of the five graph tasks appears in Functional Requirements, the Gherkin section and the Test Coverage Map; `features/check_specs.py` and the anchor file (`features/anchors/BPB-LMS-QUIZ-MODEL.json`) prove one anchor per `ac_map` entry per task.
- Each statement traces to its Blueprint span(s) through `docs/architecture/BLUEPRINT_RECONCILIATION.json` (all ACCEPTED, `owner_decision` null) and to the owner decisions and draft profile named under Blueprint Reconciliation; every contradiction there is RESOLVED with its reason or OPEN with an owner.
- Falsifiers (evidence that would prove this specification wrong): an independent LB-06 review that finds an AC outside the feature's intent or a missing AC; a school or counsel decision (LB-04, LB-07, LB-08) that contradicts an assumption stated here; a retained measurement on the named device showing a stated behavior is infeasible; an owner decision that enables a row differently from the Release Status section; a new ADR (for example the module aggregate or the transition engine) that changes a stated boundary. Any of these reopens the spec before the zero anchor.
- **Feature falsifiers.** A school need for a question type outside the six listed; a ruling that keys may be cached for offline grading; an assessment-plan decision that changes how components bind.

**2. Implementation conformance.** The chain requirement -> AC -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control:

| Requirement | AC | Decision | Implementation boundary | Independent evidence |
|---|---|---|---|---|
| BP-BLUEPRINT-0642-001 | BP-BLUEPRINT-0642-AC-001 | DECISION-ee8f5ad7e668abb05488, DECISION-dd0868a418cb64b237e3 | PRODUCT-D2..D5-BPB-LMS-QUIZ-MODEL | BP-CAND-0642; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0643-001 | BP-BLUEPRINT-0643-AC-001 | DECISION-ee8f5ad7e668abb05488, DECISION-dd0868a418cb64b237e3 | PRODUCT-D2..D5-BPB-LMS-QUIZ-MODEL | BP-CAND-0643; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0644-001 | BP-BLUEPRINT-0644-AC-001 | DECISION-ee8f5ad7e668abb05488, DECISION-dd0868a418cb64b237e3 | PRODUCT-D2..D5-BPB-LMS-QUIZ-MODEL | BP-CAND-0644; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0645-001 | BP-BLUEPRINT-0645-AC-001 | DECISION-ee8f5ad7e668abb05488, DECISION-dd0868a418cb64b237e3 | PRODUCT-D2..D5-BPB-LMS-QUIZ-MODEL | BP-CAND-0645; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0646-001 | BP-BLUEPRINT-0646-AC-001 | DECISION-ee8f5ad7e668abb05488, DECISION-dd0868a418cb64b237e3 | PRODUCT-D2..D5-BPB-LMS-QUIZ-MODEL | BP-CAND-0646; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0647-001 | BP-BLUEPRINT-0647-AC-001 | DECISION-ee8f5ad7e668abb05488, DECISION-dd0868a418cb64b237e3 | PRODUCT-D2..D5-BPB-LMS-QUIZ-MODEL | BP-CAND-0647; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0648-001 | BP-BLUEPRINT-0648-AC-001 | DECISION-ee8f5ad7e668abb05488, DECISION-dd0868a418cb64b237e3 | PRODUCT-D2..D5-BPB-LMS-QUIZ-MODEL | BP-CAND-0648; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0649-001 | BP-BLUEPRINT-0649-AC-001 | DECISION-ee8f5ad7e668abb05488, DECISION-dd0868a418cb64b237e3 | PRODUCT-D2..D5-BPB-LMS-QUIZ-MODEL | BP-CAND-0649; anchors in the Test Coverage Map |

- **Production signals:** question_schema_invalid, answer_key_access_denied and attempt_allocation_conflict.
- **Recovery control:** Withdraw malformed unpublished questions, revoke affected attempt packages and correct through versioned publication with retained learner work where lawful.
- **Verification statement (plan):** Fuzz typed questions/options and exact point totals, request answer keys from learner/offline APIs and race attempt allocation; assert protected keys and one server-authorized versioned attempt.
- **Detected:** the signals above plus the D5 acceptance cases (`backend/src/common/graph-lms-quiz-model-acceptance.spec.ts`). **Contained:** release-profile gating and the ADR-007 kill switch deny the operation at the server; disabled routes answer the single registered disabled-operation response (`RELEASE.OPERATION.DISABLED`, feature 53 O-53-4 (decided 2026-10-09); today `503 RELEASE_AUTHORITY_UNAVAILABLE`). **Reversed:** remove the operation from the profile; retained records are never dropped; compensating records (supersession, correction) repair state without rewriting history.

**3. Completion path.**
- **IMPLEMENTED:** D2 policy-input boundary, D3 server primitives and D4 journey code merged through a PR to `dev`.
- **VERIFIED:** every anchor in the Test Coverage Map is green in its canonical check on the exact tree (canonical backend battery, portal tests, OpenAPI freshness).
- **CODE-CONVERGED:** the frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H (MASTERPIECE_WORKFLOW).
- **RELEASE-READY:** not claimable for `FIRST_SCHOOL_PORTAL_V1` (rows not listed). It becomes possible only when a later release profile lists the rows and the artifact, migration, configuration, recovery, security and operational evidence for that profile are ready.
- **PRODUCTION-COMPLETE:** only after deployment of such a profile, with the critical journey and the signals above healthy through the observation window and follow-ups owned.
- **FIXED-NOT-LIVE until then, with named owner actions:** (a) the owner signs the profile receipts and approves a later profile that lists these rows; (b) the school names the actors and policy values it owns (LB-04, LB-07); (c) counsel approves the privacy, consent and retention values (LB-08); (d) where a file or provider is involved, the owner decisions OWNER-FILE-001 / OWNER-PROVIDER-001 are reopened for that profile. Nothing here is called deployed or closed before those actions.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
