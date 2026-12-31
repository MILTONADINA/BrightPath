# Feature: LMS Quiz Journey: publish accessibly and run timed attempts that survive failure

**Feature ID:** 70
**BrightPath feature:** BPB-LMS-QUIZ-JOURNEY
**Branch pattern:** `feature/70-lms-quiz-journey`
**Status:** Draft
**Created:** 2026-10-09
**Input:** A teacher publishes an accessible quiz from approved immutable policies to a server-derived cohort, and a learner takes a timed attempt whose deadline, answers and submission survive clock changes, crashes and lost connections, so that elapsed time is never paused or extended silently and scores appear only when policy allows
**Graph tasks:** PRODUCT-D1-BPB-LMS-QUIZ-JOURNEY (spec) · PRODUCT-D2..D5-BPB-LMS-QUIZ-JOURNEY (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-01](feature-01-academic-publication.md) `PRODUCT-D3-BPA-ACADEMIC-PUBLICATION` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): BPB-LMS-QUIZ-MODEL (quiz, question, policy, attempt and answer-entry records); BPA-ACADEMIC-PUBLICATION (assessment publication and result separation); BPA-DURABLE-PROCESS (idempotent intents); BPB-LMS-OFFLINE-EXPERIENCE (offline quiz decision)
**Related:** PRODUCT_SPEC BP-BLUEPRINT-0657 and 0658 (each with its -AC-001); BLUEPRINT.md §23 spans BP-SPAN-1125 and 1127; ADR-005, ADR-006, ADR-007; LB-07, LB-18; siblings BPB-LMS-QUIZ-MODEL, BPB-LMS-OFFLINE-EXPERIENCE, BPB-LMS-ASSIGNMENT-MODEL

---

## User Stories

### US-70.1: Publish an accessible quiz from approved immutable policies
**As a** teacher with a current staff assignment and quiz-publication capability  
**I want to** create a draft quiz, add versioned question types with accessible alternatives, select approved timing, attempt, scoring, accommodation and integrity policies, set the school-local availability window and publish an immutable version to an authorized cohort  
**So that** an inaccessible question, an unapproved timing policy, a stale assignment or an unauthorized cohort can never reach learners

**Priority:** P1  
**Independent test:** Publish a quiz containing an inaccessible question and one using an unapproved timing policy; both fail despite valid draft content and a configured availability date; a complete approved version publishes once to its server-derived cohort  
**Acceptance scenarios:** see ### US-70.1 under Acceptance Criteria

### US-70.2: Take a timed attempt that survives clock changes and disconnections
**As a** learner with a current audience relationship (later profile)  
**I want to** my attempt to be authorized against the exact published version, window, accommodation and remaining allowance, with an authoritative deadline and monotonic local display, durable answers and idempotent submission  
**So that** rolling my device clock back, losing connection or killing the app neither extends my time nor loses my answers, and my result appears only when policy allows

**Priority:** P1  
**Independent test:** Change the device clock backward and disconnect during a timed quiz; the deadline neither pauses nor extends and scores stay unpublished; reconnect at expiry and see one final attempt with preserved answers  
**Acceptance scenarios:** see ### US-70.2 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-BLUEPRINT-0657-001; atomic requirement; BP-BLUEPRINT-0657-AC-001): Quiz publication MUST create an immutable assessment version from approved timing, scoring, attempt and integrity policies for a server-derived cohort. Publication MUST fail for an inaccessible question or an unapproved timing policy even when the draft content is valid and an availability date is set, and MUST fail if the creator assignment or capability, the attempt/scoring/accommodation/integrity rule, the exact local window or the cohort is stale or unauthorized. A complete approved version publishes once and MUST NOT enable an unapproved assessment mode.
- **FR-002** (BP-BLUEPRINT-0658-001; atomic requirement; BP-BLUEPRINT-0658-AC-001): A timed attempt MUST be authorized only for the current learner relationship, the exact published questions, the window, the accommodation and the remaining allowance. The deadline MUST be authoritative on the server with a monotonic local display, so changing the device clock or losing connectivity MUST NOT pause or extend elapsed time. Permitted online and offline answer versions MUST be preserved; submission MUST be idempotent; expiry, duplicate, reconnect and indeterminate outcomes MUST reconcile to the original attempt identity without exposing answer keys or another learner's attempt; scores MUST remain unpublished until the publication policy authorizes them.
- **FR-003** (OWNER-GRANT-001, provisional 2026-12-23; feature 30 FR-072): The staff capabilities `lms.quiz.publish`, `lms.quiz.attempts_read`, `lms.attempt.extend` and `lms.attempt.reconcile` MUST be held only through the one reader of a school capability: a named grant of that capability at that school to a staff member of that school. The teaching assignment check stays beside it. No role, administrator status or claim confers any of them. An impersonated request, another tenant, a sibling school, an ended, revoked or absent grant MUST be refused with the existing not-found answer and no effect. **AS-QG1**: with the named grant and a live assignment, a staff member lists the attempts of a published quiz and grants a reasoned extension through the real routes; each refusal differs from that admission in one fact.
- **FR-003 (second factor, PROVISIONAL 2026-12-31)**: `lms.quiz.publish` needs a second factor (ledger ruling 2026-12-23). The only evidence is the server's own record of this session's step-up, at most 15 minutes old; nothing the client sends counts. A holder without it gets `403 SECURITY.STEP_UP.REQUIRED` and nothing is written; the portal asks for the factor and sends the same request, with the same intent, once more. That refusal releases the Idempotency-Key, and a stale elevation refused earlier by the sign-in policy (`403 MFA_REQUIRED`) is handled the same way, so the retry publishes exactly once. *Verified by:* `backend/src/assessments/lms-quiz-journey.named-grant.route.spec.ts`, `apps/portal/src/components/assessments/lms-quiz/US-70.1.quiz-publication.test.tsx`.
- **FR-003a** (PROVISIONAL, CTO ruling 2026-12-23): The staff list `GET /lms/quizzes` rests on the relationship its API row names and on no capability: a live staff member of the school with a live teaching assignment (feature 31's one definition) is answered the publications of their own assignments there; with none, an empty list. An impersonated session, and a person with no live staff grant at that school and no label the route accepts, is refused.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0657-001`, `BP-BLUEPRINT-0658-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- The quiz records (quiz, policy versions, question versions, attempts, answer entries, receipts) are defined by BPB-LMS-QUIZ-MODEL; this feature owns the journey over them: publication and the timed attempt flow. No online-quiz code exists today (the baseline migration created unused `online_quizzes`, `quiz_questions` and `quiz_attempts` tables, described in feature 71); `backend/src/assessments/` (grade assessments) and `apps/portal/src/pages/assessments/AssessmentsManagement.tsx` supply publication-state and compare-and-set patterns to reuse.
- Existing baseline evidence of reusable patterns, not proof: `assessment-edit-cas.spec.ts`, `assessment-release-edit-race.spec.ts`, `assessment-authorization-race.spec.ts` and `assessment-create-idempotency.spec.ts`.
- The deadline is server-derived from the server-authorized start plus the approved duration and accommodation extension; the client shows a monotonic countdown seeded from server time and re-synced on every response; a client clock is never an input.
- Network loss never pauses time. This is a deliberate fairness trade-off: technical or accommodation recovery is a human-reviewed route (an explicit extension record), never an automatic pause.
- In release 1 the portal is online-only (LB-18) and there is no learner actor: the journey is contract plus tests; nothing here is reachable.
- Scores and explanations are policy-gated: publication of results is a separate operation (grade/result features).
- Backend queries bypass RLS: every query carries tenant, leaf-school, quiz-version and learner predicates.
- Anchor test names that do not exist yet are contract names defined by the Test Coverage Map.

## Edge Cases

- Learner starts at the last second before the availability end: the attempt deadline is the earlier of the policy duration end and the window end unless the accommodation says otherwise; the rule is stated in the policy.
- Daylight-saving or timezone change during a long window: boundaries are school-local with the stored timezone/calendar version; the canonical instants are fixed at publication.
- Accommodation extension granted mid-attempt: recorded as an accommodation record with actor and reason; the deadline moves only by that record.
- Two tabs or devices for one attempt: the server holds one active attempt; the second view is read-only or refused with a clear message.
- Final submit and auto-submit racing at the deadline: one final status wins by server ordering; the other returns the existing outcome.
- Answer save arriving after expiry: not authorized by default; only if the approved policy permits is it kept as a flagged late entry, and it never alters the final status.
- Reconnect after the window closed with unsent answers: the preserved durable answers are used; unsent local-only work is reported as not received.
- Revocation of the learner's relationship mid-attempt: further saves are denied; the attempt becomes invalidated or conflicted per policy with history retained.
- Publication of a quiz whose cohort is empty: refused with a clear reason.
- Disabled operation (profile lists none of these rows): the single registered disabled-operation response (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4) before any domain read; no side effect and no existence leak.

## Success Criteria

- **SC-001**: Every Gherkin scenario has at least one automated test at the anchor named in the Test Coverage Map before merge.
- **SC-002**: In a clock-skew suite (device clock moved back and forward by up to 24 hours across 200 generated runs), the server deadline and final status never change from the unskewed baseline.
- **SC-003**: For kill-and-restart at every save boundary of a 20-question attempt, 100 percent of acknowledged answers are recoverable.
- **SC-004**: Every final-submit replay (any number of retries) yields exactly one final attempt status and one receipt.
- **SC-005**: Zero results, explanations or keys are present in any response before the publication policy authorizes them.
- **SC-006**: Signals `answer_save_gap`, `attempt_deadline_conflict` and `quiz_submission_indeterminate_age` carry opaque identifiers only.

---

## Data Ownership & Isolation

| Rule | Requirement |
|------|-------------|
| **Publication authority** | Creator needs a current staff assignment to the class/offering plus the exact quiz-publication capability; stale authority cannot publish. |
| **Cohort** | Derived by the server from current enrolment/membership at publication; never supplied by the client. |
| **Attempt authorization** | Current learner relationship version, exact published version, window, accommodation version and remaining allowance in the caller's tenant and school. |
| **Cross-learner** | An attempt and its answers are readable only by the owning learner and authorized staff for that class; another learner's attempt id answers 404. |
| **Keys** | Never in any response of this journey; the protected partition is owned by BPB-LMS-QUIZ-MODEL. |
| **Accommodations** | Separate partition; the attempt carries only an opaque approved-version reference. |
| **Cross-scope** | Foreign tenant/school/quiz answers 404. |

---

## Key Entities

- **Quiz publication**: immutable published version, cohort derivation, availability interval and authorizing principal versions.
- **Cohort**: server-derived audience set at publication.
- **Attempt authorization**: decision record (relationship, version, window, accommodation, allowance) at attempt start.
- **Attempt**: identity, server start and deadline, monotonic timing evidence, lifecycle state.
- **Answer entry**: versioned response with sequence and state (from QUIZ-MODEL).
- **Submission receipt**: authoritative instant, local value, source.
- **Accommodation extension record**: reasoned, actor-attributed change to the deadline.
- **Reconciliation record**: outcome of an expiry, duplicate, reconnect or indeterminate case.

---

## API Requirements

Paths below are relative to the global `/api/v1` prefix set in `backend/src/app-setup.ts` (the portal reaches them through the same-origin `/api` BFF of ADR-005).

NestJS, capability-guarded, class-validator DTOs, Swagger decorators, the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) on every mutation (consumed by the existing `IdempotencyInterceptor`, Postgres `idempotency_keys`, 24 h dedup horizon; the attempt identity and the `(attempt_id, question_id, sequence)` uniqueness are the database backstops), disabled operations deny at the server. Lists paginate by keyset (default 25, max 100).

