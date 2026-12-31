# Feature: Activities, Events, Participation, Achievement and Recognition

**Feature ID:** 03
**BrightPath feature:** BPA-ACTIVITIES
**Branch pattern:** `feature/03-activities`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Let a school schedule activities and events, record a learner's consented participation, record a result, and separately publish recognition or media, so that no recorded fact ever publishes a learner identity or implies merit, ability or conduct.
**Graph tasks:** PRODUCT-D1-BPA-ACTIVITIES (spec) · PRODUCT-D2..D5-BPA-ACTIVITIES (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): no cross-feature edge; always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): Graph-declared: GRAPH-SETUP and BLUEPRINT-SEMANTICS only (PRODUCT-D1..D5-BPA-ACTIVITIES form a chain). Functional prerequisites that ship from other series files: learner membership/enrolment (BPA-LEARNER-MEMBERSHIP), guardian custody and consent facts (BPA-IDENTITY-RELATIONSHIPS), file/media custody (BPB-API-FILE-ISSUANCE, BPB-WORKFLOW-FILES-OFFLINE-JOBS), transport (BPA-TRANSPORT) and communication delivery (BPA-COMMUNICATION-MODERATION). This feature may not borrow any of their authority.
**Related:** PRODUCT_SPEC: BP-ACTIVITY-PARTICIPATION-001, BP-ACTIVITY-EVENT-SCHEDULE-001, BP-ACTIVITY-PARTICIPATION-RECORD-001, BP-ACTIVITY-ACHIEVEMENT-RECORD-001, BP-ACTIVITY-MEDIA-PUBLISH-001, BP-ACTIVITY-RECOGNITION-PUBLISH-001 (scenario BP-CAND-0161). ADR-006 (school leaf scope), ADR-007 (operation catalogue), OWNER_DECISIONS_2026-10-07 LB-04 (no activities in the first cohort) and LB-07-COMMS, OWNER-FILE-001 (no uploads in V1). Blueprint department row `BP-DEPT-ACTIVITY-001`.

---

## User Stories

### US-03.1: Keep participation, achievement and publication as separate operations
**As a** school safeguarding lead or administrator  
**I want** every activity journey to treat participation, result and publication as three independently authorized and independently revocable outcomes  
**So that** recording that a child took part or won never publishes a name or photo and never creates a merit, ability or conduct label

**Priority:** P1  
**Independent test:** Record a participation and a result as an authorized staff member, then inspect every public, guardian and report projection: no name, photo or label exists until a separate publication operation succeeds under current consent.  
**Acceptance scenarios:** see US-03.1 under Acceptance Criteria

### US-03.2: Record one learner's consented participation
**As an** activity coordinator  
**I want to** enrol an eligible learner in an activity only when consent, custody and eligibility facts hold  
**So that** participation is lawful, exactly-once and reversible without implying anything about the learner's conduct or ability

**Priority:** P1  
**Independent test:** Enrol a learner with and without the required consent/custody/eligibility facts, replay the call, then withdraw: one enrolment, typed refusals, and no conduct or ability judgment created.  
**Acceptance scenarios:** see US-03.2 under Acceptance Criteria

### US-03.3: Schedule or change an activity or event
**As an** activity coordinator  
**I want to** create and reschedule versioned events inside my school and safeguarding scope  
**So that** a schedule change can never silently enrol learners, authorize transport, collect media consent or publish identities

**Priority:** P2  
**Independent test:** Create an event, then make two conflicting schedule changes from the same base version: the second is refused, the prior version survives and no enrolment, transport authorization, consent or publication exists.  
**Acceptance scenarios:** see US-03.3 under Acceptance Criteria

### US-03.4: Record an attributable result or achievement
**As an** activity coordinator  
**I want to** record a result with its source and to correct it later through a versioned correction  
**So that** results stay private by default, prior results are preserved and no merit or conduct label is inferred

**Priority:** P2  
**Independent test:** Record a result, correct it from a stale source, and correct it again with the configured actor: the stale correction is refused, both versions remain, and no public recognition exists.  
**Acceptance scenarios:** see US-03.4 under Acceptance Criteria

### US-03.5: Publish or withdraw one public recognition projection
**As an** authorized publisher (school administrator or designated staff)  
**I want to** publish a minimized recognition projection of a private result and to withdraw it with attribution  
**So that** recognition can be given or taken back without rewriting the underlying result

**Priority:** P2  
**Independent test:** Leave a result private (recognition withheld), then publish a minimized projection under current consent and withdraw it: the result row is unchanged and the withdrawal is attributable.  
**Acceptance scenarios:** see US-03.5 under Acceptance Criteria

### US-03.6: Publish one specific media object under current consent
**As an** authorized publisher  
**I want to** publish one specific scanned image of a learner only under current learner-purpose consent and an unwidened audience  
**So that** enrolment or a result can never authorize an image, and revoked consent or an unusable scan state denies publication while lawful private evidence is retained

**Priority:** P2  
**Independent test:** Attempt to publish an image after enrolment only, after consent revocation, with an unusable scan state and with a widened audience: each is denied and the private evidence is unchanged.  
**Acceptance scenarios:** see US-03.6 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-ACTIVITY-PARTICIPATION-001): The platform MUST keep activity participation, achievement and publication as separate operations with separate authorization, separate versioned records and separate withdrawal. Recording a participation or a result MUST NOT publish a name or photo, and the separate publication operation MUST re-validate current consent, audience and safeguarding policy at execution time, including revocation that happened between review and publication. This is a control prerequisite: it grants no end-user capability by itself.
  - Acceptance `BP-ACTIVITY-PARTICIPATION-AC-001`: Record an authorized participation/result without publishing name/photo; a separate publication operation must validate current consent, audience and safeguarding policy, including revocation between review and publication.
- **FR-002** (BP-ACTIVITY-PARTICIPATION-RECORD-001): The platform MUST record one eligible learner's consented participation in one activity independently of any achievement or publication, refuse it with a typed error when consent, custody or eligibility facts are missing, create exactly one enrolment per intent, and let withdrawal end the participation without creating a conduct or ability judgment.
  - Acceptance `BP-ACTIVITY-PARTICIPATION-RECORD-AC-001`: Missing consent/custody/eligibility refuses participation; replay creates one enrollment and withdrawing participation does not fabricate a conduct or ability judgment.
- **FR-003** (BP-ACTIVITY-EVENT-SCHEDULE-001): The platform MUST create and change activity or event schedules as versioned records under the approved school and safeguarding scope. A schedule change MUST NOT enroll learners, authorize transport, collect media consent or publish identities; a conflicting schedule change MUST preserve the prior version; and notification MUST go only through a separately admitted delivery operation.
  - Acceptance `BP-ACTIVITY-EVENT-SCHEDULE-AC-001`: Scheduling an event does not enroll learners, authorize transport, collect media consent or publish identities; conflicted schedule changes preserve the prior version and notify only through separate admitted delivery.
- **FR-004** (BP-ACTIVITY-ACHIEVEMENT-RECORD-001): The platform MUST record a versioned activity result or achievement with an attributable source and an attributable correction. A recorded result MUST create no public recognition and no inferred merit or conduct label, and a correction based on a stale source MUST preserve the prior results and require the configured actor.
  - Acceptance `BP-ACTIVITY-ACHIEVEMENT-RECORD-AC-001`: A recorded result creates no public recognition or inferred merit/conduct label; stale-source correction preserves prior results and requires the configured actor.
- **FR-005** (BP-ACTIVITY-RECOGNITION-PUBLISH-001): The platform MUST publish one approved public recognition projection independently of the private result. A result MUST remain private while recognition is withheld, publication MUST minimize identity and verify current consent, and a withdrawal MUST be attributable and MUST NOT rewrite the result.
  - Acceptance `BP-ACTIVITY-RECOGNITION-PUBLISH-AC-001`: A result can remain private while recognition is withheld; publication minimizes identity, verifies current consent and supports attributable withdrawal without rewriting the result.
- **FR-006** (BP-ACTIVITY-MEDIA-PUBLISH-001): The platform MUST publish a specific usable media object only under current learner-purpose consent and audience authority. Activity enrollment or a result MUST NOT authorize an image publication; revoked consent, an unusable scan state or a widened audience MUST deny publication while lawful private evidence is retained.
  - Acceptance `BP-ACTIVITY-MEDIA-PUBLISH-AC-001`: Activity enrollment or a result cannot authorize an image publication; revoked consent, unusable scan state and widened audience deny publication while retaining lawful private evidence.
- **FR-007** (BP-RELEASE-AC-001): While the release profile does not enable an activity operation (all six requirements are absent from FIRST_SCHOOL_PORTAL_V1), the operation MUST have no reachable success path: routes, navigation, jobs and generated-client entries are absent or answer a typed denial at the server, and knowing a URL MUST NOT bypass this. Today the temporary `ReleaseAdmissionGuard` already answers 503 on every product operation in production/Vercel runtimes except two tenant-data-free probes; that is containment, not the future ADR-007 envelope.
- **FR-008** (INV-TENANCY-001, ADR-006): Every query and write MUST carry an explicit `tenant_id` and the school leaf `organization_id` and MUST predicate every applicable scope plus the activity/learner resource; Prisma runs as `service_role` and bypasses RLS, so RLS MUST NOT be treated as the isolation boundary.
- **FR-009** (INV-CONC-002, INV-CONC-008, API-OP-AC-001): Every mutating operation MUST declare `ZERO_OR_ONE` effect cardinality, bind its `idempotency_key` to the `catalogue_operation_id`, actor/scope, `intent_id` and effect-defining digest, and reserve the marker before the effect it guards.
- **FR-010** (INV-SEC-004, INV-SEC-005): No client-supplied role, scope, consent state or audience MUST be treated as authority, and logs, audit facts and error bodies MUST NOT carry learner names, images or consent free text.

### Learner records: achievements, school certificates and sports team membership

Three learner record families had readers and no product writer (audit items J098, J099, J095). All three are **school data** (exact `tenant_id` plus the learner's leaf `organization_id`, ADR-006); none is platform control-plane data. Families: `student-achievement`, `student-certificate`, `sports-team-membership`. They sit beside, and do not replace, the activity result of FR-004 (an activity result is evidence about one event; an achievement entry is the school's own register entry about one learner). Tertiary content-addressed certificates belong to Feature 84 FR-016 and are not this family. No entry publishes anything: the public and ranking flags of the legacy achievement table stay unused (Feature 63).

- **FR-011** (record model): Each family MUST be stored as immutable versions of one record (`record_id`, `version`) with an actor, a reason for every correction or revocation, and an intent id. A correction or a revocation is a new version; no version or publication is updated or deleted, and the database MUST refuse UPDATE, DELETE and TRUNCATE. Client database roles get no access. Rows that already exist in the legacy tables are neither rewritten nor imported.
- **FR-012** (who drafts): A version MUST be drafted only by a person who holds the drafting authority for that family in the learner's school: `activity.result.record` for achievements and `activity.participation.record` for team membership. A school certificate is drafted only under the named school capability `learner.certificate_record.version.draft`. Only a live stored grant at the school the session acts in admits; a support session is refused (FR-018). Role names and rank grant nothing. The learner MUST be a live learner of that school, and a referenced team, academic year or term MUST belong to the tenant.
- **FR-013** (who publishes): A version takes effect only when published by a person the school named as approver for that family (`isNamedApprover(schoolId, family, personId)`, default refusing) who is not its drafter. An unnamed person gets `LEARNER_RECORD.APPROVER.NOT_NAMED`; the drafter gets `LEARNER_RECORD.PUBLISH.SELF`. Both refusals carry `next_step: INVITE_AND_NAME_APPROVER`, so a one-person school is stopped at publication only. The `LEARNER_RECORD.APPROVER.NOT_NAMED` message itself also tells the user to invite a person and name them as approver. A version not newer than the published one is refused as `LEARNER_RECORD.VERSION.STALE`.
- **FR-014** (in force): The version in force of a record is the highest version whose publication is at or before the transaction time. A draft is never in force. A record whose version in force is a revocation is not shown as an achievement, certificate or membership; its versions stay readable to drafters and approvers. Readers MUST use only versions in force and MUST behave as before when a learner has none.
- **FR-015** (certificates): A certificate is a statement of the school. Its issue date and issuer come from the publication, never from the draft, and the reader reports the version it was issued from. A revocation is a new published version that supersedes, never an edit. No certificate number, verification code, document or validity period is generated or defaulted.
- **FR-016** (visibility and history): A record is visible only inside the learner's school and through the existing student read rules (roles, school scope and the parent/learner relationship of the student routes); no second visibility model is added. Soft-deleting a learner neither removes nor cascades to these records. Team membership in force counts in the sports statistics and team lists only for callers whose school scope covers the learner's school. Existing team rosters are not mapped, imported or replaced: an existing roster row for the same learner and team stays the identity those readers report, and the record in force is not added a second time. How existing teams and rosters are reconciled with these records is an owner decision.
- **FR-017** (routes): Draft, publish and list operations MUST take validated DTOs, require an `intent_id` that applies a write once (same content replays the first answer, different content is `LEARNER_RECORD.INTENT.CONFLICT`), page lists at most 100 by id cursor, and be refused in a release runtime until the operation catalogue admits them.