| Method | Path | Purpose | Notes |
|--------|------|---------|-------|
| `GET` | `/lms/quizzes?after=&limit=` | Staff list of quizzes for the caller's assigned offerings | Tenant + leaf + assignment predicate; status only, no questions or keys |
| `GET` | `/lms/quizzes/:id/attempts?after=&limit=` | Staff list of attempts for one published version | Authorized staff for that class only; state, timing and reconciliation status; no answers unless the grading capability is held |
| `POST` | `/lms/quizzes/:id/publish` | Publish an immutable version to the derived cohort | 422 `QUIZ_NOT_PUBLISHABLE` with every failing reason (accessibility, policy, window, authority, cohort); idempotent; compare-and-set on base version. |
| `POST` | `/lms/quizzes/:id/attempts/start` | Authorize and start an attempt | Returns attempt id, server start, deadline and questions for that version only; no keys; 403/404 per relationship and allowance. |
| `PUT` | `/lms/attempts/:id/answers/:questionId` | Save an answer | Sequence-checked; idempotent; allowed until the authoritative deadline (late handling per policy). |
| `POST` | `/lms/attempts/:id/submit` | Submit | Idempotent; returns the existing outcome on replay; indeterminate outcomes return an explicit pending state. |
| `GET` | `/lms/attempts/:id` | State and time (also the reconnect/heartbeat read) | Returns server time, deadline and final status; results only when the publication policy allows. The client calls it on reconnect and at most once per 30 s while the attempt screen is open (the "heartbeat" in Failure Modes); there is no separate heartbeat endpoint. |
| `POST` | `/lms/attempts/:id/extensions` | Accommodation extension | Authorized staff; reasoned and attributed; moves the deadline only by this record. |
| `POST` | `/lms/attempts/:id/reconcile` | Reconcile an expired or indeterminate attempt | Staff or system; preserves answers and original identity. |

Error codes, registered in the `ErrorCode` enum (`backend/src/common/errors/error-codes.ts`, `DOMAIN.CATEGORY.SPECIFIC`) before use: `LMS.QUIZ.NOT_PUBLISHABLE` (422, with every failing reason class), `LMS.ATTEMPT.NOT_AUTHORIZED` (403/404), `LMS.ATTEMPT.EXPIRED` (409), `LMS.ATTEMPT.ALREADY_FINAL` (409 returning the existing outcome), `LMS.ATTEMPT.SEQUENCE_GAP` (409). Rate limits: every route inherits the `AppThrottlerGuard` per-user defaults in `backend/src/app.module.ts` (5 per 1 s, 30 per 10 s, 120 per 60 s; provisional until LB-34); answer saves additionally at most 60 per 60 s per attempt, submit and reconcile at most 10 per 60 s per attempt, publish at most 10 per 60 s per principal. An answer entry body is at most 16 KiB and a publish request at most 256 KiB (class-validator plus the body-size limit), and response bodies never include keys or other learners' data. A throttled save returns `429` with `Retry-After`; the client keeps the answer locally in the open page and retries, and the deadline is not extended by throttling.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI v7): quiz publication appears in the assessments management area (`AssessmentsManagement`); the learner attempt screen is specified as contract for a later profile. No native screen is declared.