| Operation | Path | Body or query | Refusals |
|---|---|---|---|
| Draft | `POST /learner-records/{family}/versions` | `intent_id`, `student_id`, content; for a correction or revocation also `record_id`, `base_version`, `action`, `reason` | 403 `LEARNER_RECORD.AUTHORITY.NOT_GRANTED`, 404 scope, 409 `VERSION.STALE`, `INTENT.CONFLICT`, `NOTHING_TO_REVOKE` |
| Publish | `POST /learner-records/{family}/versions/{versionId}/publication` | `intent_id`, `school_id` | 403 `APPROVER.NOT_NAMED`, `PUBLISH.SELF`, 404 scope, 409 `ALREADY_PUBLISHED`, `VERSION.STALE` |
| List versions | `GET /learner-records/{family}/versions` | `school_id`, `student_id?`, `limit`, `cursor` | 403 `AUTHORITY.NOT_GRANTED` |

Acceptance for this section (J098, J099, J095; anchors in `backend/src/students/learner-records/`):

- **LR-AC-1**: Draft, publish and supersede work end to end; the drafter cannot publish; an unnamed person is refused with its stable code; the database refuses updating or deleting a version or publication.
- **LR-AC-2**: Each reader returns the version in force, never a draft or merely the newest version, and behaves as before when none is in force.
- **LR-AC-3**: A request scoped to another tenant or school reads nothing and writes nothing.
- **LR-AC-4**: Each route refuses malformed input, pages at most 100, applies a replayed write once and is refused in a release runtime.
- **LR-AC-5**: The migration chain applies on PostgreSQL with row security enabled, no client grant and the append-only guard.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-ACTIVITY-ACHIEVEMENT-RECORD-001`, `BP-ACTIVITY-EVENT-SCHEDULE-001`, `BP-ACTIVITY-MEDIA-PUBLISH-001`, `BP-ACTIVITY-PARTICIPATION-RECORD-001`, `BP-ACTIVITY-RECOGNITION-PUBLISH-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-ACTIVITY-PARTICIPATION-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- FIRST_SCHOOL_PORTAL_V1 (draft) serves a staff-only, fee-charging day school (LB-04 planning default) and lists none of these six requirements; the activities module is therefore specified here as a disabled full-scope family, not a V1 journey. Enabling it needs a later profile with its own subset review.
- The existing `backend/src/activities` module (role-array guards such as `ACTIVITIES_OPERATOR_ROLES`, `activity_participation`, `activity_sessions`, `sports_events`, `house_points`) is legacy behaviour. It carries `tenant_id` but no school leaf `organization_id` on participation/session rows, stores `photos Json?` on `activity_assessments`, and has no consent, custody, publication or version concept. Its specs (activities-sports-facade, controller, authorization, sessions) were read (test names listed) and prove none of the six acceptance criteria; none is reused as an anchor.
- Learner-purpose consent, guardian custody and file scan/custody states are owned by other graph features (BPA-IDENTITY-RELATIONSHIPS, BPB-API-FILE-ISSUANCE). This feature consumes their verified facts through typed interfaces and never stores a second copy of consent truth.
- Capability names in this file are working labels. The immutable `catalogue_operation_id` values are assigned by the ADR-007 operation catalogue (LB-09); until then no route here is release-enabled.
- Whether the school wants public recognition at all (a boundary the Blueprint leaves to "safeguarding, eligibility, consent, media, transport and publication policy") is an owner/school policy decision and defaults to OFF; the platform ships the separation, not the policy values.

---

## Edge Cases

- Participation recorded for a learner whose guardian custody is disputed or unknown: refuse with a typed `CUSTODY_UNRESOLVED` outcome; do not default to "consented".
- Replay of the same `intent_id` after a lost response returns the original enrolment; the same key with a different learner or activity is a conflict, not a recovery.
- Withdrawing a participation after a result and a recognition exist: the participation ends, the result and its history stay, a live recognition projection is withdrawn through its own operation, and no conduct or ability text is generated.
- Consent revoked between publication review and execution: the publish operation re-reads consent at commit and denies; the review record is kept.
- Schedule change on a stale base version, or two coordinators editing one event: second writer receives a version conflict; both versions stay readable by the authorized actor.
- Event rescheduled after transport or media consent was separately arranged: those separate records are flagged for re-confirmation by their own owners, never auto-carried over.
- Image whose scan state is pending, infected or unknown: treated as unusable; publication denied; private evidence retained.
- Audience widened after approval (for example from guardians-of-participants to the public): publication fails closed and requires a new review.
- Result corrected by an actor who is not the configured corrector, or against a superseded source: refused with the prior results unchanged.
- Soft-deleted learner (student soft-delete cascades only to active memberships): history of participation, results and withdrawn recognitions is retained by design and is not shown in public projections.
- Cross-tenant or cross-school identifiers in a path or body: answered as not found without confirming existence (INV-AUTHZ-025).

---

## Success Criteria

- **SC-001**: Every Gherkin scenario in this file has an executable anchor in the Test Coverage Map for each of PRODUCT-D1..D5-BPA-ACTIVITIES (6 requirements x 1 AC x 5 tasks = 30 rows).
- **SC-002**: In a mutation test that makes any publication operation read a cached or absent consent, the corresponding D3/D5 anchor fails.
- **SC-003**: No public projection, report or event payload contains a learner name or image unless a recognition or media publication record in state PUBLISHED exists for that exact learner, audience and version.
- **SC-004**: Two replays of one participation intent produce exactly one participation row and one audit fact.
- **SC-005**: With the release profile lacking these operations, an inventory test finds zero reachable success paths for the six operations (BP-RELEASE-AC-001) and the portal exposes no publish control.
- **SC-006**: A second tenant and a sibling school leaf cannot read, schedule, enrol, record, publish or withdraw anything of the first (two tenants, two sibling leaves in test).

---

## Data Ownership & Isolation

Scope discriminant for every operation: **SCHOOL** scope (exact `tenant_id` plus the leaf `organization_id` of ADR-006), plus the resource relationship (activity, event, participation, result, recognition or media object belongs to that leaf; the learner has an active membership in that leaf). A null scope is never a wildcard.