- **Publish dialog:** shows each readiness check (accessibility, policy, window, authority, cohort) as pass/fail with the exact reason; Publish enabled only when all pass; a confirmation names the cohort size and window in school-local time.
- **Attempt screen (later profile):** persistent countdown driven by a server-seeded monotonic timer with polite announcements at policy-defined intervals; a "saved up to question N" indicator; clear pending state for an unconfirmed submit ("do not submit again").
- **States:** loading, empty ("No quizzes available."), error alerts, denied without existence leak; offline: "This quiz needs a connection" before start; mid-attempt disconnect shows that the timer keeps running.
- **Accessibility:** WCAG 2.2 AA; every control keyboard and switch reachable including timer, save and submit; screen-reader announcements for time; large-text reflow; an accessible accommodation request route; no color-only urgency.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Tables are defined by BPB-LMS-QUIZ-MODEL; this feature adds the journey records. Migrations in `supabase/migrations/`, reversible, RLS enabled, `tenant_id` and `organization_id` on every table.

| Table | Key columns and rules |
|-------|----------------------|
| `lms_quiz_publications` | quiz version, cohort snapshot id, availability interval (local, tz/calendar version, instants), authorizing principal and assignment versions, immutable. |
| `lms_quiz_cohort_members` | derived members at publication; append-only. |
| `lms_attempt_authorizations` | attempt id, relationship version, accommodation version, allowance remaining at start, decision time. |
| `lms_attempt_timing` | server start, server deadline, accommodation extension refs, monotonic evidence samples (bounded). |
| `lms_attempt_extensions` | reasoned, attributed deadline changes. |
| `lms_attempt_reconciliations` | outcome of expiry/duplicate/reconnect/indeterminate cases with original attempt id. |

Attempt and answer tables come from QUIZ-MODEL. Results and publication live in the result aggregate. Generic timestamps are never authority for deadline or availability.

---

## Security, Privacy & Offline

- **Threats:** client clock manipulation; extending time by disconnecting; answer loss and tampering; duplicate or forged final submits; publishing to the wrong cohort; stale staff publishing; answer-key and other-learner data leakage; result disclosure before policy; misconduct accusation from network delay.
- **PII classes:** learner answers, timing and device-independent timing evidence, accommodation references, results.
- **Audit events:** quiz published; attempt authorized/started/submitted/expired; extensions granted; reconciliations; denials without payloads.
- **Signals and recovery:** `answer_save_gap`, `attempt_deadline_conflict`, `quiz_submission_indeterminate_age`; recovery: recover the last durable answers, reconcile the exact attempt and route explicit technical or accommodation review without silently pausing or extending timing.
- **Offline:** online-only in release 1 (LB-18). The journey never starts an attempt offline; any later offline portion needs the separate proof of BPB-LMS-OFFLINE-EXPERIENCE and keeps the authoritative deadline running; the client capture time is evidence, never authority.
- **Fairness:** network delay is never converted to misconduct; the system records timing evidence, and a human decides.

---

## Non-Functional Requirements

- **Performance:** no numeric latency, bundle, memory or battery budget is approved yet (OWNER-UX-001 question 1: thresholds are frozen from measurement, not set in advance). This feature supplies the measurement cases and records the numbers it obtains on the named low-end Android phone (new, at most 3 GB RAM, current Chrome) and on a constrained mobile profile no better than Lighthouse "Slow 4G" (about 1.6 Mbps, 150 ms round trip); any threshold it proposes is a versioned profile value, not a constant in code.
- **Scale and bounds:** every list endpoint paginates with a hard maximum of 100 per page; no unbounded result set; page tokens are opaque and tenant-scoped. Per-school record volumes are measured in the first school, not assumed here.
- **Availability and RPO/RTO:** no new availability promise. Effectful mutations use durable idempotent intents so a retry after a lost response reconciles to the original outcome; the recovery point for committed records follows the platform backup contract and states no tighter figure than the platform evidences. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent.
- **Localisation:** English only in release 1 (OWNER-UX-001); text is externalised so later locales need no code change; dates are school-local with the stored timezone/calendar version; no currency is involved.
- **Accessibility:** WCAG 2.2 AA on every enabled screen; keyboard and screen-reader operable; touch targets at least 48 x 48 CSS px (UX_SPEC section 7); text alternatives and captions where media exist.
- **Data retention:** no retention period is invented here. Retention, legal hold and deletion plans come from the counsel-approved matrix (LB-08); this feature only requires that purge executes an approved plan, honors holds and reports completed and excepted copy outcomes.
- **Feature-specific:** answer saves are single small requests that must complete or be safely retried on the constrained profile; the timer must not drift visibly on the named low-end phone (monotonic source, re-synced on each response); the attempt screen must stay within the memory threshold frozen from measurement; no polling faster than the profile permits (durable events per ADR-003 only when enabled).

---

## Observability & Operations

- **Logging:** structured, redacted logs; identifiers are opaque UUIDs; no learner content, answers, names, tokens, capability URLs or provider secrets are logged. Authorization denials are logged without protected identifiers or payloads (CLAUDE.md rule 8).
- **Audit:** every protected mutation writes its audit fact in the same transaction (`BP-AUDIT-ATOMICITY-001`); audit rows are append-only with UPDATE/DELETE revoked.
- **Signals:** the production signals named below are emitted by the server with tenant-safe, low-cardinality dimensions only; each has a named owner and threshold in the runbook before activation (thresholds are profile values, not invented here).
- **Runbook entries:** one entry per signal giving detection, containment, the authorized correction path and the user-visible state; support staff read opaque ids and states only and never see protected evidence without the separate capability.
- **Kill switch:** release admission (ADR-007) disables the operation at the server; the runbook states how to restrict the tenant without deleting records.
- **Metrics:** `answer_save_gap` (acknowledged versus expected sequence gaps), `attempt_deadline_conflict`, `quiz_submission_indeterminate_age` (age of the oldest unreconciled submit), publication refusal counts by reason, clock-offset samples (server minus client, as aggregate only).
- **Alerts:** an indeterminate submission older than the profile threshold pages the on-call and notifies the teacher role (OPEN until the profile sets it; recommended default 15 minutes after the attempt deadline); `attempt_deadline_conflict` >= 3 for one quiz version within 1 hour raises a ticket; any non-zero count of responses carrying a key, explanation or result before the publication policy opens pages (must be impossible by construction).
- **Privacy:** no answers, names or content in metrics.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behavior | Reconciliation and recovery |
|---|---|---|---|
| Device clock changed | server time on every response | countdown re-syncs; deadline unchanged | none needed; clock offset recorded as aggregate |
| Connection lost mid-attempt | missed heartbeats and saves | "Reconnecting; your time keeps running" | on reconnect, durable answers restored; final status by server deadline |
| App killed or crashed | server attempt state | resume with saved answers | last acknowledged entries restored |
| Final submit response lost | idempotent replay | pending state, "do not submit again" | resend returns the existing outcome |
| Duplicate or racing submit and auto-submit | server ordering | one final status | other request returns the existing outcome |
| Answer save gap | sequence check | "saved up to question N" | client resends missing sequences; entries preserved |
| Relationship revoked mid-attempt | relationship check on saves | further saves denied | attempt invalidated or conflicted with history; staff review |
| Accommodation needed after a technical fault | teacher or support request | extension appears only after approval | reasoned extension record moves the deadline |
| Publication race | base-version mismatch | 409 | reload; one version publishes |
| Partial write | transaction rollback | no half-state | audit in the same transaction |

---

## Rollout, Migration & Feature Flags

- **Release-profile gating:** nothing here is reachable until an approved release profile lists the operation and the ADR-007 catalogue assigns its `catalogue_operation_id` (none exists today). In `FIRST_SCHOOL_PORTAL_V1` the rows are not listed, so the routes are absent or deny at the server and the portal shows no navigation to them.
- **Migrations:** expand/contract only. Step 1 adds new tables and nullable columns (expand); step 2 dual-reads old and new on a non-enabled path; step 3 backfills with a resumable, idempotent job that reports counts; step 4 switches the enabled path; step 5 drops legacy columns in a later release after a recorded zero-read period (contract). Every migration has a tested down-path or a documented forward-only reason, and RLS is enabled on every new table.
- **Data import:** no import from an external LMS is in scope; the first school's existing records enter by the typed/pasted route the owner chose (OWNER-FILE-001), not by file upload.
- **Rollback:** removing the operation from the release profile restores the previous behavior; data written under the new tables is retained (never dropped on rollback); mixed-version rollout is proved in the D5 acceptance (old and new readers over the same rows).
- **Feature-specific order:** (1) ship the clock-skew, kill-restart, replay and gating suites; (2) add the journey tables; (3) enable publication for a test profile; (4) enable attempts for a test cohort with a human-reviewed recovery route; (5) learner access only in a later release profile. Rollback: remove the operation from the profile; in-flight attempts are finalized by the server deadline and remain recoverable.

---

## Dependencies, Risks & Open Questions

- **Upstream:** BPB-LMS-QUIZ-MODEL, BPA-ACADEMIC-PUBLICATION, BPA-DURABLE-PROCESS, BPA-LEARNER-MEMBERSHIP.
- **Downstream:** BPB-LMS-OFFLINE-EXPERIENCE (offline quiz decision), BPB-LMS-ANALYTICS-RECOGNITION, grade-publication features.
- **Owner decisions:** LB-07 (timing, attempt, accommodation and integrity policy), LB-18 (online-only), OWNER-UX-001 (device, accessibility).
- **Risks:** (1) Strict "time never pauses" can disadvantage learners on poor networks; mitigated by the human-reviewed extension route and clear UI. (2) Server load at deadlines; mitigated by small idempotent saves and measured limits. (3) Policy ambiguity (inclusive/exclusive windows); mitigated by refusing ambiguous windows at publication.
- **Open questions:** (OPEN, decision ids `LB-07` and `DECISION::BP-BLUEPRINT-0657-001`) approved policy values and the accommodation process; (OPEN, decision ids `LB-07` and `DECISION::BP-BLUEPRINT-0658-001`) whether a post-deadline answer save may be kept as flagged late evidence; the default is that no post-deadline save is authorized and none ever changes the final attempt status.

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
- **O-70-2** (DECIDED). May a post-deadline answer save be kept as flagged late evidence? **Decided value:** No: no post-deadline save is authorised and none changes the final attempt status.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

- **Test pyramid.** Unit (Jest) at the D2 policy-input boundary (`backend/src/common/graph-lms-quiz-journey-policy-helper.spec.ts`) and the D3 server primitives (the existing LMS/domain specs named in the Test Coverage Map); integration against real PostgreSQL through the canonical backend runner (RLS, CHECK constraints, unique keys, append-only revokes are proved at SQL level, not mocked); contract tests for the OpenAPI document and the generated TypeScript and Dart projections; portal component tests (Vitest) for the named pages where the journey has a screen; end-to-end (Playwright) only for enabled journeys, so release 1 has a disabled-state check, not a journey; device (Flutter integration) is not declared by this feature's tasks; load/performance cases are measurement cases on the named low-end phone and constrained profile (thresholds frozen from measurement); security cases cover IDOR, cross-tenant and cross-school access, capability-denied, replay and stale-version.
- **Anchor discipline.** D1 is `SPEC-CASE requirement-trace`; D2 anchors live in the policy-helper spec; D3 anchors extend existing specs under a top-level `BPB-LMS-QUIZ-JOURNEY D3 server primitives` describe; D4 anchors prove the joined journey; D5 anchors live in `backend/src/common/graph-lms-quiz-journey-acceptance.spec.ts` and cover adverse cases, mutation and mixed-version recovery. A case is never skipped, todo, duplicated or substituted.
- **Mutation proof.** For each clause, revert the guarded behavior, watch the named anchor fail, restore, watch it pass (INV-VERIFY); record the proof in the round entry.
- **Coverage and static gates.** Backend coverage gate 99/99/99/81 (lines/statements/functions/branches); `tsc` build gate (ts-jest is transpile-only, so type errors are caught only by the gate); lint zero; god-file caps (services 200, controllers 150, portal 300, specs exempt); semgrep invariants ratchet (`.semgrep-baseline` may not grow); `openapi-freshness` (regenerate `backend/openapi.json` with `npm run swagger:export`).
- **Canonical battery.** `docker info` first (a dead daemon gives a false green), then `node scripts/canonical-backend-verification.mjs run`, then `check` immediately before reporting; `bash scripts/ci-local-gates.sh` for the fast mirror; portal `pnpm --filter @brightpath/portal test`.
- **Feature-specific cases.** Clock-skew simulation (device clock moved back and forward); kill/restart during an answer-save sequence; disconnect at the deadline; duplicate final-submit; late arrival after auto-submit; a result-gating test (score and explanation hidden until policy releases them); an accessibility run with screen reader, keyboard-only and large text on the timed screens.

---

## DevSecOps & Supply Chain

- **STRIDE per operation.**

| Threat | Operation | Mitigation |
|---|---|---|
| Spoofing | start, save, submit | attempt authorized for the exact learner relationship and published version; attempt id server-allocated |
| Tampering | clock, saves | server deadline authoritative; monotonic display only; versioned answer entries with sequence |
| Repudiation | submit, auto-submit, expire | receipt with instant and source; explicit lifecycle states and provenance |
| Information disclosure | questions, results | only authorized questions served; keys and explanations gated by publication policy |
| Denial of service | save, submit | save-rate bounds per attempt, idempotent submit, payload size bounds |
| Elevation of privilege | extend time, publish results | extension only through the accommodation record; scoring and publication are separate capabilities |

- **OWASP API Top 10 (2023) mapping.** API1 object-level authorization: explicit tenant, school and resource predicates plus 404-not-403; API2 broken authentication: ADR-005 BFF session, no browser provider token; API3 object property level: DTO allowlists and response projections that omit protected partitions; API4 resource consumption: pagination at most 100, body-size bounds, rate limits per principal; API5 function-level authorization: one catalogue operation per effect (ADR-007); API6 sensitive business flows: idempotent intents and race tests; API7 SSRF: no server-side fetch of user-supplied URLs; API8 misconfiguration: Helmet headers, no wildcard CORS; API9 inventory: OpenAPI regenerated and diffed; API10 unsafe consumption: provider callbacks authenticated and reconciled.
- **Feature-specific.** API1: an attempt id never grants access to another learner's attempt; API6: the submit flow is the sensitive flow (idempotent, deadline-checked).
- **SAST/DAST.** Add the feature's invariants to `.claude/semgrep/brightpath-invariants.yml` (not to one-off scripts) and keep the ratchet non-increasing; the authenticated DAST profile covers the enabled routes only, and disabled routes are asserted to deny.
- **Rules to add.** Flag use of `Date.now()` from a client value in a deadline decision, flag any serializer that includes `answer_key`/`rubric` fields in learner DTOs, and flag mutable single-JSON answer documents.
- **Secrets.** None in code, tests or fixtures; provider and signing material live only in the matching environment secret store with per-environment keys and rotation; test doubles use synthetic values; the Supabase service role never reaches a client.
- **Dependencies.** This feature adds no new runtime dependency by design. Any proposed addition needs licence, maintenance and CVE review, a lockfile change in the same PR and an SBOM entry (once feature 80, BPB-SECURITY-KEYS-SUPPLY-CHAIN, delivers the SBOM generator; none exists in `scripts/` or `.github/workflows/` today, only `scripts/check-production-licenses.mjs`); the signed-release workflow (ADR-007) includes the change.
- **Least privilege.** The backend uses `service_role`, so authorization is code-level; worker principals (retention, reconciliation) receive only their own capability; no operator routine access to school content.