| Rule | Requirement |
|------|-------------|
| Read scope | Staff see events, participations and results only inside the leaf where they hold the matching capability and, for coordinators, the named activity assignment. Guardians and learners see only their own projections once a later profile enables them. Public viewers see only `PUBLISHED` recognition/media projections. |
| Write scope | Each of schedule, participation, result, recognition and media is its own capability. Holding one never implies another; a role label or rank (for example `games_master`, `patron`) grants no operation (INV-AUTHZ-001). |
| Delegation ceiling | A coordinator cannot record a result for an activity they do not coordinate, cannot correct a result unless they are the configured corrector, and cannot publish unless they also hold the recognition/media capability; a publisher cannot widen an audience beyond the one the consent permits. |
| Separation of duties | The recorder of a result and the publisher of its recognition are distinct capabilities and, where the school policy says so, distinct actors. |
| Consent/custody facts | Consumed server-side at commit time from the consent/custody owner; never taken from the request body. |
| Cross-scope access | Wrong tenant, wrong leaf, unknown id and unauthorized resource all answer the same `404`/typed refusal body (INV-AUTHZ-025). |
| Implementation | One shared scope helper per resource family (replacing today's role arrays and per-service `tenant_id`-only lookups) so equivalent routes share relationship authority (INV-AUTHZ-007). |

---

## Key Entities

- **Activity**: a club, sport, team or event series owned by one school leaf (existing `extra_curricular_activities`).
- **ActivityEvent / ScheduleVersion**: one scheduled occurrence with immutable versions (supersedes today's mutable `activity_sessions` row for scheduling).
- **ParticipationRecord**: one learner's consented participation in one activity for one period, with consent/custody/eligibility evidence references, status and effective times.
- **ActivityResult / ResultVersion**: a private result or achievement with source reference and versioned corrections.
- **RecognitionProjection**: a minimized public projection of a result with state `WITHHELD | PUBLISHED | WITHDRAWN` and its own audit chain.
- **MediaPublication**: one specific media object, the learner-purpose consent reference, the audience and the publication state.
- **Consent / Custody / Scan facts** (owned elsewhere): read-only inputs; **AuditFact**: required atomic audit record for each mutation.

---

## API Requirements

Proposed operations (none exists today; `catalogue_operation_id` assigned by LB-09; all mutations require `Idempotency-Key` plus a stable `intent_id`, declare `ZERO_OR_ONE` cardinality and write a required audit fact atomically). Existing legacy routes under `/activities/**` stay behind the release gate and are not extended with these semantics.

| Method | Path (proposed) | Requirement | DTO / response | Notable errors |
|--------|-----------------|-------------|----------------|----------------|
| `POST` | `/activities/{activityId}/events` | BP-ACTIVITY-EVENT-SCHEDULE-001 | `CreateActivityEventDto` -> `ActivityEventDto` v1 | 400 validation, 404 scope, 409 schedule collision |
| `PUT` | `/activities/events/{eventId}` | BP-ACTIVITY-EVENT-SCHEDULE-001 | `ChangeActivityEventDto` with `base_version` -> new version | 409 `STALE_BASE_VERSION` (prior version kept) |
| `POST` | `/activities/{activityId}/participations` | BP-ACTIVITY-PARTICIPATION-RECORD-001 | `RecordParticipationDto` (`learner_id`, `period_id`) | 422 `CONSENT_MISSING`, `CUSTODY_UNRESOLVED`, `NOT_ELIGIBLE`; replay returns original |
| `POST` | `/activities/participations/{id}/withdraw` | BP-ACTIVITY-PARTICIPATION-RECORD-001 | `WithdrawParticipationDto` (reason) | 409 already withdrawn (idempotent) |
| `POST` | `/activities/events/{eventId}/results` | BP-ACTIVITY-ACHIEVEMENT-RECORD-001 | `RecordResultDto` (`participation_id`, `source_ref`, `value`) -> `ResultVersionDto` | 422 not a participant, 403 recorder capability |
| `POST` | `/activities/results/{resultId}/corrections` | BP-ACTIVITY-ACHIEVEMENT-RECORD-001 | `CorrectResultDto` (`base_version`, `source_ref`, `reason`) | 409 stale source, 403 not configured corrector |
| `POST` | `/activities/results/{resultId}/recognitions` | BP-ACTIVITY-RECOGNITION-PUBLISH-001 | `PublishRecognitionDto` (`audience`, `minimization`) | 422 `CONSENT_REVOKED`, `AUDIENCE_WIDENED` |
| `POST` | `/activities/recognitions/{id}/withdraw` | BP-ACTIVITY-RECOGNITION-PUBLISH-001 | `WithdrawRecognitionDto` (reason) | result row unchanged |
| `POST` | `/activities/media-publications` | BP-ACTIVITY-MEDIA-PUBLISH-001 | `PublishMediaDto` (`media_object_id`, `learner_id`, `audience`) | 422 `CONSENT_REVOKED`, `SCAN_UNUSABLE`, `AUDIENCE_WIDENED` |
| `POST` | `/activities/media-publications/{id}/withdraw` | BP-ACTIVITY-MEDIA-PUBLISH-001 | `WithdrawMediaDto` | private evidence retained |
| `GET` | `/activities/events`, `/activities/participations`, `/activities/results` | all | cursor pagination `limit` <= 100, `has_more`, `next_cursor`; `LIVE_KEYSET` | 400 bad cursor |

Authorization predicate for every row: authenticated principal, exact capability, `tenant_id` + leaf `organization_id`, resource relationship (activity assignment / participation / result), then fresh consent/custody/scan facts for the two publication operations. Rate limits: staff mutations on the standard authenticated throttle with a stricter per-actor bucket on the two publication operations (calibrated by LB-34). Every DTO uses class-validator and Swagger decorators; `backend/openapi.json` and the Dart/TypeScript projections are regenerated through the pinned scripts.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI v7, `apps/portal/src/pages/activities/`) is the only surface of the draft profile; native screens (Material 3) are a later-profile option for coordinators on phones (the route table classes sports coaches as APP).

| Screen | States that MUST exist |
|--------|------------------------|
| Activity and event schedule | loading skeleton; empty ("No events yet"); error with retry; denied (no capability); stale-version conflict dialog showing both versions; offline = "online only" notice (nothing saved locally) |
| Participation roster | loading; empty; refusal rows explaining `CONSENT_MISSING` / `CUSTODY_UNRESOLVED` / `NOT_ELIGIBLE` in plain language; withdraw confirmation; replay-safe submit button (single-flight, INV-CONC-010) |
| Results | private by default with a visible "Not published" chip; correction dialog with stale-source error; no rank, merit or conduct column anywhere |
| Recognition and media publication | separate review screen per operation; shows current consent state, audience and scan state read at open time; "consent changed since review" blocking error; withdraw action with required reason |

Accessibility: WCAG 2.2 AA, keyboard-complete dialogs, status chips with text (not colour alone), no gesture-only actions, long and multi-part names (BP-GLOBAL-AC-009 fixtures). A control that does not execute an enabled operation MUST NOT render (INV-TRUTH-003). While the operations are not enabled, the dashboard renders none of the publish controls.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Migrations only (`supabase/migrations/YYYYMMDDHHMMSS_*.sql`), RLS enabled on every new table, `tenant_id` and leaf `organization_id` on each (school-scoped transactional tables; no control-plane exception applies).

| Table (proposed) | Key columns and constraints |
|------------------|-----------------------------|
| `activity_events` | `id`, `tenant_id`, `organization_id`, `activity_id`, `current_version`, `status`; unique `(tenant_id, organization_id, id)` |
| `activity_event_versions` | `event_id`, `version`, `starts_at`/`ends_at` (timestamptz, school timezone resolved once, INV-TIME-003), `location`, `created_by`, `supersedes_version`; immutable; unique `(event_id, version)` |
| `activity_participation_records` | `activity_id`, `learner_id`, `period_id`, `status`, `consent_ref`, `custody_ref`, `eligibility_ref`, `intent_id`, `idempotency_key`, `effective_from/to`; unique `(tenant_id, organization_id, activity_id, learner_id, period_id)` and unique `(tenant_id, intent_id)` |
| `activity_results` / `activity_result_versions` | `participation_id`, `version`, `value`, `source_ref`, `recorded_by`, `corrects_version`, `reason`; immutable, append-only |
| `activity_recognitions` | `result_id`, `state`, `audience`, `minimization`, `published_by`, `withdrawn_by`, `consent_checked_at`; state transitions audited |
| `activity_media_publications` | `media_object_id`, `learner_id`, `consent_ref`, `audience`, `scan_state_at_publish`, `state` |

Existing `activity_participation` (unique per activity, student, academic year, `tenant_id` only), `activity_sessions` and `activity_assessments.photos` are migrated, not hand-edited in generated files: backfill the leaf `organization_id`, fail closed on ambiguous rows, and stop writing `photos` JSON. Migrations are reversible by an additive-then-contract sequence; history is retained (no cascading deletes of results or recognitions).

---

## Security, Privacy & Offline

**Threats:** disclosure of a minor's identity or image (recognition/media publication without current consent), inference of merit/ability/conduct from participation, enumeration of learners through public projections, replay or double-submit creating duplicate enrolments, stale-source overwrite of a result, cross-leaf access by a group-wide actor, audit loss on publication.

**PII classes:** learner identity (name, learner number), minor's image (special class), consent/custody references, result values. Public projections carry the minimum fields the approved minimization allows.

**Audit events (required, atomic with the mutation, redacted):** event scheduled/changed, participation recorded/refused/withdrawn, result recorded/corrected, recognition published/withdrawn, media published/denied/withdrawn, with actor, capability, scope, intent, outcome and the consent/audience snapshot reference (not its content). A missing audit write blocks the mutation (BP-AUDIT-WRITE-001).

**Telemetry:** redacted counters for refusals by reason (`CONSENT_MISSING`, `AUDIENCE_WIDENED`, ...) and for publication volume; no names, images or free text.

**Offline:** none. All six operations are online-only (server revalidates consent, custody and scan state at commit; a cached or queued publication would defeat that). A native coordinator surface, if a later profile enables it, may save only an unsent draft locally and must replay through an allowlisted operation record, never an arbitrary HTTP mutation (CLAUDE.md rule 6). PWA caching never stores a published-media signed URL.

---

## Non-Functional Requirements

Budgets below are planning values; thresholds are versioned profile evidence measured on a current, obtainable low-end Android phone and a constrained mobile network (CLAUDE.md rule 7), not claims.

| Area | Requirement |
|------|-------------|
| Latency (server, p95) | Schedule/participation/result mutations <= 400 ms; publication operations <= 800 ms because they re-read consent, custody and scan facts; list reads <= 300 ms at `limit=100`. |
| Portal budget | Activities pages load as a lazy route chunk; list screens fetch <= 100 rows and never render an unbounded roster; no image is fetched by a page whose publication state is not `PUBLISHED`. |
| Phone / network | Pages usable on a 2-3 GB RAM Android phone over 3G-class latency in the portal (no native surface in the draft profile); a lost response is recoverable by replaying the same `intent_id`. |
| Scale | Planning ceiling per school: 100 activities, 1,500 learners, 20,000 participation rows per year, 200,000 result versions retained; per-tenant list queries use `(tenant_id, organization_id, ...)` indexes. |
| Concurrency | Schedule edits use optimistic `base_version`; participation uses a unique key plus `intent_id`; two simultaneous publications of the same result converge to one `PUBLISHED` row (INV-CONC-030). |
| Availability / RPO / RTO | Online-only, inherits the portal and backend targets of the release profile (acknowledged commits are durable in the primary database (a durability statement, not a platform RPO)); an outage blocks publication, never silently queues one. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent. |
| Localisation | English-only UI in the draft profile; names are long/multi-part safe; event times are stored with the school timezone resolved once (INV-TIME-003) and displayed in school-local time; no locale-specific honorific or ranking assumptions. |
| Accessibility | WCAG 2.2 AA on every screen; status never by colour alone; forms keyboard-complete. |
| Retention | Results and withdrawn recognitions are retained as history (no cascade delete); published media references end at withdrawal; retention periods are LB-08 legal-matrix values, none assumed here. |

---

## Observability & Operations

- **Logs:** structured, redacted (no names, images, consent free text); fields `catalogue_operation_id`, `intent_id`, `request_id`, tenant and leaf ids hashed per the telemetry decision LB-26, outcome code.
- **Metrics:** count and latency per operation; refusal counters by reason (`CONSENT_MISSING`, `CUSTODY_UNRESOLVED`, `NOT_ELIGIBLE`, `CONSENT_REVOKED`, `AUDIENCE_WIDENED`, `SCAN_UNUSABLE`, `STALE_BASE_VERSION`); published-projection counts by state; replay-hit rate.
- **Traces:** one span per operation including the consent/custody/scan reads, so a slow publication shows which dependency stalled.
- **Alerts / SLO impact:** page on any publication committed without a consent-read span (invariant breach), on audit-write failure rate above the profile threshold, and on a non-zero count of public projections without a `PUBLISHED` record. Thresholds and runbook owner come from OWNER-OPS-001; none is invented here.
- **Audit events:** as listed under Security; searchable by the authorized audit search operation.
- **Runbook entries:** "withdraw all public recognition for one learner" (stop publication, remove future access, keep result history, as the production-signal recovery for BP-CAND-0161); "consent revoked incident"; "mis-published image".
- **Support tooling:** an authorized staff view of the participation, result and publication timeline for one learner, read-only, scope-checked, with no export unless OWNER-EXPORT-001 enables it.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Reconciliation / recovery |
|---------|-----------|------------------------|---------------------------|
| Network loss during a mutation | client timeout / no response | explicit "not confirmed" state, nothing queued | retry with the same `intent_id` and `Idempotency-Key`; server returns the original outcome (INV-CONC-006) |
| Lost response after commit | retry with same key | original result shown | idempotency record returns the committed `effect_id` |
| Duplicate request / double click | unique key + single-flight | one outcome | second call is a no-op replay (INV-CONC-010) |
| Concurrent schedule or result edit | `base_version` mismatch | conflict dialog with both versions | author re-bases deliberately; prior version stays |
| Consent revoked mid-flow | commit-time consent read | publication denied with reason | review retained; new review after new consent |
| Scan state changes to unusable | commit-time scan read | media publication denied | private evidence retained; republish only after new scan |
| Capability revoked mid-flow | per-request authorization snapshot (INV-AUTHZ-022) | 403/denied on next call | no partial write; draft input is lost with the tab and the UI says so |
| Audit write fails | atomic transaction | mutation fails closed | retry; no unaudited publication |
| Partial publication (projection written, event not) | outbox inventory | published state is the source of truth | durable outbox replays the event idempotently |
| Provider/file service outage | health signal | media operation unavailable; participation and results unaffected | no queue of publications; resume after recovery |
| Mis-published recognition or image | report or alert | withdrawn within the runbook window | withdraw operation, remove future access, keep result history |

---

## Rollout, Migration & Feature Flags

- **Gating:** none of the six operations is enabled in FIRST_SCHOOL_PORTAL_V1; each ships behind the ADR-007 release profile and is absent or denied at the server until a profile lists it (BP-RELEASE-AC-001). A per-operation kill switch is the profile entry itself.
- **Migration order (expand / contract):** (1) add leaf `organization_id` to legacy activity rows and backfill unambiguously, failing closed on shared group scope (ADR-006 AC-007); (2) add the new versioned tables with RLS; (3) dual-read legacy `activity_participation` and `activity_sessions` through the new scope helper; (4) stop writing `activity_assessments.photos`; (5) contract: remove legacy role-array guards once capability checks are proven. Every step is additive first and reversible; history is never cascade-deleted.
- **Import from existing systems:** none in scope; any bulk import of historical participation is a separate, restartable batch with a per-item outcome list and needs its own spec.
- **Flags:** no ad-hoc feature flag; release-profile membership only.
- **Rollback:** disable the operation in the profile; leave tables and history; replay or reconcile by `intent_id`, never a fresh create.

---

## Dependencies, Risks & Open Questions

| Item | Type | Mitigation / owner |
|------|------|--------------------|
| Consent and custody facts do not exist as verified inputs yet (BPA-IDENTITY-RELATIONSHIPS) | upstream dependency | publication and participation stay disabled until the typed interface exists; contract-test with fakes |
| File custody, scan and signed-URL issuance not enabled in V1 | upstream dependency | media operation depends on OWNER-FILE-001 and BPB-API-FILE-ISSUANCE |
| Legacy role-array guards (`ACTIVITIES_OPERATOR_ROLES`, `ACTIVITIES_MANAGER_ROLES`, `ACTIVITIES_READ_ROLES` in `activities-access.ts`) admit `ADMIN`, `PRINCIPAL`, `TEACHER`, `SENIOR_MASTER`, `GAMES_MASTER`, `PATRON` and, for reads, `STUDENT` and `PARENT` by role label | risk | replace by capability checks; keep a reachability test (INV-AUTHZ-002) |
| Public recognition reveals a minor | risk (high impact) | default-off, minimized projection, commit-time consent read, withdrawal runbook |
| Legacy `photos` JSON already holds images | risk | inventory and quarantine before any migration; no publication from legacy rows |
| School policy values (eligibility, recognition) unknown | open question | owner: school principal via LB-07; due before any profile enabling the family |
| Does a later profile give guardians a view of their child's participation? | open question | owner: OWNER-TOPOLOGY / LB-04 revision; due with the guardian-actor profile |
| Do sports fixtures and house points count as "results" under BP-ACTIVITY-ACHIEVEMENT-RECORD-001? | open question | owner: product owner; default no (they stay legacy scoring until specified) |
| OPEN: alert thresholds and on-call owner for refusal spikes, audit-write failures and publication latency | open question | owner: OWNER-OPS-001 / OPS-ALERTING-001, due before any profile enables an activity operation. Recommended defaults: page on any publication committed without a consent-read span and on any public projection without a `PUBLISHED` record (both invariants, must be 0); page when audit-write failures exceed 0 in a 5-minute window; ticket when publication p95 exceeds 800 ms for 15 minutes |
| Activities recognition and LMS recognition (Feature 63, `recognition_awards`) are separate projections today | risk (duplicate concept) | both MUST share the same consent-at-commit, minimization and attributable-withdrawal rules; a later consolidation is a design change recorded in both specs, never a silent merge |

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **STRUCT-RECOGNITION** (DECIDED). Recognition is specified twice (feature 03 activities recognition and feature 63 recognition_awards). Consolidate? **Decided value:** Keep two projections for now, both disabled in release 1, bound by one shared contract: consent read at commit, minimised projection, attributable withdrawal and no ranking. Feature 63 owns the shared recognition-consent helper and its contract test; feature 03 consumes it. A merge into one table is a recorded design change in both specs, made only when a profile first enables either, never a silent merge.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-07-VALUES** (DECIDED-PENDING-EVIDENCE). School policy values needed by many specs (README: LB-07 in 8 specs; plus every spec item owned by 'school via LB-07'): assessment moderation/appeal (01), eligibility/recognition (03), admission policy and states (04), safeguarding/placement/handover and clinical protocols (06, 07), emergency authority (09), fee schedule, cash custody, allocation, discounts, due policy (18, 19), promotion/repeat/graduation (22), curriculum, calendar and levels (24), library fines (23), attendance registers/statuses/correction window (31), vehicle safety evidence (38), event holds/waitlists (46), quiet hours (47), alumni fund catalogue (48), asset approval thresholds and accounting fields (58, 59), independent safety reviewer (60), cue reviewer and window (63), review rules (64), late/missing work and text ceiling (65), content categories (66), topic publishers and appeal windows (67, 68), quiz policy and categories (70, 71), timetable values (89). **Decided value:** LB-07 Option A governs: the school's own written policies are encoded as versioned configuration the school signs off; BrightPath invents no policy value. Product-safety defaults that bind until a signed version exists: every dependent operation is disabled (absent); no default-present attendance, no mark-all; no self-approval of grades, no preparer-approver overlap in finance; corrections append with a reason; allocation is an explicit preparer act; no fine, penalty, waitlist, hold, appeal window or category exists until the school supplies it (create is refused, not defaulted); quiz post-deadline saves are not authorised; late/missing treatment is the explicit value 'none'. Dates: assessment policy 2026-11-06 (else the eight grade rows leave the profile), attendance and finance 2026-11-13. Evidence that changes it: the school's signed policy version for that domain.
- **OPS-ALERTING-THRESHOLDS** (DECIDED-PENDING-EVIDENCE). Alert thresholds and on-call routes introduced by specs (README item 'alert thresholds under OPS-ALERTING-001'): 03, 05, 09, 16, 23, 28, 29, 33, 36, 38, 55, 56, 63, 64, 66, 68, 73, 78, 82, 83, 86, 91, 93, 95, 96. **Decided value:** Adopt each spec's stated recommended default as the provisional threshold, routed through the OPS-ALERTING-001 stack (Checkly plus Pushover default, Better Stack fallback) to the solo on-call owner. Invariant breaches page at a threshold of one and are never tuned away: publication without consent read or public projection without PUBLISHED record (03), double open loan for one copy (23), any job_effect_duplicate_total increment (95), any admission without a capability owner or impersonation row without expires_at (82), any committed audit-write failure (03). Age/ratio alerts start at the spec defaults (for example 09: 1 h/24 h indeterminate, 10 min outbox, 2 school days untriaged; 56: provider-effect indeterminate ticket 15 min, page 4 h, payment-class 1 h; 95: pending > 10 min, 3 lease losses in 1 h, lag > 2x interval; 96: accept failures > 5 per invitation per hour or 3x trailing rate; 82: cross-scope denials > 5x trailing 7-day hourly mean, minimum 20/h; 28: > 20 denials per class in 15 min or 3x median after a generation change; 38: open uncertain handover 10 min; 63: stale cue 5 school days; 91: conflicted component 10 school days as a rule value). Evidence that changes it: alert volume and false-positive rate over staging and the 28-day observation window (only age/ratio thresholds may move; invariant pages stay at one).
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-03-1** (DECIDED). Does a later profile give guardians a view of participation, boarding leave or transport status (03, 06, 38 Q2)? **Decided value:** Not in release 1 and not before a guardian-actor profile (LB-04 revision) with feature 21 relationships and counsel's matrix; default staff-only.
- **O-03-3** (DECIDED). Do sports fixtures and house points count as 'results' under BP-ACTIVITY-ACHIEVEMENT-RECORD-001? **Decided value:** No. They stay legacy scoring until separately specified.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

Test pyramid for this feature. Anchor counts come from the Test Coverage Map: D1 6 `SPEC-CASE requirement-trace`; D2 6; D3 6; D4 6; D5 6 (one anchor per `ac_map` entry per task; no AC is closed by another task's evidence).

| Layer | Scope for this feature | Runner / gate |
|---|---|---|
| Unit | Capability and scope helpers, DTO validation bounds, the pure consent/audience/scan decision function, version-conflict and idempotency-key binding logic (Jest in `backend/src/activities/**` and the D2 policy-helper spec). | Jest (backend), Vitest (portal), `flutter test` (only where a Dart anchor exists) |
| Integration (real PostgreSQL) | Real PostgreSQL via the canonical battery: unique `(tenant_id, organization_id, activity_id, learner_id, period_id)` and `(tenant_id, intent_id)` constraints, immutable version tables, replay returns the original row, two-tenant and sibling-leaf read/write isolation, audit row written in the same transaction. | canonical backend verification in Docker (`node scripts/canonical-backend-verification.mjs run` then `check`) |
| Contract (OpenAPI / generated clients) | OpenAPI documents the new DTOs and typed errors (`CONSENT_MISSING`, `CUSTODY_UNRESOLVED`, `AUDIENCE_WIDENED`, `SCAN_UNUSABLE`, `STALE_BASE_VERSION`); old and new clients keep semantics; generated TypeScript/Dart projections regenerated and fresh. | `pnpm --filter backend swagger:export`; gates [25]-[27] (OpenAPI freshness, deterministic export, Dart SDK match); TypeScript projection typecheck gate [23] |
| End-to-end (Playwright) | None required in the draft profile (operations disabled): the portal test asserts no publish control renders; a Playwright journey is added only when a profile enables an operation. | Playwright chromium against a fresh production build, gate [32] |
| Device (Flutter integration) | None: no native surface in the draft profile; a Dart anchor is added with the first native profile. | `flutter test` / integration_test; gate [40] and [58] when a Dart anchor exists |
| Load / performance | Publication p95 <= 800 ms at 20 concurrent publishers; list `limit=100` p95 <= 300 ms; no per-row image fetch on list pages. | measured against the profile budgets (CLAUDE.md rule 7), thresholds are profile evidence |
| Security (authz / IDOR / isolation negative) | IDOR across tenants/leaves for every id in a path; role-label-only actor (`games_master`, `patron`) denied; consent revoked between review and commit; widened audience; unusable scan; replay with changed body; log/response scan for names and image URLs. | Jest negative suites with two tenants and two sibling leaves; semgrep ratchet gate [8]; gate [37] (role rank is never authorization) |

Anchor files (all new test names; an existing test is never reused as an anchor):

| File | Runner | Anchors by task | Status |
|---|---|---|---|
| `backend/src/common/graph-activities-policy-helper.spec.ts` | jest | D2: 6 | declared write path |
| `backend/src/activities/activities-sports-facade.spec.ts` | jest | D3: 1 | declared write path |
| `backend/src/activities/activities-sessions.helpers.spec.ts` | jest | D3: 1 | declared write path |
| `backend/src/activities/activities-authorization.spec.ts` | jest | D3: 3 | declared write path |
| `backend/src/activities/activities.service.spec.ts` | jest | D3: 1 | declared write path |
| `backend/src/activities/activities.controller.spec.ts` | jest | D4: 3 | declared write path |
| `apps/portal/src/pages/activities/ActivitiesDashboard.test.tsx` | vitest | D4: 3 | new file (declared in `new_paths`) |
| `backend/src/common/graph-activities-acceptance.spec.ts` | jest | D5: 6 | declared write path |

**Coverage and mutation expectation.** Mutation proof for each publication anchor: revert the commit-time consent/audience/scan re-read (and the idempotency binding) and watch the D3 and D5 anchors fail, then restore and watch them pass. Backend coverage gate stays 99/99/99/81 (lines/statements/functions/branches); a test that cannot fail does not count (gates [11], [34], [34b] reject assertion-free and vacuous specs; gate [44] requires a behavioural proof for an invokable subject).

**Static and structural gates that must pass:** backend lint and the `tsc` build (ts-jest is transpile-only, so type errors are not caught by unit tests; gate [6]); god-file caps (gates [1]-[4]: backend `*.service.ts` <= 200 lines, `*.controller.ts` <= 150, portal src <= 300, Flutter lib <= 200 - extract to `-helper.ts`/`-guard.ts`); no unbounded `findMany` (gate [5]); DTO runtime validation and column bounds (gates [42], [46], [54]); only applied-schema dependencies (gates [43], [52]); schema changes only via migrations (gate [55]); money and calendar semgrep rules (gates [8], [38]); spec-clause gate [41]. Run the whole mirror with `bash scripts/ci-local-gates.sh` before any claim of done.

**Canonical backend battery.** Check `docker info` first (a dead daemon gives an empty-log false green), then run the canonical backend verification and, immediately before reporting, its `check`; the receipt binds PASS to the exact HEAD and tracked/untracked backend inputs. Run the relevant section of `docs/audit/VERIFICATION.md` before marking any register entry closed.

---

## DevSecOps & Supply Chain

**STRIDE per operation group.** Rows below are the threats this feature adds beyond the platform baseline (SECURITY_SPEC, ADR-005 session boundary, ADR-006 scope).

| Operation group | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
|---|---|---|---|---|---|---|
| Participation record | Coordinator of another school submits a foreign learner id | Body carries a forged `consent_ok` flag | Coordinator denies enrolling the learner | Roster response lists names to unrelated staff | Bulk-looping the endpoint to fill a roster | Role label `patron` treated as enrol authority |
| Event schedule | Stale client replays an old base version | Silent overwrite of another coordinator's time/location | No record of who moved the event | Schedule exposes learner list to public | Rapid reschedule loop notifying many guardians | Schedule change also enrols or authorizes transport |
| Result record / correction | Impersonating the configured corrector | Editing a prior result in place | Correction without actor/source | Result visible publicly before recognition review | Mass result import without bound | Recorder publishes recognition without the capability |
| Recognition and media publication | Publisher acts under a revoked capability | Widening the audience after approval | Publisher denies a publication | Image or name published without current consent | Repeated publish/withdraw churn | Enrolment or result treated as consent |

**OWASP mapping (API Security Top 10 2023 and ASVS 4.0).**

| Item | How this feature addresses it |
|---|---|
| API1 Broken object level authorization | Every id (activity, event, participation, result, recognition, media) is resolved inside `tenant_id` + leaf `organization_id` with a relationship check; foreign ids answer the same not-found body. |
| API3 Broken object property level authorization | Consent, custody and scan facts are never request properties; response DTOs expose the minimum projection per audience. |
| API4 Unrestricted resource consumption | Lists cap at 100; per-actor buckets on mutating and publication routes; no unbounded roster materialisation (INV-TRUTH-006). |
| API5 Broken function level authorization | One capability per operation, checked by the guard and again in the service; no role-rank authority (gate [37]). |
| API6 Unrestricted access to sensitive business flows | Publication is a separate, re-validated, auditable flow with withdrawal and a runbook. |
| ASVS V4 / V8 / V13 | Access control at the data layer, sensitive-data classification for minors' images, API schema validation with runtime DTOs. |

**SAST / DAST / semgrep.** Rules touched or relied on in `.claude/semgrep/brightpath-invariants.yml`: `brightpath-tenant-scope-on-service-id-lookups`, `brightpath-tenant-scope-on-skiproles-lookups`, `brightpath-no-success-false-200-in-controllers`, `brightpath-no-unguarded-console-log`, `brightpath-no-unlocked-count-then-cascade-delete`, `brightpath-no-instant-conversion-of-db-calendar-day` (event dates). The finding count may never exceed `.semgrep-baseline` (gate [8]); new invariants are added as rules there, not as one-off scripts. DAST: authorized active scans only against an allowlisted non-production origin (INV-SEC-019).

**Secrets and keys.** No secret, token or provider credential in code, tests, fixtures, logs or migrations (INV-SEC-001, gate [16]); test data is synthetic; any new configuration is read from the environment through the validated config module, and rotation follows OWNER-OPS-001 / OPS-KEYS-001. Image fetch/serve credentials belong to the file-custody feature; this feature stores only references.

**Dependencies and supply chain.** No new runtime dependency is introduced; any addition needs a licence check (INV-SEC-016), a pinned lockfile entry, CVE policy review, and appears in the SBOM (once feature 80, BPB-SECURITY-KEYS-SUPPLY-CHAIN, delivers the SBOM generator; none exists in `scripts/` or `.github/workflows/` today, only `scripts/check-production-licenses.mjs`) / signed-release impact assessment of the release-trust work (ADR-007). Generated clients (`backend/openapi.json`, `packages/shared`, `packages/dart-sdk`) are regenerated only through the pinned scripts and never hand-edited.

**Least privilege.** The backend uses `service_role` and bypasses RLS, so least privilege is enforced in code: capability + tenant + school-leaf + resource predicates on every query, no caller-selected scope, no role-rank authority. Publication tables get an INSERT/UPDATE grant only for the backend service role; no direct client grant.

---

## Code Quality & Consistency

**Layering.** controller (thin: DTO binding, guards, capability decorator, Swagger) -> service (use case, transaction, idempotency, audit) -> helper/guard files (`-helper.ts`, `-guard.ts`, uncapped) -> Prisma with explicit `tenant_id` and school-leaf predicates. DTOs use class-validator with bounds that fit the columns they write (gate [42]) and every input binding is a runtime-validated class (gates [46], [54]). Errors use the shared error envelope and registered error codes (INV-TRUTH-009: a failed mutation has a visible outcome; no `success:false` with HTTP 200).

**Existing modules to reuse (extend, do not duplicate):**

- `backend/src/activities/activities-access.ts` (role arrays: replace with capability checks, keep the file as the single access map)
- `activities-sessions.helpers.ts` and `activities-session-write.helper.ts` (date/time parsing and session writes - reuse for event versions)
- `activities-participation-scope.helper.ts` and `activities-house-scope.helper.ts` (scope resolution - extend with the leaf predicate)
- `backend/src/common/dto/pagination.dto.ts` (`PaginationQueryDto`, cursor lists capped at 100)
- `apps/portal/src/pages/activities/ActivitiesDashboard.tsx` (the only portal page in the D4 write set)

**Declared write-path footprint of the D3 task** (from `PRODUCT_DEVELOPMENT_TASKS.json`; nothing outside these paths may change): `backend/src/activities/` (29 files); `backend/src/activities/dto/` (1 files).

**New code to add:**

- `backend/src/common/graph-activities-policy-helper.ts` (D2): pure decision function over consent, audience and scan facts, no I/O
- Versioned event/result/recognition/media services split into `*-helper.ts` files to respect the 200-line service cap
- Typed error classes and registered error codes for each refusal reason
- Portal component tests next to the page (`ActivitiesDashboard.test.tsx`)

**Naming and consistency.** Files are kebab-case with role suffixes (`*.controller.ts`, `*.service.ts`, `*-helper.ts`, `*.dto.ts`, `*.spec.ts`); DTO class names end in `Dto`; operation vocabulary is `catalogue_operation_id`, `intent_id`, `request_id`, `idempotency_key`, `effect_id` (never a bare `operation_id`); dates are school-calendar days resolved once from the tenant timezone; money (where present) is exact minor units. Web code uses MUI `sx`/`styled()` only (gate [49]); the portal uses `@brightpath/shared/api` and never calls Supabase for business data. Generated code (`backend/openapi.json`, `packages/*` generated files, `apps/portal/src/integrations/supabase/*`, `supabase/config.toml`) is never hand-edited.

- House points, leaderboards and sports team code stay untouched by this feature (legacy behaviour), except that team membership has the learner-record lifecycle of FR-011 to FR-017 and a team is created from the New team entry under FR-024 of the 2026-12-31 addendum.

---

## UX Content, Design System & Accessibility

**Design system.** Web: MUI v7 components with `sx`/`styled()` and the portal theme tokens (spacing, palette, typography); no Tailwind in new web code. Native (later profile only): Flutter Material 3 / Cupertino, no WebView. Information architecture follows `docs/architecture/ROUTE_CLASSIFICATION.md`. Activities live under the existing portal Activities area; publication screens are separate routes behind their own capability so they never appear in a coordinator's default navigation.

**Copy and microcopy.** Plain language, one idea per message, every error says what happened and what to do next, no blame, no internal codes in the visible text (codes appear only as a support reference). Registered messages for this feature:

| Situation | User-facing copy (English, draft profile) |
|---|---|
| Participation refused: consent missing | We can't add this learner yet. The required consent isn't on record. Ask the guardian to complete it, then try again. |
| Participation refused: custody unresolved | We can't confirm who may consent for this learner. Check the guardian record or contact the safeguarding lead. |
| Schedule conflict | Someone else changed this event after you opened it. Review both versions and choose what to keep. |
| Result stays private | This result is private. Nothing is shown publicly until recognition is published separately. |
| Publication blocked: consent changed | Consent for this learner changed after review. Publication was stopped. Review the current consent and submit again. |
| Publication blocked: audience widened | The audience is wider than the consent allows. Choose an audience the consent covers. |
| Media blocked: scan not usable | This image can't be published because its safety check is not complete. It stays private. |
| Online only | You're offline. Nothing was saved. Reconnect and try again. |

**Localisation and RTL readiness.** The draft profile is English-only (OWNER-UX-001); all strings live in message catalogues keyed by id so later locales add translations without code changes; layouts use logical properties (`margin-inline`, `padding-inline`) so right-to-left scripts do not need a redesign; names, dates and numbers use locale-aware formatters with the school timezone; no string concatenation of sentence fragments. No language availability is claimed by this file.

**Responsive and low-bandwidth behaviour.** Lists are cursor-paged at <= 100 rows, show text first, load no learner image on list pages, use skeletons rather than spinners, and keep the dashboard chunk lazy-loaded; mutating forms submit once and show an explicit "not confirmed" state on network loss.

**WCAG 2.2 AA checks and how they are tested.**

- Dialogs for publish, withdraw and correction are keyboard-complete with focus return; status chips (`Not published`, `Published`, `Withdrawn`) carry text.
- The consent-changed blocking error is announced through a live region and states the next step.
- Keyboard-only walkthrough, visible focus, no focus traps in dialogs, logical tab order, target size >= 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception), contrast >= 4.5:1 text and 3:1 UI, status never by colour alone, labels and error text programmatically associated, live regions for async outcomes; verified by Vitest + Testing Library role/label queries, an axe pass in the existing Playwright accessibility spec pattern (`apps/portal/e2e/accessibility.spec.ts`), and a manual screen-reader pass recorded as profile evidence (BP-GLOBAL-AC-008).

---

## Compliance & Data Governance

**Data classes and minimisation.** Collect only what the operation needs; a field absent from the approved data inventory is not collected (FIRST_SCHOOL_PORTAL_V1 section 5 lists what V1 does not collect).

| Data class | Fields | Lawful basis / consent | Retention and deletion | Subject access / export |
|---|---|---|---|---|
| Learner identity | name, learner number, activity, period | School's education purpose; counsel matrix (LB-08) | History retained; period set by counsel | Through the school as controller (manual in release 1) |
| Participation / result | participation status, result value, source reference | School purpose; no consent needed for private record unless matrix says so | Retained as history; no cascade delete | Through the school |
| Public recognition | minimized projection (e.g. first name, achievement) | Explicit learner-purpose consent, current at publication | Removed from public view at withdrawal; record kept | Through the school; withdrawal is attributable |
| Minor's image | media object reference only | Explicit learner-purpose consent; scan usable | Reference removed at withdrawal; custody rules in file feature | Through the school |
| Consent / custody references | reference ids only | Owned by consent feature | Per consent feature | Per consent feature |

**Lawful basis and consent.** Set by the legal and data-class matrix of the school's jurisdiction (LB-08, SECURITY_SPEC section 3); no basis, period or deadline is invented here and no real learner or staff data enters any environment, staging included, until the matrix exists. The school is the controller and BrightPath acts on its written instruction.

**Retention and deletion.** Periods are counsel-set planning values; history is retained by design (no cascading deletes of academic, financial, safeguarding or audit history); deletion periods must exceed the longest backup age-out or the procedure must purge backups on request (LB-08-RIGHTS-INCIDENT).

**Subject access, correction, restriction, erasure.** Handled manually through the school as controller in release 1 (BP-RIGHTS-* rows are list B, disabled), performed through an enabled product operation where one exists and otherwise by holding the record restricted; this is a planning assumption until counsel accepts it, not a legal conclusion.

**Cross-border transfer and processors.** Hosting regions and the subprocessor list are chosen once under LB-08-SUBPROCESSORS after counsel's transfer analysis; this feature adds no new processor.

**Audit trail.** Every protected mutation writes a required, redacted audit fact atomically with the effect (BP-AUDIT-WRITE-001); audit search is authorized and scope-limited (BP-AUDIT-SEARCH-001); audit retention is a counsel-set value.

- Public recognition and media of minors are the highest-risk output of this family; the platform ships default-off and the school's safeguarding policy decides whether any public output exists at all.

---

## Documentation & Support

- **API documentation:** Swagger decorators on every controller and DTO (`@ApiOperation`, `@ApiResponse` for each typed error); `backend/openapi.json` regenerated with `pnpm --filter backend swagger:export`; generated clients refreshed through the pinned scripts; operation entries carry the `catalogue_operation_id` once LB-09 assigns it.
- Coordinator guide: scheduling, enrolling with consent, recording results, and why publishing is a separate step (plain-language, English draft profile).
- Publisher guide and runbook: reviewing consent, publishing, withdrawing, and the "mis-published image" procedure.
- Admin note: the operations are disabled under FIRST_SCHOOL_PORTAL_V1 and what enabling them requires (profile, policy, file custody).
- Training material: one-page cheat sheet on the three separate outcomes (participation, result, publication).
- **Release notes and living references:** release note entry stating the enabled/disabled state under the active release profile (never an availability claim beyond the profile); `docs/architecture/RBAC.md` and the route/operation inventory updated when capabilities or routes change; register cells changed only through the governed rebind.
- **Support routes:** the school administrator contacts the BrightPath operator through the controlled-release support channel defined with OWNER-OPS-001; operator runbooks above are the escalation path; support staff see operation metadata, never protected content.

---

## Blueprint Reconciliation

BLUEPRINT.md spans behind this feature are the department table row `BP-DEPT-ACTIVITY-001` (section 5) and the family boundary sentence in section 5.2 ("Activities: participation, achievement, images and public recognition are separate consented/versioned outcomes..."), reconciled as candidate BP-CAND-0161. Both are NORMATIVE and ACCEPTED in `BLUEPRINT_RECONCILIATION.json`; the canonical Blueprint admission (`INV-VERIFY-056`) is still pending (`independent_review` is null), so nothing here is canonically approved.

| Candidate | Reviewed outcome | Blueprint spans | Disposition | Requirements in this feature |
|---|---|---|---|---|
| BP-CAND-0161 | Activity participation, achievement and publication remain separate. | BP-SPAN-0261 (BLUEPRINT.md L1418-1419, 5. Candidate Department Outcomes); BP-SPAN-0273 (BLUEPRINT.md L1453-1456, 5.2 Family-specific safety boundaries) | ACCEPTED | `BP-ACTIVITY-ACHIEVEMENT-RECORD-001`, `BP-ACTIVITY-EVENT-SCHEDULE-001`, `BP-ACTIVITY-MEDIA-PUBLISH-001`, `BP-ACTIVITY-PARTICIPATION-001`, `BP-ACTIVITY-PARTICIPATION-RECORD-001`, `BP-ACTIVITY-RECOGNITION-PUBLISH-001` |

### Contradictions and resolutions

| # | BLUEPRINT.md statement / PRODUCT_SPEC position | Conflict with | Resolution | Status |
|---|---|---|---|---|
| 1 | Blueprint section 5 lists Activities as a department outcome needing "separately approved safeguarding, eligibility, consent, media, transport and publication policy". | FIRST_SCHOOL_PORTAL_V1 section 2/3 and LB-04: first cohort is a staff-only day school; none of the six rows is in list A, B or C. | The family is specified in full but ships disabled; no policy value is invented here. Enabling needs a later profile and the school's safeguarding policy. | RESOLVED (scope) / OPEN (policy values: LB-07 school policy, LB-08 legal matrix) |
| 2 | Blueprint 5.2 says recording a result "does not publish a learner identity or infer merit, ability or conduct". | Live code: `activity_assessments.photos Json?`, `engagement_level` and free-text `observations` live on one row with the result-like data; `sports_events` stores result and score on the event. | Stop writing photos on the assessment row; move result values to versioned result records; remove any derived "engagement"/merit label from public projections. Tracked as migration debt in Data Model Requirements. | RESOLVED (design); implementation pending D3 |
| 3 | CLAUDE.md surface table routes daily operations to native apps; the route table classes `/support/sports` as APP. | FIRST_SCHOOL_PORTAL_V1 is portal-only (D3.6) and OWNER-UX-001 keeps native for later. | Portal pages are authoritative for this feature in V1-era profiles; a native coordinator screen is out of scope until a native profile exists. | OPEN: OWNER-UX-001 (surface), native release profile |
| 4 | Blueprint implies media can be attached to results (images in 5.2). | OWNER-FILE-001: no uploads in V1; BP-FILE-* rows are list B and disabled. | Media publication depends on file custody and scan facts that do not exist in the V1 profile; the media operation stays disabled with the file family. | RESOLVED (dependency) / OPEN: OWNER-FILE-001 |
| 5 | BP-CAND-0161 is shared by six requirements, each owning one criterion (`BP-ACTIVITY-*-AC-001`). | PRODUCT_DEVELOPMENT_PLAN: "Each phase requires its own evidence and cannot close another phase". | One scenario per AC with its own anchor in each of D1..D5; no AC is closed by another's evidence. | RESOLVED |

---

## Acceptance Criteria (Gherkin)

### US-03.1 — Keep participation, achievement and publication as separate operations

#### Scenario: Separation control: record an authorized participation/result without publishing name/photo (`BP-ACTIVITY-PARTICIPATION-AC-001`, `BP-ACTIVITY-PARTICIPATION-001`)
*   **Given** an authorized staff member in the school leaf scope and a learner with a recorded participation and result
*   **When** the staff member records the participation or result, and a separate publication operation is later attempted for the learner name or photo
*   **Then** the system must record an authorized participation/result without publishing name/photo
*   **And** a separate publication operation must validate current consent, audience and safeguarding policy, including revocation between review and publication

---

### US-03.2 — Record one learner's consented participation

#### Scenario: Participation record: missing consent/custody/eligibility refuses participation (`BP-ACTIVITY-PARTICIPATION-RECORD-AC-001`, `BP-ACTIVITY-PARTICIPATION-RECORD-001`)
*   **Given** a learner who may lack consent, custody or eligibility, an activity in the same school leaf scope and an authorized coordinator
*   **When** the coordinator records the learner's participation, replays the request, or withdraws the participation
*   **Then** missing consent/custody/eligibility refuses participation
*   **And** replay creates one enrollment and withdrawing participation does not fabricate a conduct or ability judgment

---

### US-03.3 — Schedule or change an activity or event

#### Scenario: Event schedule: scheduling an event does not enroll learners, authorize transport, collect media consent or publish (`BP-ACTIVITY-EVENT-SCHEDULE-AC-001`, `BP-ACTIVITY-EVENT-SCHEDULE-001`)
*   **Given** an activity or event in the coordinator's school leaf scope with a current schedule version
*   **When** the coordinator creates or changes the event schedule
*   **Then** scheduling an event does not enroll learners, authorize transport, collect media consent or publish identities
*   **And** conflicted schedule changes preserve the prior version and notify only through separate admitted delivery

---

### US-03.4 — Record an attributable result or achievement

#### Scenario: Achievement record: a recorded result creates no public recognition or inferred merit/conduct label (`BP-ACTIVITY-ACHIEVEMENT-RECORD-AC-001`, `BP-ACTIVITY-ACHIEVEMENT-RECORD-001`)
*   **Given** a recorded participation and an authorized recorder
*   **When** the recorder records a result or corrects a recorded result
*   **Then** a recorded result creates no public recognition or inferred merit/conduct label
*   **And** stale-source correction preserves prior results and requires the configured actor

---

### US-03.5 — Publish or withdraw one public recognition projection

#### Scenario: Recognition publication: a result can remain private while recognition is withheld (`BP-ACTIVITY-RECOGNITION-PUBLISH-AC-001`, `BP-ACTIVITY-RECOGNITION-PUBLISH-001`)
*   **Given** a private recorded result with recognition withheld and a publisher holding the recognition capability
*   **When** the publisher publishes a recognition projection or withdraws a published one
*   **Then** a result can remain private while recognition is withheld
*   **And** publication minimizes identity, verifies current consent and supports attributable withdrawal without rewriting the result

---

### US-03.6 — Publish one specific media object under current consent

#### Scenario: Media publication: activity enrollment or a result cannot authorize an image publication (`BP-ACTIVITY-MEDIA-PUBLISH-AC-001`, `BP-ACTIVITY-MEDIA-PUBLISH-001`)
*   **Given** one specific media object in a usable scan state, a learner with a participation record and a publisher
*   **When** the publisher attempts to publish that media object to an audience
*   **Then** activity enrollment or a result cannot authorize an image publication
*   **And** revoked consent, unusable scan state and widened audience deny publication while retaining lawful private evidence

---

---

## Test Coverage Map

One row per `ac_map` entry of every graph task (anchors are mirrored in `features/anchors/BPA-ACTIVITIES.json`). `SPEC-CASE requirement-trace` is the only anchor kind allowed for the D1 specification task. Every D2-D5 anchor names a new test case that proves the whole criterion; the existing specs in the declared files cover legacy behaviour and, at most, fragments of a criterion, so none is reused as an anchor. Test name convention: `describe("<FID> <Dn>")` + `it("<AC id>: <scenario title>")`.

| Scenario | Task | Requirement | AC | Executable anchor |
|---|---|---|---|---|
| Achievement record: a recorded result creates no public recognition or inferred merit/conduct label | D1 | `BP-ACTIVITY-ACHIEVEMENT-RECORD-001` | `BP-ACTIVITY-ACHIEVEMENT-RECORD-AC-001` | `SPEC-CASE requirement-trace` |
| Event schedule: scheduling an event does not enroll learners, authorize transport, collect media consent or publish | D1 | `BP-ACTIVITY-EVENT-SCHEDULE-001` | `BP-ACTIVITY-EVENT-SCHEDULE-AC-001` | `SPEC-CASE requirement-trace` |
| Media publication: activity enrollment or a result cannot authorize an image publication | D1 | `BP-ACTIVITY-MEDIA-PUBLISH-001` | `BP-ACTIVITY-MEDIA-PUBLISH-AC-001` | `SPEC-CASE requirement-trace` |
| Separation control: record an authorized participation/result without publishing name/photo | D1 | `BP-ACTIVITY-PARTICIPATION-001` | `BP-ACTIVITY-PARTICIPATION-AC-001` | `SPEC-CASE requirement-trace` |
| Participation record: missing consent/custody/eligibility refuses participation | D1 | `BP-ACTIVITY-PARTICIPATION-RECORD-001` | `BP-ACTIVITY-PARTICIPATION-RECORD-AC-001` | `SPEC-CASE requirement-trace` |
| Recognition publication: a result can remain private while recognition is withheld | D1 | `BP-ACTIVITY-RECOGNITION-PUBLISH-001` | `BP-ACTIVITY-RECOGNITION-PUBLISH-AC-001` | `SPEC-CASE requirement-trace` |
| Achievement record: a recorded result creates no public recognition or inferred merit/conduct label | D2 | `BP-ACTIVITY-ACHIEVEMENT-RECORD-001` | `BP-ACTIVITY-ACHIEVEMENT-RECORD-AC-001` | `JEST-CASE backend/src/common/graph-activities-policy-helper.spec.ts::BPA-ACTIVITIES D2 BP-ACTIVITY-ACHIEVEMENT-RECORD-AC-001: Achievement record: a recorded result creates no public recognition or inferred merit/conduct label` |
| Event schedule: scheduling an event does not enroll learners, authorize transport, collect media consent or publish | D2 | `BP-ACTIVITY-EVENT-SCHEDULE-001` | `BP-ACTIVITY-EVENT-SCHEDULE-AC-001` | `JEST-CASE backend/src/common/graph-activities-policy-helper.spec.ts::BPA-ACTIVITIES D2 BP-ACTIVITY-EVENT-SCHEDULE-AC-001: Event schedule: scheduling an event does not enroll learners, authorize transport, collect media consent or publish` |
| Media publication: activity enrollment or a result cannot authorize an image publication | D2 | `BP-ACTIVITY-MEDIA-PUBLISH-001` | `BP-ACTIVITY-MEDIA-PUBLISH-AC-001` | `JEST-CASE backend/src/common/graph-activities-policy-helper.spec.ts::BPA-ACTIVITIES D2 BP-ACTIVITY-MEDIA-PUBLISH-AC-001: Media publication: activity enrollment or a result cannot authorize an image publication` |
| Separation control: record an authorized participation/result without publishing name/photo | D2 | `BP-ACTIVITY-PARTICIPATION-001` | `BP-ACTIVITY-PARTICIPATION-AC-001` | `JEST-CASE backend/src/common/graph-activities-policy-helper.spec.ts::BPA-ACTIVITIES D2 BP-ACTIVITY-PARTICIPATION-AC-001: Separation control: record an authorized participation/result without publishing name/photo` |
| Participation record: missing consent/custody/eligibility refuses participation | D2 | `BP-ACTIVITY-PARTICIPATION-RECORD-001` | `BP-ACTIVITY-PARTICIPATION-RECORD-AC-001` | `JEST-CASE backend/src/common/graph-activities-policy-helper.spec.ts::BPA-ACTIVITIES D2 BP-ACTIVITY-PARTICIPATION-RECORD-AC-001: Participation record: missing consent/custody/eligibility refuses participation` |
| Recognition publication: a result can remain private while recognition is withheld | D2 | `BP-ACTIVITY-RECOGNITION-PUBLISH-001` | `BP-ACTIVITY-RECOGNITION-PUBLISH-AC-001` | `JEST-CASE backend/src/common/graph-activities-policy-helper.spec.ts::BPA-ACTIVITIES D2 BP-ACTIVITY-RECOGNITION-PUBLISH-AC-001: Recognition publication: a result can remain private while recognition is withheld` |
| Achievement record: a recorded result creates no public recognition or inferred merit/conduct label | D3 | `BP-ACTIVITY-ACHIEVEMENT-RECORD-001` | `BP-ACTIVITY-ACHIEVEMENT-RECORD-AC-001` | `JEST-CASE backend/src/activities/activities-sports-facade.spec.ts::BPA-ACTIVITIES D3 BP-ACTIVITY-ACHIEVEMENT-RECORD-AC-001: Achievement record: a recorded result creates no public recognition or inferred merit/conduct label` |
| Event schedule: scheduling an event does not enroll learners, authorize transport, collect media consent or publish | D3 | `BP-ACTIVITY-EVENT-SCHEDULE-001` | `BP-ACTIVITY-EVENT-SCHEDULE-AC-001` | `JEST-CASE backend/src/activities/activities-sessions.helpers.spec.ts::BPA-ACTIVITIES D3 BP-ACTIVITY-EVENT-SCHEDULE-AC-001: Event schedule: scheduling an event does not enroll learners, authorize transport, collect media consent or publish` |
| Media publication: activity enrollment or a result cannot authorize an image publication | D3 | `BP-ACTIVITY-MEDIA-PUBLISH-001` | `BP-ACTIVITY-MEDIA-PUBLISH-AC-001` | `JEST-CASE backend/src/activities/activities-authorization.spec.ts::BPA-ACTIVITIES D3 BP-ACTIVITY-MEDIA-PUBLISH-AC-001: Media publication: activity enrollment or a result cannot authorize an image publication` |
| Separation control: record an authorized participation/result without publishing name/photo | D3 | `BP-ACTIVITY-PARTICIPATION-001` | `BP-ACTIVITY-PARTICIPATION-AC-001` | `JEST-CASE backend/src/activities/activities-authorization.spec.ts::BPA-ACTIVITIES D3 BP-ACTIVITY-PARTICIPATION-AC-001: Separation control: record an authorized participation/result without publishing name/photo` |
| Participation record: missing consent/custody/eligibility refuses participation | D3 | `BP-ACTIVITY-PARTICIPATION-RECORD-001` | `BP-ACTIVITY-PARTICIPATION-RECORD-AC-001` | `JEST-CASE backend/src/activities/activities.service.spec.ts::BPA-ACTIVITIES D3 BP-ACTIVITY-PARTICIPATION-RECORD-AC-001: Participation record: missing consent/custody/eligibility refuses participation` |
| Recognition publication: a result can remain private while recognition is withheld | D3 | `BP-ACTIVITY-RECOGNITION-PUBLISH-001` | `BP-ACTIVITY-RECOGNITION-PUBLISH-AC-001` | `JEST-CASE backend/src/activities/activities-authorization.spec.ts::BPA-ACTIVITIES D3 BP-ACTIVITY-RECOGNITION-PUBLISH-AC-001: Recognition publication: a result can remain private while recognition is withheld` |
| Achievement record: a recorded result creates no public recognition or inferred merit/conduct label | D4 | `BP-ACTIVITY-ACHIEVEMENT-RECORD-001` | `BP-ACTIVITY-ACHIEVEMENT-RECORD-AC-001` | `JEST-CASE backend/src/activities/activities.controller.spec.ts::BPA-ACTIVITIES D4 BP-ACTIVITY-ACHIEVEMENT-RECORD-AC-001: Achievement record: a recorded result creates no public recognition or inferred merit/conduct label` |
| Event schedule: scheduling an event does not enroll learners, authorize transport, collect media consent or publish | D4 | `BP-ACTIVITY-EVENT-SCHEDULE-001` | `BP-ACTIVITY-EVENT-SCHEDULE-AC-001` | `JEST-CASE backend/src/activities/activities.controller.spec.ts::BPA-ACTIVITIES D4 BP-ACTIVITY-EVENT-SCHEDULE-AC-001: Event schedule: scheduling an event does not enroll learners, authorize transport, collect media consent or publish` |
| Media publication: activity enrollment or a result cannot authorize an image publication | D4 | `BP-ACTIVITY-MEDIA-PUBLISH-001` | `BP-ACTIVITY-MEDIA-PUBLISH-AC-001` | `VITEST-CASE apps/portal/src/pages/activities/ActivitiesDashboard.test.tsx::BPA-ACTIVITIES D4 BP-ACTIVITY-MEDIA-PUBLISH-AC-001: Media publication: activity enrollment or a result cannot authorize an image publication` |
| Separation control: record an authorized participation/result without publishing name/photo | D4 | `BP-ACTIVITY-PARTICIPATION-001` | `BP-ACTIVITY-PARTICIPATION-AC-001` | `VITEST-CASE apps/portal/src/pages/activities/ActivitiesDashboard.test.tsx::BPA-ACTIVITIES D4 BP-ACTIVITY-PARTICIPATION-AC-001: Separation control: record an authorized participation/result without publishing name/photo` |
| Participation record: missing consent/custody/eligibility refuses participation | D4 | `BP-ACTIVITY-PARTICIPATION-RECORD-001` | `BP-ACTIVITY-PARTICIPATION-RECORD-AC-001` | `JEST-CASE backend/src/activities/activities.controller.spec.ts::BPA-ACTIVITIES D4 BP-ACTIVITY-PARTICIPATION-RECORD-AC-001: Participation record: missing consent/custody/eligibility refuses participation` |
| Recognition publication: a result can remain private while recognition is withheld | D4 | `BP-ACTIVITY-RECOGNITION-PUBLISH-001` | `BP-ACTIVITY-RECOGNITION-PUBLISH-AC-001` | `VITEST-CASE apps/portal/src/pages/activities/ActivitiesDashboard.test.tsx::BPA-ACTIVITIES D4 BP-ACTIVITY-RECOGNITION-PUBLISH-AC-001: Recognition publication: a result can remain private while recognition is withheld` |
| Achievement record: a recorded result creates no public recognition or inferred merit/conduct label | D5 | `BP-ACTIVITY-ACHIEVEMENT-RECORD-001` | `BP-ACTIVITY-ACHIEVEMENT-RECORD-AC-001` | `JEST-CASE backend/src/common/graph-activities-acceptance.spec.ts::BPA-ACTIVITIES D5 BP-ACTIVITY-ACHIEVEMENT-RECORD-AC-001: Achievement record: a recorded result creates no public recognition or inferred merit/conduct label` |
| Event schedule: scheduling an event does not enroll learners, authorize transport, collect media consent or publish | D5 | `BP-ACTIVITY-EVENT-SCHEDULE-001` | `BP-ACTIVITY-EVENT-SCHEDULE-AC-001` | `JEST-CASE backend/src/common/graph-activities-acceptance.spec.ts::BPA-ACTIVITIES D5 BP-ACTIVITY-EVENT-SCHEDULE-AC-001: Event schedule: scheduling an event does not enroll learners, authorize transport, collect media consent or publish` |
| Media publication: activity enrollment or a result cannot authorize an image publication | D5 | `BP-ACTIVITY-MEDIA-PUBLISH-001` | `BP-ACTIVITY-MEDIA-PUBLISH-AC-001` | `JEST-CASE backend/src/common/graph-activities-acceptance.spec.ts::BPA-ACTIVITIES D5 BP-ACTIVITY-MEDIA-PUBLISH-AC-001: Media publication: activity enrollment or a result cannot authorize an image publication` |
| Separation control: record an authorized participation/result without publishing name/photo | D5 | `BP-ACTIVITY-PARTICIPATION-001` | `BP-ACTIVITY-PARTICIPATION-AC-001` | `JEST-CASE backend/src/common/graph-activities-acceptance.spec.ts::BPA-ACTIVITIES D5 BP-ACTIVITY-PARTICIPATION-AC-001: Separation control: record an authorized participation/result without publishing name/photo` |
| Participation record: missing consent/custody/eligibility refuses participation | D5 | `BP-ACTIVITY-PARTICIPATION-RECORD-001` | `BP-ACTIVITY-PARTICIPATION-RECORD-AC-001` | `JEST-CASE backend/src/common/graph-activities-acceptance.spec.ts::BPA-ACTIVITIES D5 BP-ACTIVITY-PARTICIPATION-RECORD-AC-001: Participation record: missing consent/custody/eligibility refuses participation` |
| Recognition publication: a result can remain private while recognition is withheld | D5 | `BP-ACTIVITY-RECOGNITION-PUBLISH-001` | `BP-ACTIVITY-RECOGNITION-PUBLISH-AC-001` | `JEST-CASE backend/src/common/graph-activities-acceptance.spec.ts::BPA-ACTIVITIES D5 BP-ACTIVITY-RECOGNITION-PUBLISH-AC-001: Recognition publication: a result can remain private while recognition is withheld` |

---

## Agent implementation request

Copy when asking the implementing agent to build this feature (`@` this file):

```text
Implement Feature 03 from @features/feature-03-activities.md on branch `feature/03-activities` for graph feature BPA-ACTIVITIES.

Follow the layer order of the graph tasks: D2 (non-activating policy-input and target-contract boundary in backend/src/common/graph-activities-policy-helper.ts) -> D3 (backend primitives under backend/src/activities, migrations, DTOs, regenerate backend/openapi.json and the Dart/TypeScript projections through the pinned scripts) -> D4 (joined journey: portal page apps/portal/src/pages/activities) -> D5 (acceptance in backend/src/common/graph-activities-acceptance.spec.ts).
Create every test named in the Test Coverage Map using the exact fullName `<FID> <Dn> <AC id>: <scenario title>` (describe `<FID> <Dn>`, it `<AC id>: <scenario title>`). Run the canonical backend verification (docker-verify) and the portal Vitest suite before finishing.
Every query predicates tenant_id and the school leaf organization_id; no role label grants an operation; publication operations re-read consent, custody and scan state at commit.
Do not enable any operation in a release profile and do not invent policy values; those are owner/school decisions (LB-04, LB-07, LB-08, OWNER-FILE-001).
Do not implement behaviour not in this spec. Update the living references and the graph completion record in the same change.
```

**Reference updates for this feature:** `docs/architecture/RBAC.md` (capabilities), `docs/architecture/specs/API_DESIGN_SPEC.md` (only if the contract rules change), `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` (cell updates only through the governed rebind).

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPA-ACTIVITIES.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPA-ACTIVITIES`: `backend/src/activities/activities.helper.ts`

---

## Definition of Done

- [ ] every anchor in the Test Coverage Map implemented and passing in its canonical check (D1 trace; D2-D5 Jest/Vitest)
- [ ] migrations applied and reversible; `backend/openapi.json` and generated TypeScript/Dart projections regenerated and freshness checks green
- [ ] isolation / authorization negative tests pass: second tenant, sibling school leaf, wrong capability, role-label-only actor, revoked capability
- [ ] publication operations proven to re-read consent, custody and scan state at commit (mutation proof: revert the re-read, watch the anchor fail, restore)
- [ ] UX states (loading, empty, error, denied, conflict, online-only) and WCAG 2.2 AA verified on the portal screens; no publish control renders while the operations are disabled
- [ ] audit facts atomic with every mutation; telemetry carries no learner names, images or free text
- [ ] docs and living reference updated; graph product completion recorded; release-profile status updated (still disabled for FIRST_SCHOOL_PORTAL_V1)

---

## Out of Scope

- Transport authorization for events (see graph feature BPA-TRANSPORT and its feature file in this series).
- Collection, storage and revocation mechanics of learner-purpose consent and guardian custody (graph feature BPA-IDENTITY-RELATIONSHIPS); this feature only consumes verified consent facts.
- File reservation, upload, scanning and signed-URL issuance (graph features BPB-API-FILE-ISSUANCE and BPB-WORKFLOW-FILES-OFFLINE-JOBS; OWNER-FILE-001 keeps uploads off in V1).
- Guardian notification, push and announcement delivery for event changes (graph feature BPA-COMMUNICATION-MODERATION; LB-07-COMMS keeps messaging absent in V1).
- House points, sports leaderboards and fixtures as scoring games: legacy behaviour unchanged unless a later spec covers it; no ranking or merit inference is added here.
- Attendance at an activity session beyond the participation record (the shared attendance journey is feature-01-academic-publication).
- Native (Flutter) coordinator screens and native offline queues.
- Any claim of country, institution-type, language or provider availability.
- LMS badges and course recognition (see [Feature 63 — LMS Analytics and Recognition](feature-63-lms-analytics-recognition.md)); this feature covers activity results only.

---

## Release Status

| Requirement | Register profile | FIRST_SCHOOL_PORTAL_V1 status |
|---|---|---|
| `BP-ACTIVITY-ACHIEVEMENT-RECORD-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in FIRST_SCHOOL_PORTAL_V1 (full-scope proposal row, disabled; no reachable success path) |
| `BP-ACTIVITY-EVENT-SCHEDULE-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in FIRST_SCHOOL_PORTAL_V1 (full-scope proposal row, disabled; no reachable success path) |
| `BP-ACTIVITY-MEDIA-PUBLISH-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in FIRST_SCHOOL_PORTAL_V1 (full-scope proposal row, disabled; no reachable success path) |
| `BP-ACTIVITY-PARTICIPATION-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in FIRST_SCHOOL_PORTAL_V1 (full-scope proposal row, disabled; no reachable success path) |
| `BP-ACTIVITY-PARTICIPATION-RECORD-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in FIRST_SCHOOL_PORTAL_V1 (full-scope proposal row, disabled; no reachable success path) |
| `BP-ACTIVITY-RECOGNITION-PUBLISH-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in FIRST_SCHOOL_PORTAL_V1 (full-scope proposal row, disabled; no reachable success path) |

FIRST_SCHOOL_PORTAL_V1 (draft, unapproved) enables none of these rows: all six are full-scope proposal rows and the planning default school is staff-only with no extra-curricular claims. Rows waiting on owner decisions: the school's safeguarding, eligibility, consent, media and publication policy (LB-07 / LB-08), the file-custody decision for media (OWNER-FILE-001) and the surface decision for coordinators (OWNER-UX-001). Post-launch: all six rows, together with the consent/custody and file prerequisites, in a later profile that adds guardian and learner actors. Until then the corresponding routes, navigation and jobs are absent or denied at the server.

**Global-criterion applicability (BP-GLOBAL-AC-013).** Register cells read on 2026-10-09 from `PRODUCT_REQUIREMENT_REGISTER.csv`: `BP-ACTIVITY-ACHIEVEMENT-RECORD-001`, `BP-ACTIVITY-EVENT-SCHEDULE-001`, `BP-ACTIVITY-MEDIA-PUBLISH-001`, `BP-ACTIVITY-PARTICIPATION-001`, `BP-ACTIVITY-PARTICIPATION-RECORD-001`, `BP-ACTIVITY-RECOGNITION-PUBLISH-001` (FULL_SCOPE_PROPOSAL_UNAPPROVED): PENDING cells BP-GLOBAL-AC-001, 002, 003, 004, 005, 006, 007, 008, 009, 010, 011, 012. A `PENDING` cell blocks activation of its row in any profile. Before a profile may enable a row of this feature, every PENDING cell of that row MUST be resolved to `APPLIES` with the evidence named in this spec or to `N/A:<decision-receipt-ref>` (for example an RG-* receipt group of OWNER_DECISIONS_2026-10-07, effective only once TRUST-R2 has landed); a bare `N/A`, a family-level inheritance or an omitted cell is not acceptable. This spec does not resolve any cell; the register changes only through the governed rebind.

**Activation blockers from the register (generated).** 6 of the 6 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? The three parts below answer it; where the honest answer is "not in this release profile", that is stated rather than implied.

### 1. Specification integrity

What objective evidence shows this file is the correct, current, complete-enough expression of the approved outcome:

| Claim | Objective evidence |
|---|---|
| Requirement and AC text | 6 requirements and 6 acceptance-criterion rows copied from `PRODUCT_SPEC.md` by id (FR list, Gherkin and Test Coverage Map cite every id); their `APPROVED_REQUIREMENT` label is a preparer's label, not approval (independent review of the Blueprint reconciliation is still null, `INV-VERIFY-056`). |
| Blueprint basis | 2 NORMATIVE spans in 1 ACCEPTED candidates of `BLUEPRINT_RECONCILIATION.json`, listed with line ranges in Blueprint Reconciliation; contradictions are resolved or OPEN with a decision id. |
| Owner position | LB-04 (planning default: staff-only day school, no extra-curricular claims) and LB-07-COMMS/OWNER-FILE-001 (no messaging, no uploads in V1) place all six rows outside FIRST_SCHOOL_PORTAL_V1; PRODUCT_SPEC scenario BP-CAND-0161 is the only criterion source. |
| Observed code reality | `backend/src/activities` role-array guards, `activity_participation` (tenant-only), `activity_assessments.photos Json?` and `sports_events` result/score were read in the live repo; none models consent, custody, publication or versions. |
| Constraints | ADR-006 school-leaf scope, ADR-007 operation catalogue, CLAUDE.md rules 3, 6 and 8, INV-TENANCY-001, INV-AUTHZ-001/025, INV-CONC-002/008. |

What would prove this specification wrong (falsifiers - any one returns the work to the earliest affected phase before code or tests are made green against it):

- A school safeguarding policy or counsel states that participation records themselves need guardian consent before any recording (changes the ordering in the participation story).
- Counsel in the school's jurisdiction forbids any public recognition or image of minors, or requires a different consent model (revocation window, dual consent).
- The independent Blueprint review (INV-VERIFY-056) re-classifies BP-CAND-0161 or its spans, or finds recognition and media are one operation rather than two.
- A pilot school wants house points and leaderboards treated as results (would require extending BP-ACTIVITY-ACHIEVEMENT-RECORD-001).
- Observed practice shows coordinators cannot work without offline participation capture (would require an allowlisted native offline operation record).

### 2. Implementation conformance

Requirement -> acceptance criterion -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control, per reconciled candidate (the per-AC chain with executable anchors is the Test Coverage Map):

| Candidate | Requirements (acceptance criteria) | Decision | Implementation boundary and independent evidence | Production signal (detect) | Recovery control (reverse) |
|---|---|---|---|---|---|
| `BP-CAND-0161` | `BP-ACTIVITY-ACHIEVEMENT-RECORD-001` (1 AC); `BP-ACTIVITY-EVENT-SCHEDULE-001` (1 AC); `BP-ACTIVITY-MEDIA-PUBLISH-001` (1 AC); `BP-ACTIVITY-PARTICIPATION-001` (1 AC); `BP-ACTIVITY-PARTICIPATION-RECORD-001` (1 AC); `BP-ACTIVITY-RECOGNITION-PUBLISH-001` (1 AC) | `DECISION-d6e3eae6dbd403fb0478` | `PRODUCT-D3-BPA-ACTIVITIES`; D5 `backend/src/common/graph-activities-acceptance.spec.ts` | unauthorized recognition/media disclosure. | Stop publication and remove future access while retaining result history. |

**Detect, contain, reverse.** Detect: the production signals above plus the feature's observability alerts. Contain: the release profile (the six operations are absent or denied at the server), the per-operation profile entry as kill switch, and the withdraw operations for recognition and media. Reverse: the recovery controls above; every mutation is reversible by a reasoned forward version or by the profile gate, never by deleting history.

### 3. Completion path

| State | What makes it true for this feature |
|---|---|
| IMPLEMENTED | D2-D5 code merged on `feature/03-activities` with every anchor of the Test Coverage Map present (verification may still be open). |
| VERIFIED | Every anchor passes in its canonical check on the exact tree: canonical backend verification receipt current (`check`), portal/Dart suites where an anchor exists, OpenAPI and generated-client freshness, isolation and authorization negative tests, mutation proofs recorded. |
| CODE-CONVERGED | The frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H are valid for the whole contract (graph-level state; this file cannot declare it). |
| RELEASE-READY | The exact artifact, migrations (leaf backfill, new tables, `photos` write stop), configuration, recovery runbook (withdraw all recognition for a learner), security review of the publication path and operational alerts are ready; for FIRST_SCHOOL_PORTAL_V1 this means the operations are proved absent/denied. |
| PRODUCTION-COMPLETE | Not claimed for FIRST_SCHOOL_PORTAL_V1: the family is disabled there, so its production-complete obligation is "disabled and contained" (inventory shows no reachable success path, no unaudited publication, no consent-less public projection through the observation window). Full PRODUCTION-COMPLETE needs a later profile that enables the operations, a deployed artifact, healthy critical journeys and SLO signals through its observation window, and owned follow-ups. |
| FIXED-NOT-LIVE | Repository work verified but a declared owner action remains: school safeguarding/recognition policy (LB-07), legal matrix (LB-08), file custody (OWNER-FILE-001) and the profile entry. Never reported as deployed or closed. |

**Critical journeys and SLO signals.** Critical journeys when enabled: schedule an event; enrol a consented learner; record and correct a result; publish and withdraw one recognition; publish and withdraw one media object. Signals: refusal counters by reason, publication-without-consent-read invariant (must be zero), public projections without a `PUBLISHED` record (must be zero), audit-write failure rate, p95 latency of publication.

**Owned follow-ups (nothing here may stay FIXED-NOT-LIVE without a named owner action):**

- Principal and safeguarding lead: written recognition, image and eligibility policy (LB-07) - due before any profile enabling the family.
- Counsel: legal basis, consent model and retention for minors' images and recognition (LB-08).
- Owner: decide whether file custody is enabled for any profile (OWNER-FILE-001).
- Engineering: gate the legacy `/activities/**` routes and stop writing `activity_assessments.photos` before any real learner data is entered.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

---

## Addendum 2026-12-29: the way in to the learner records screen

PROVISIONAL (owner decides before main). No clause here has a requirement-register row and none enables an operation in a release runtime.

- **FR-018** (acting school): The drafting authority of FR-012 is the live stored school grant held at the school the session acts in: `activity.result.record` (achievements), `activity.participation.record` (team membership), `learner.certificate_record.version.draft` (certificates). A grant at another school, a session with no single acting school, a role label and a support session admit nothing. A nomination at a school other than a known acting school does not publish there.
- **FR-019** (way in): The navigation projection MUST answer `learner.record.version.list` to a person the acting school named as approver for any of the three families, so a person who is only an approver can open the screen. Holders of a drafting capability are answered that capability.
- **FR-020** (pickers): The screen chooses learners and teams from `GET /school-records/choices`, which answers only id, display name and position, only of the acting school (teams: of the tenant, which is their scope), at most 100 per page, to a holder of a drafting capability or a named approver of a family that uses the list. No other read is widened.
- **FR-022** (search and paging): The choices read takes a name search `q` (at most 100 characters; every word of it, up to five, must appear, ignoring case, in the learner's first or last name or the team's name), pages by keyset on the row id, and takes at most 100 `ids` to name rows already on screen. Search, cursor and ids only narrow: the tenant and the school stay the server's, on every page. The picker searches on the server and offers the next page.
- **FR-023** (review and revocation): The version list MUST carry, on each draft, the name of who drafted it (when that person has a staff record at the school) and the published version of the same record it would follow. `/records/learners` MUST show the second person the whole draft against that version, MUST ask for a reason before a revocation and send it, MUST mark the reason required for a change, and MUST open on the first family the person may read. PROVISIONAL: an academic year or term carried over from an earlier version is shown only as set or changed, because the screen has no list that names them.
- **Known limit:** a person whose school grants or role rows name more than one school has no single acting school (`backend/src/auth/leaf-school-resolution.helper.ts`), so drafting, the choices read and the menu entry refuse them (FR-018).
- **FR-021** (screen): `/records/learners` shows the versions of each family with draft, change, revoke and publish acts and the server's typed refusal, and opens from the sidebar for the people of FR-018 and FR-019.

Acceptance:

- **LR-AC-6**: A certificate grant holder drafts a certificate at the acting school and is refused at any other; without the grant the draft is refused.
- **LR-AC-7**: A person who is only a named approver sees the menu entry, lists and publishes another person's draft, and is refused their own.
- **LR-AC-8**: The choices answer no row of another school and no field beyond id, display name and position; a support session and a person without authority are refused.
- **LR-AC-9**: With more learners at the school than one page, a name search and the next page each reach a learner the first page does not hold; no search, cursor or id answers a learner of another school.
- **LR-AC-10**: A revocation sent from the screen carries its reason and the route accepts it; a draft is listed with its drafter and the version in force and the screen shows every field of both.

## Addendum 2026-12-31: creating a sports team (J095)

PROVISIONAL (a narrower choice was taken; the owner decides before main). A season is a new nullable column on the team, typed, and distinct from the age category; the duplicate identity is the name, the sport and the season within one tenant, matched exactly, without case folding; the coach is optional and must be a live staff member of the acting school; a repeated intent id answers the team the earlier send already created only for the same content and is refused for other content; creators of one tenant take turns, and the live grant is read again inside that turn; the refusal of a duplicate is audited after the turn ends and before the answer. No clause here has a requirement-register row and none enables an operation in a release runtime.

- **FR-024** (create): A holder of the stored school capability `activities.sports_team.manage` ("Create and manage sports teams") at the school the session acts in creates a team from the New team entry on the Team membership tab of Learner records, which that grant alone opens from the menu: a name, a sport, an optional season, and a coach picked by name from the staff of the acting school. The team stays a record of the tenant (FR-020 above); it is not made a record of one school. The acting school is written into the audit fact, not into the team. The same request sent twice makes one team. A second team of the same name, sport and season in one tenant is refused with a sentence before any write. A role label alone admits nothing, and a grant held at another school admits nothing. No second factor is asked, as for the other activity drafting duties (a grant may still ask for one).
- **FR-025** (the list and the pickers): The team list answers a holder of the same grant beside the activity staff who read it already, and the coach picker on the New team form answers the staff of the acting school only. The team picker of FR-020 answers the same holder, so a created team is reachable from the membership screen.

Acceptance:

- **ST-AC-1**: A holder of the grant creates a team over the real route; the team answers the tenant and the audit fact carries the acting school.
- **ST-AC-2**: The same request sent twice makes one team; a second team of the same name, sport and season is refused with a sentence, and the refusal is audited before any write.
- **ST-AC-3**: A person without the grant, and a holder whose grant is at another school, are refused before a write.
- **ST-AC-4**: The team list answers a holder of the same grant; the coach picker answers the acting school's staff only.