---

## Code Quality & Consistency

- **Layering.** controller (validation, guards, no logic) -> service (orchestration, transactions) -> helper/guard (pure rules, one concern per file). DTOs use class-validator with explicit allowlists and bounds; errors use the registered error envelope and typed codes (see BPB-API-DTO-ERRORS); no ad-hoc error strings.
- **Reuse before new code.** Extend the existing modules named in this spec and in the Test Coverage Map rather than adding parallel ones; reuse the durable-intent and idempotency primitive (BPA-DURABLE-PROCESS), the capability guards (BPA-PRINCIPAL-CAPABILITIES) and the audit writer (`BP-AUDIT-WRITE-001`).
- **Naming.** Files follow `<domain>-<thing>.<role>.ts` (`.service`, `.controller`, `.helper`, `-guard`, `.dto`); specs sit beside their subjects; graph-owned files for this feature are `backend/src/common/graph-lms-quiz-journey-policy-helper.ts` with its `.spec.ts` (D2) and `backend/src/common/graph-lms-quiz-journey-acceptance.spec.ts` (D5); all three are new files created inside the tasks' declared write paths.
- **File-size caps.** Backend services at most 200 lines, controllers at most 150, portal source at most 300, Flutter lib at most 200; over the cap means extracting a new `-helper.ts`/`-guard.ts` (uncapped), never growing the file (the `god-files-guard` hook enforces it).
- **Generated code.** Never hand-edit `apps/portal/src/integrations/supabase/types.ts`, `client.ts`, `supabase/config.toml` or generated OpenAPI clients; regenerate only through the pinned scripts and review the whole diff.
- **Consistency with siblings.** The sibling LMS features share one transition engine, one anchor-validation helper and one capability-profile guard; this feature uses them instead of re-implementing.
- **Reuse.** Build on the `assessments` module for publication state and the shared transition engine; keep attempt state transitions in one helper; the quiz model features own the question schema.

---

## UX Content, Design System & Accessibility

- **Design system.** MUI v7 only on web: theme tokens for colour, spacing and typography, `sx`/`styled()` for styling, no Tailwind in new code; native uses Material 3 / Cupertino and is not declared by this feature.
- **Information architecture.** LMS screens live under the portal's role-scoped areas; navigation entries render only when the server returns the capability; a disabled operation has no entry and a direct URL shows a neutral "not available" state.
- **Copy and microcopy.** Plain language; every error says what happened and what to do next, never blames the user, never echoes submitted content and never confirms that a hidden object exists. English only in release 1 (OWNER-UX-001); strings are externalised for later locales; no hard-coded date formats (school-local dates and times with the school's timezone).
- **Localisation and RTL readiness.** Logical CSS properties (`marginInlineStart`), no text baked into images, expansion room for longer translations, bidirectional text isolated in user content.
- **Responsive and low bandwidth.** Mobile-first layouts, no layout shift on the named low-end phone, content-hashed long-cache assets (no service worker business caching in release 1), media opt-in with a data-cost note, no auto-playing media.
- **WCAG 2.2 AA checks and how they are tested.** Keyboard-only walkthrough of each enabled screen; screen-reader names and roles via component tests (`getByRole`) and the existing `apps/portal/e2e/accessibility.spec.ts` pattern for enabled routes; contrast against theme tokens; touch targets at least 48 x 48 CSS px (UX_SPEC section 7); focus management after dialogs; error summaries with programmatic focus; no timing traps (an authoritative timer always has an accessible announcement and an accommodation route).
- **Copy examples.** "Time left: 12 minutes (the timer keeps running if you lose connection)." "Your answers are saved up to question 7. Reconnect to save the rest." "Your submission could not be confirmed. We are checking; do not submit again." Time announcements are polite and not repeated every second.

---

## Compliance & Data Governance

- **Data classes and minimisation.** Collect only what each operation needs; the classes touched are listed in Security, Privacy & Offline. Learner records are education records of children and receive the strictest handling; analytics and telemetry are minimised, bounded and never carry content.
- **Lawful basis and consent.** The school is the controller and BrightPath the processor for school content; lawful basis, consent and notice wording are counsel decisions under LB-08. This spec claims none; features that need consent (recording, SMS, guardian access) stay disabled until it is recorded.
- **Retention and deletion.** No retention period is invented here. Deletion and purge execute an approved plan (LB-08), honor legal holds, keep immutable evidence the plan requires, and report completed and excepted copy outcomes; backups age out under the platform backup contract.
- **Subject access, correction and export.** Release 1 handles rights requests manually through the school (`BP-RIGHTS-*` rows are list B, handled by runbook); this feature keeps its records addressable by subject through opaque ids so a later rights operation can find them.
- **Cross-border transfer.** None is claimed. The first school's country is the only supported country (`BP-COUNTRY-PROFILE-EVIDENCE-001`); hosting and subprocessors (Vercel, Supabase, Resend) are listed in the LB-08 matrix; any provider listed in this spec as a candidate is not a subprocessor until enabled.
- **Processor obligations.** Subprocessor changes go through the LB-08 register; provider credentials are custodied per environment; the incident runbook names the notification route.
- **Audit trail.** Append-only audit facts with actor, authority, reason and authoritative time for every protected mutation; denials are logged without protected identifiers; audit export stays disabled in release 1 (`BP-AUDIT-EXPORT-001` is list C).
- **Feature data classes.** Learner answers and timing (education records), accommodation records (sensitive), results. Accommodation evidence stays in its own partition; time-spent is not used for misconduct inference.

---

## Documentation & Support

- **API documentation.** Swagger decorators on every endpoint with error codes and examples that contain no real data; `backend/openapi.json` regenerated; the TypeScript and Dart projections regenerated through the pinned scripts.
- **Living references.** Update `docs/architecture/ROUTE_CLASSIFICATION.md` (routes and surface ownership), `docs/architecture/RBAC.md` (capabilities introduced), `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` (any new clause, written before or with its fix) and `scripts/masterpiece/state.json` (round record with `spec_clauses`).
- **Guides.** Teacher/administrator guides for the enabled screens are written only when a profile enables them; release 1 ships none for this feature and states "not available in this release".
- **Runbooks.** One entry per production signal listed in Observability & Operations, including the non-recall boundary for delivered bytes and the manual route when a provider or store is unavailable.
- **Release notes and training.** Dated release-note entries per manifest revision state exactly what is and is not enabled; staff training material is deferred to the enabling profile.
- **Support routes.** Support reads opaque ids and states only; escalation to the owner role for safeguarding or legal matters follows the incident runbook (LB-08).
- **Feature docs.** Learner help for timing and reconnection, teacher guide for technical and accommodation review, runbook for answer-save gaps and deadline conflicts.

---

## Blueprint Reconciliation

BLUEPRINT.md section 23.3 (Quiz Workflow: Creation and Taking Quiz, L6421-6456) holds the two spans behind this feature. They are reconciled as the two ACCEPTED candidates below (`BLUEPRINT_RECONCILIATION.json`, both NORMATIVE, `owner_decision` null). The quiz and attempt records are reconciled in feature 71. Canonical Blueprint admission (`INV-VERIFY-056`) is still pending, so nothing here is canonically admitted.

The spans are already consistent with PRODUCT_SPEC: step 5 of span 1125 publishes "an immutable assessment version", and step 2 of span 1127 says losing connectivity "never pauses elapsed time". The conflicts below are therefore between those statements and the live baseline schema and code, other Blueprint passages, and the release profile.

| Candidate | Reviewed outcome | Blueprint spans | Disposition | Requirement in this feature |
|---|---|---|---|---|
| BP-CAND-0657 | Publish accessible quizzes from approved immutable timing, scoring, attempt and integrity policies. | BP-SPAN-1125 (BLUEPRINT.md L6425-6432, 23.3 LMS Workflows / Quiz Workflow) | ACCEPTED | `BP-BLUEPRINT-0657-001` |
| BP-CAND-0658 | Run authorized timed attempts with monotonic display, durable answers and explicit reconciliation. | BP-SPAN-1127 (BLUEPRINT.md L6435-6446, 23.3 LMS Workflows / Quiz Workflow) | ACCEPTED | `BP-BLUEPRINT-0658-001` |

### Contradictions and resolutions

| # | BLUEPRINT.md statement / PRODUCT_SPEC position | Conflict with | Resolution | Status |
|---|---|---|---|---|
| 1 | Span 1125 step 5: "Publishes an immutable assessment version to an authorized cohort". | The existing assessments module (`backend/src/assessments/`) publishes a mutable grade-assessment record (`assessments.is_published`, `status`, `workflow_status`), and the unused baseline `online_quizzes.is_published` is a Boolean. | Publication creates an immutable version; the existing compare-and-set and idempotency patterns are reused, the mutable status columns are not. | RESOLVED (design); implementation pending D3 |
| 2 | Span 1127 step 2: an authoritative deadline and monotonic local display; changing the device clock or losing connectivity never pauses elapsed time. | Live baseline `quiz_attempts` has `started_at` and a client-reportable `time_spent_seconds` but no server deadline or monotonic evidence. | Server-derived deadline from the authorized start; monotonic countdown re-synced on each response; the client clock is never an input. | RESOLVED (design); implementation pending D3 |
| 3 | Span 1127 step 4: progress is retained "according to the approved online/offline policy". | LB-18: the first-school portal is online-only and saves nothing locally; offline quiz delivery needs separate proof (feature 69). | Release 1 retains progress server-side only; offline retention requires the BPB-LMS-OFFLINE-EXPERIENCE proof receipts. | RESOLVED (release 1) |
| 4 | Span 1127 step 6: auto-gradable components may be computed immediately, but a score is shown only when the publication policy authorizes it. | Live `quiz_attempts` stores `score`, `percentage` and `passed` on the attempt row and `online_quizzes.show_correct_answers` is a Boolean. | Computation may occur but the result is a separate aggregate and display is policy-gated (also BP-BLUEPRINT-0646-001, owned by feature 71). | RESOLVED (design); implementation pending D3 |
| 5 | Span 1127 step 5: submission is idempotent and expiry, duplicate, reconnect and indeterminate outcomes have a status/recovery path. | Live `quiz_attempts` has no idempotency key and `attempt_number` is caller-settable; the span does not name the states. | Lifecycle states and attempt allocation are defined in feature 71 (0648, 0649); the reconciliation behavior and records are specified here. | RESOLVED (design); implementation pending D3 |
| 6 | Span 1125 step 3: "Selects an approved timing, attempt, scoring, accommodation and integrity policy". | No approved policy values exist; the school supplies them under LB-07. | The code enforces "approved" and invents no value (no default duration, allowance or threshold). | OPEN: school policy values, decision ids `LB-07` and `DECISION::BP-BLUEPRINT-0657-001` |
| 7 | Span 1125 step 2: versioned question types with accessible alternatives. | Live `quiz_questions` has no accessibility-variant field. | Question records and variants are feature 71; this feature only refuses to publish a question without its alternative. | RESOLVED (scope) |
| 8 | Quizzes in the first school. | FIRST_SCHOOL_PORTAL_V1 is staff-only, online-only and lists none of these rows. | Dormant in release 1; the server denies. | RESOLVED (recorded) |

---

## Acceptance Criteria (Gherkin)

### US-70.1 — Publish an accessible quiz from approved immutable policies

#### Scenario: Publish an inaccessible question or an unapproved timing policy (BP-BLUEPRINT-0657-AC-001; BP-BLUEPRINT-0657-001)
*   **Given** a draft quiz has valid questions and a configured availability date, but question 4 has no accessible alternative and the selected timing policy is not approved
*   **When** I request publication
*   **Then** publication fails with the inaccessible question and the unapproved policy named
*   **And** a stale creator assignment, a stale attempt/scoring/accommodation/integrity rule, an ambiguous local window or an unauthorized cohort also refuses publication
*   **And** no learner attempt is allocated by the failed request

#### Scenario: Publish a complete approved version once (BP-BLUEPRINT-0657-AC-001, continued)
*   **Given** every question has an accessible alternative, every policy is approved and current, and the local window has explicit boundaries
*   **When** I publish and then repeat the request after a lost response
*   **Then** one immutable version is published to the server-derived cohort and the replay returns the same version
*   **And** no unapproved assessment mode (for example proctoring or offline delivery) is enabled by publication

---

### US-70.2 — Take a timed attempt that survives clock changes and disconnections

#### Scenario: Roll the device clock backward and disconnect during a timed quiz (BP-BLUEPRINT-0658-AC-001; BP-BLUEPRINT-0658-001)
*   **Given** I have an authorized attempt with server deadline D and I have answered three questions
*   **When** I set my device clock back one hour and lose my connection until after D
*   **Then** the deadline does not pause or extend and my local display uses monotonic time
*   **And** my durable answers are preserved and my score and explanations stay unpublished until the policy permits
*   **And** on reconnect the attempt reconciles to its original identity and a final status (submitted, auto-submitted or expired)

#### Scenario: Authorization, duplicate and indeterminate outcomes (BP-BLUEPRINT-0658-AC-001, continued)
*   **Given** a learner whose relationship was revoked, a learner with no remaining allowance, and a learner who resends the final submit
*   **When** each requests an attempt or resubmits
*   **Then** the revoked learner and the exhausted learner are denied, and the resend returns the existing outcome with one final attempt
*   **And** an indeterminate submission shows an explicit pending state and reconciles without creating a second attempt
*   **And** no answer key and no other learner's attempt is exposed in any response

#### Scenario: An attempt is authorized only for the exact version, window, accommodation and allowance (BP-BLUEPRINT-0658-AC-001, continued)
*   **Given** a published quiz version with a window, an accommodation record for one learner and an allowance of two attempts
*   **When** a learner requests an attempt before the window opens, after it closes, for a question set that is not the published version, or after the allowance is used
*   **Then** each request is denied without allocating an attempt
*   **And** a learner with a current relationship, an open window and remaining allowance is authorized for exactly the published questions with the accommodated deadline

---

## Test Coverage Map

One row per `ac_map` entry of every graph task; the same rows are in `features/anchors/BPB-LMS-QUIZ-JOURNEY.json`. A case named here that does not exist yet is the contract name the implementer creates (describe + test title); it is not a claim that the case exists today. New files: `backend/src/common/graph-lms-quiz-journey-policy-helper.spec.ts` (D2) and `backend/src/common/graph-lms-quiz-journey-acceptance.spec.ts` (D5) in declared write paths, and `apps/portal/src/pages/assessments/AssessmentsManagement.test.tsx` (D4, listed under `new_paths`).

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| Publish an inaccessible question or an unapproved timing policy | PRODUCT-D1-BPB-LMS-QUIZ-JOURNEY | BP-BLUEPRINT-0657-001 | BP-BLUEPRINT-0657-AC-001 | `SPEC-CASE requirement-trace` |
| Roll the device clock backward and disconnect during a timed quiz | PRODUCT-D1-BPB-LMS-QUIZ-JOURNEY | BP-BLUEPRINT-0658-001 | BP-BLUEPRINT-0658-AC-001 | `SPEC-CASE requirement-trace` |
| Publish an inaccessible question or an unapproved timing policy | PRODUCT-D2-BPB-LMS-QUIZ-JOURNEY | BP-BLUEPRINT-0657-001 | BP-BLUEPRINT-0657-AC-001 | `JEST-CASE backend/src/common/graph-lms-quiz-journey-policy-helper.spec.ts::graph-lms-quiz-journey policy helper BP-BLUEPRINT-0657-AC-001: Publish an inaccessible question or an unapproved timing policy` |
| Roll the device clock backward and disconnect during a timed quiz | PRODUCT-D2-BPB-LMS-QUIZ-JOURNEY | BP-BLUEPRINT-0658-001 | BP-BLUEPRINT-0658-AC-001 | `JEST-CASE backend/src/common/graph-lms-quiz-journey-policy-helper.spec.ts::graph-lms-quiz-journey policy helper BP-BLUEPRINT-0658-AC-001: Roll the device clock backward and disconnect during a timed quiz` |
| Publish an inaccessible question or an unapproved timing policy | PRODUCT-D3-BPB-LMS-QUIZ-JOURNEY | BP-BLUEPRINT-0657-001 | BP-BLUEPRINT-0657-AC-001 | `JEST-CASE backend/src/assessments/assessments.service.spec.ts::BPB-LMS-QUIZ-JOURNEY D3 server primitives BP-BLUEPRINT-0657-AC-001: Publish an inaccessible question or an unapproved timing policy` |
| Roll the device clock backward and disconnect during a timed quiz | PRODUCT-D3-BPB-LMS-QUIZ-JOURNEY | BP-BLUEPRINT-0658-001 | BP-BLUEPRINT-0658-AC-001 | `JEST-CASE backend/src/assessments/assessment-authorization-race.spec.ts::BPB-LMS-QUIZ-JOURNEY D3 server primitives BP-BLUEPRINT-0658-AC-001: Roll the device clock backward and disconnect during a timed quiz` |
| Publish an inaccessible question or an unapproved timing policy | PRODUCT-D4-BPB-LMS-QUIZ-JOURNEY | BP-BLUEPRINT-0657-001 | BP-BLUEPRINT-0657-AC-001 | `VITEST-CASE apps/portal/src/pages/assessments/AssessmentsManagement.test.tsx::BPB-LMS-QUIZ-JOURNEY D4 joined journey BP-BLUEPRINT-0657-AC-001: Publish an inaccessible question or an unapproved timing policy` |
| Roll the device clock backward and disconnect during a timed quiz | PRODUCT-D4-BPB-LMS-QUIZ-JOURNEY | BP-BLUEPRINT-0658-001 | BP-BLUEPRINT-0658-AC-001 | `JEST-CASE backend/src/assessments/assessments.controller.spec.ts::BPB-LMS-QUIZ-JOURNEY D4 joined journey BP-BLUEPRINT-0658-AC-001: Roll the device clock backward and disconnect during a timed quiz` |
| Publish an inaccessible question or an unapproved timing policy | PRODUCT-D5-BPB-LMS-QUIZ-JOURNEY | BP-BLUEPRINT-0657-001 | BP-BLUEPRINT-0657-AC-001 | `JEST-CASE backend/src/common/graph-lms-quiz-journey-acceptance.spec.ts::graph-lms-quiz-journey acceptance BP-BLUEPRINT-0657-AC-001: Publish an inaccessible question or an unapproved timing policy` |
| Roll the device clock backward and disconnect during a timed quiz | PRODUCT-D5-BPB-LMS-QUIZ-JOURNEY | BP-BLUEPRINT-0658-001 | BP-BLUEPRINT-0658-AC-001 | `JEST-CASE backend/src/common/graph-lms-quiz-journey-acceptance.spec.ts::graph-lms-quiz-journey acceptance BP-BLUEPRINT-0658-AC-001: Roll the device clock backward and disconnect during a timed quiz` |

Anchor sufficiency rule: one anchor proves one AC in full. Where an AC has several sentences, the named test asserts every sentence through the Gherkin scenarios that cite it (including the "continued" scenarios); a test that proves only one half does not satisfy the anchor. Existing specs named in D3/D4 anchors are baseline patterns only, and every anchored case is created or extended with its contract title.

---

## Agent implementation request

Copy when asking the implementing agent to build this feature (`@` this file):

```text
Implement Feature 70 (BPB-LMS-QUIZ-JOURNEY) from @features/feature-70-lms-quiz-journey.md on branch `feature/70-lms-quiz-journey`.

Build the publication readiness checker as a pure helper (one function per check: accessibility, policy approval, window, authority, cohort) and compose it in the publish service; build the attempt flow as a small state machine reusing the shared transition engine. Server time is the only clock in any decision; add the clock-skew suite first. Do not implement pause, resume-after-disconnect or any automatic extension. Put new logic in `-helper.ts`/`-guard.ts` files (services 200, controllers 150, portal 300). Never hand-edit generated clients.

Layer order: D2 policy-input boundary (backend/src/common/graph-lms-quiz-journey-policy-helper.ts) -> D3 server primitives -> D4 joined journey -> D5 acceptance (backend/src/common/graph-lms-quiz-journey-acceptance.spec.ts).
Map every Gherkin scenario in the Test Coverage Map to the exact anchor named there; create each named case; run the canonical checks (never skip or todo a case).
Backend verification: docker info first, then node scripts/canonical-backend-verification.mjs run, then check. Portal: pnpm --filter @brightpath/portal test. Regenerate OpenAPI (cd backend && npm run swagger:export) and the TS/Dart client projections only through the pinned generation scripts.
Obey CLAUDE.md: tenant plus school/resource predicate on every backend query, DTO validation on every endpoint, MUI v7 for web, no Supabase business calls from clients, god-file caps (services 200, controllers 150, portal 300).
Every operation stays disabled unless an approved release profile lists it; the first-school profile lists none of this feature (see Release Status).
Do not implement behavior that is not in this spec. If the spec is wrong, stop and report the contradiction with its requirement id.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-LMS-QUIZ-JOURNEY.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPB-LMS-QUIZ-JOURNEY`: `backend/src/assessments/lms-quiz-journey.controller.ts`, `backend/src/assessments/lms-quiz-journey.helper.ts`, `backend/src/assessments/dto/lms-quiz-journey.dto.ts`

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated
- [ ] isolation / authorization negative tests pass
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] the clock-skew suite and the kill-and-restart suite exist and pass; a mutation test that reads a client clock in a deadline decision makes them fail
- [ ] a replay test proves one final attempt and one receipt for any number of submit retries
- [ ] results and explanations are proven absent from every response before the publication policy opens

---

## Out of Scope

- Quiz, question, policy, key and attempt record definitions: `BPB-LMS-QUIZ-MODEL`.
- Offline quiz packages and their leakage, anti-replay and tamper proofs: `BPB-LMS-OFFLINE-EXPERIENCE`.
- Grading, moderation, result and grade publication and corrections: grade-publication and academic features.
- Assignment submissions and receipts: `BPB-LMS-ASSIGNMENT-MODEL`.
- Proctoring, lockdown browsers, camera monitoring and plagiarism detection (never enabled by a Boolean or SDK).
- Adaptive testing, question randomization pools and item analytics.
- Quiz analytics and recognition: `BPB-LMS-ANALYTICS-RECOGNITION`.
- Native Flutter attempt screens.
- Any default duration, allowance or pass threshold (policy values from LB-07).

---

## Release Status

- **FIRST_SCHOOL_PORTAL_V1 (draft profile):** none of this feature's requirement rows is listed. The profile's 141 pilot-template atomic rows are partitioned 46 proposed for enablement (list A of the DRAFT, unapproved profile; activation state `NOT_LISTED`), 45 owner-decision candidates (list B) and 50 disabled (list C); the 614 `FULL_SCOPE_PROPOSAL_UNAPPROVED` rows, which hold every `BP-BLUEPRINT-06xx` LMS row cited here, stay disabled. The profile cohort is staff only (no learner or guardian access), web portal only, and online-only (LB-18).
- **Waiting on owner decisions:** the rows become candidates only through a later release profile that names its learner and guardian actors (LB-04, LB-08), its file policy (OWNER-FILE-001 option C and the D3-FILE-FORMATS scanner policy) and each provider (OWNER-PROVIDER-001 decided Option A, Resend email only; any other provider needs a reopened decision and a separate profile). The decisions of 2026-10-07 were made under the owner's delegation and are not owner-approved until the owner signs the receipts.
- **Post-launch:** this feature is to be delivered as dormant, non-activating contracts and server primitives (the intended design, not a statement of what exists today; none of it is enabled). Nothing here may be reachable in the first-school build; disabled routes answer the single registered disabled-operation response at the server (today `503 RELEASE_AUTHORITY_UNAVAILABLE`; target `404 RELEASE.OPERATION.DISABLED`, decided O-53-4; `BP-RELEASE-AC-001`) and knowing a URL does not bypass that.
- **Rows in this feature:** `BP-BLUEPRINT-0657` and `BP-BLUEPRINT-0658` (full-scope proposal, disabled). Disabled-until: a profile names learner actors, approves timing/attempt/scoring/accommodation/integrity policies, and QUIZ-MODEL acceptance has passed.

**Activation blockers from the register (generated).** 2 of the 2 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? For this feature the honest answer is: it produces a VERIFIED, dormant, non-activating implementation; it cannot produce PRODUCTION-COMPLETE for `FIRST_SCHOOL_PORTAL_V1`, because none of its rows is listed there, and this spec does not pretend otherwise.

**1. Specification integrity.** Evidence that this is the correct, current, complete-enough expression of the intended outcome:
- Every requirement and acceptance criterion of the five graph tasks appears in Functional Requirements, the Gherkin section and the Test Coverage Map; `features/check_specs.py` and the anchor file (`features/anchors/BPB-LMS-QUIZ-JOURNEY.json`) prove one anchor per `ac_map` entry per task.
- Each statement traces to its Blueprint span(s) through `docs/architecture/BLUEPRINT_RECONCILIATION.json` (all ACCEPTED, `owner_decision` null) and to the owner decisions and draft profile named under Blueprint Reconciliation; every contradiction there is RESOLVED with its reason or OPEN with an owner.
- Falsifiers (evidence that would prove this specification wrong): an independent LB-06 review that finds an AC outside the feature's intent or a missing AC; a school or counsel decision (LB-04, LB-07, LB-08) that contradicts an assumption stated here; a retained measurement on the named device showing a stated behavior is infeasible; an owner decision that enables a row differently from the Release Status section; a new ADR (for example the module aggregate or the transition engine) that changes a stated boundary. Any of these reopens the spec before the zero anchor.
- **Feature falsifiers.** Evidence that a no-pause deadline is unacceptable to the school's accommodation policy; a policy requiring grace saves after the deadline; an ADR making the server clock insufficient.

**2. Implementation conformance.** The chain requirement -> AC -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control:

| Requirement | AC | Decision | Implementation boundary | Independent evidence |
|---|---|---|---|---|
| BP-BLUEPRINT-0657-001 | BP-BLUEPRINT-0657-AC-001 | DECISION-ee8f5ad7e668abb05488, DECISION-49a1faa1712a8ded7b32 | PRODUCT-D2..D5-BPB-LMS-QUIZ-JOURNEY | BP-CAND-0657; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0658-001 | BP-BLUEPRINT-0658-AC-001 | DECISION-ee8f5ad7e668abb05488, DECISION-49a1faa1712a8ded7b32 | PRODUCT-D2..D5-BPB-LMS-QUIZ-JOURNEY | BP-CAND-0658; anchors in the Test Coverage Map |

- **Production signals:** answer_save_gap, attempt_deadline_conflict and quiz_submission_indeterminate_age.
- **Recovery control:** Recover last durable answers, reconcile the exact attempt and route explicit technical/accommodation review without silently pausing or extending timing.
- **Verification statement (plan):** Change device clock, kill/restart during saves, disconnect at deadline and resend submission; assert authoritative elapsed time, versioned answers, one final attempt and policy-gated score/explanation disclosure.
- **Detected:** the signals above plus the D5 acceptance cases (`backend/src/common/graph-lms-quiz-journey-acceptance.spec.ts`). **Contained:** release-profile gating and the ADR-007 kill switch deny the operation at the server; disabled routes answer the single registered disabled-operation response (`RELEASE.OPERATION.DISABLED`, feature 53 O-53-4 (decided 2026-10-09); today `503 RELEASE_AUTHORITY_UNAVAILABLE`). **Reversed:** remove the operation from the profile; retained records are never dropped; compensating records (supersession, correction) repair state without rewriting history.

**3. Completion path.**
- **IMPLEMENTED:** D2 policy-input boundary, D3 server primitives and D4 journey code merged through a PR to `dev`.
- **VERIFIED:** every anchor in the Test Coverage Map is green in its canonical check on the exact tree (canonical backend battery, portal tests, OpenAPI freshness).
- **CODE-CONVERGED:** the frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H (MASTERPIECE_WORKFLOW).
- **RELEASE-READY:** not claimable for `FIRST_SCHOOL_PORTAL_V1` (rows not listed). It becomes possible only when a later release profile lists the rows and the artifact, migration, configuration, recovery, security and operational evidence for that profile are ready.
- **PRODUCTION-COMPLETE:** only after deployment of such a profile, with the critical journey and the signals above healthy through the observation window and follow-ups owned.
- **FIXED-NOT-LIVE until then, with named owner actions:** (a) the owner signs the profile receipts and approves a later profile that lists these rows; (b) the school names the actors and policy values it owns (LB-04, LB-07); (c) counsel approves the privacy, consent and retention values (LB-08); (d) where a file or provider is involved, the owner decisions OWNER-FILE-001 / OWNER-PROVIDER-001 are reopened for that profile. Nothing here is called deployed or closed before those actions.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
