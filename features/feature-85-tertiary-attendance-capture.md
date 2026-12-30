# Feature: Tertiary Course Attendance Capture and Session Evidence

**Feature ID:** 85
**BrightPath feature:** BPB-TERTIARY-ATTENDANCE-CAPTURE
**Branch pattern:** `feature/85-tertiary-attendance-capture`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Capture course attendance for tertiary offerings as versioned course sessions with explicit unmarked state, policy-defined attendance units, and capture signals (manual, QR, NFC, biometric) that stay separate from the committed attendance decision, with each secondary method individually gated, replay-safe and correctable by a human, and with no universal eligibility threshold.
**Graph tasks:** PRODUCT-D1-BPB-TERTIARY-ATTENDANCE-CAPTURE (spec) · PRODUCT-D2..D5-BPB-TERTIARY-ATTENDANCE-CAPTURE (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-01](feature-01-academic-publication.md) `PRODUCT-D3-BPA-ACADEMIC-PUBLICATION` (before this feature's D4/D5); [feature-31](feature-31-record-boundaries.md) `PRODUCT-D3-BPA-RECORD-BOUNDARIES` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): Feature 88 (registration: offering, programme and period versions) supplies the roster and timetable; feature 86 (attendance decisions) consumes the committed attendance; feature 83 (telemetry) forbids biometric and device data in analytics. Graph prerequisites below cover academic publication and record boundaries. Graph prerequisites (other feature lanes): `PRODUCT-D3-BPA-ACADEMIC-PUBLICATION`, `PRODUCT-D3-BPA-RECORD-BOUNDARIES`.
**Related:** PRODUCT_SPEC `BP-BLUEPRINT-0517-001`, `0519-001`, `0520-001`, `0521-001`, `0522-001`, `0523-001`, `0525-001`, `0526-001`, `0527-001`, `0528-001`; BLUEPRINT.md section 19.5 (Tertiary Attendance Management); SECURITY_SPEC 2.3 and 2.6; INV-TIME-001, INV-TIME-004, INV-TIME-006, INV-CONC-002, INV-AUTHZ-004, INV-CONTRACT-014; owner decision LB-07-ATTENDANCE (school defaults: no default-present, complete registers, append-only correction), OWNER-UX-001 Q2, LB-04; release profile FIRST_SCHOOL_PORTAL_V1 sections 3 and 4

---

## User Stories

### US-85.1: Course attendance activates separately from biometrics, eligibility and guardian disclosure
**As a** registrar enabling tertiary attendance  
**I want to** to enable ordinary course attendance while warnings, biometrics, exam consequences and guardian disclosure remain individually unapproved  
**So that** no secondary effect switches on as a side effect of capturing attendance

**Priority:** P1  
**Independent test:** Enable course attendance only; commit a mark; confirm no biometric capture, exam bar, warning or guardian disclosure exists. Disable attendance; capture and publication deny  
**Acceptance scenarios:** see ### US-85.1 under Acceptance Criteria

### US-85.2: Attendance unit and denominator come from the approved policy
**As a** academic administrator  
**I want to** attendance tracked per offering, session, cohort, competency activity or placement as the approved unit, with denominators and consequences from the exact policy version  
**So that** no universal percentage ever decides a learner's fate and a missing rule produces pending review

**Priority:** P1  
**Independent test:** Use a competency placement and a different threshold; the denominator follows the unit policy. Remove the rule; consequence is pending review, not an inherited percentage  
**Acceptance scenarios:** see ### US-85.2 under Acceptance Criteria

### US-85.3: Course-attendance aggregates are reconciled before scoped migration
**As a** engineer proposing a migration  
**I want to** a proposed course-attendance migration with a cross-tenant foreign key or an unreviewed duplicate aggregate to be rejected before schema execution  
**So that** tenant and leaf-school scope survive every physical key

**Priority:** P1  
**Independent test:** Propose a migration with a cross-tenant key; the review gate rejects it before any schema change  
**Acceptance scenarios:** see ### US-85.3 under Acceptance Criteria

### US-85.4: Course sessions are versioned against exact offering, period, interval, resource and staff
**As a** timetabler or lecturer  
**I want to** to publish an immutable session batch idempotently from a scoped timetable version and see only the current published version  
**So that** display text, labels and stale assignments never become authority and a failed supersession preserves the current version

**Priority:** P1  
**Independent test:** Publish a session whose display duration disagrees with its interval or whose staff assignment expired; the version is rejected. Replay a batch after response loss; the original identity returns or a version conflict is explicit  
**Acceptance scenarios:** see ### US-85.4 under Acceptance Criteria

### US-85.5: Capture signals stay separate from attendance decisions
**As a** lecturer  
**I want to** check-in signals retained as evidence while unmarked learners remain unmarked until a deliberate decision  
**So that** a signal never silently becomes "present" and a wrong roster, policy, base or clock source is rejected without changing the aggregate

**Priority:** P1  
**Independent test:** Receive a check-in signal for an unmarked learner; the signal is stored separately and the learner stays unmarked; a record with the wrong roster or client capture time as receipt time is rejected  
**Acceptance scenarios:** see ### US-85.5 under Acceptance Criteria

### US-85.6: QR challenge responses are reviewed evidence
**As a** enrolled learner  
**I want to** a one-use, session-bound response from my authenticated app to enter evidence review  
**So that** a photographed or replayed code cannot make someone else present and no lecturer correction is overwritten

**Priority:** P3  
**Independent test:** Photograph and replay an expired challenge as another learner; only an enrolled authenticated one-use response enters review and the lecturer correction stays  
**Acceptance scenarios:** see ### US-85.6 under Acceptance Criteria

### US-85.7: NFC reader and card evidence is attested, ordered and revocable
**As a** security reviewer  
**I want to** reader attestation, sequence and tamper evidence to be validated and lost or shared cards to be revocable immediately  
**So that** possession of a card is never attendance and out-of-order batches are quarantined

**Priority:** P3  
**Independent test:** Submit an out-of-order NFC batch from a revoked reader or a shared card; the signal is quarantined and the revoke and correction path is available  
**Acceptance scenarios:** see ### US-85.7 under Acceptance Criteria

### US-85.8: Biometric attendance stays disabled until every prerequisite is approved
**As a** privacy owner  
**I want to** biometric, QR and NFC to be separate operations with their own threat models and approvals  
**So that** approving one never enables another and a biometric match never commits attendance by itself

**Priority:** P3  
**Independent test:** Approve QR only and attempt biometric or NFC ingestion; each denies naming its missing decision. Remove each biometric prerequisite one by one; activation stays denied  
**Acceptance scenarios:** see ### US-85.8 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (`BP-BLUEPRINT-0517-001`; control prerequisite; full-scope proposal, outside the pilot subset): Course attendance MUST be activated separately from biometric capture, exam eligibility bars, warnings and guardian disclosure. With attendance disabled, capture and publication MUST deny; with attendance enabled and the others disabled, only the admitted attendance operation commits and none of the secondary effects is exposed.
- **FR-002** (`BP-BLUEPRINT-0519-001`; atomic requirement; full-scope proposal, outside the pilot subset): The attendance unit (offering, session, cohort, competency activity, placement or other approved unit) and its denominator MUST come from the exact policy version; lecture, tutorial and lab sessions MAY have different registrations, exemptions and accommodations. No universal threshold (such as 75 percent) is a default; missing rules produce pending review; an authorised adverse eligibility decision retains notice and appeal. A session batch MUST NOT be published while no attendance-unit policy version is published and in force for the school: publication is refused with `TERTIARY.POLICY.MISSING`, naming what to publish, and nothing is changed; a published session keeps the policy version it was published with when a later version is published.
- **FR-003** (`BP-BLUEPRINT-0520-001`; control prerequisite; full-scope proposal, outside the pilot subset): Existing school-attendance, tertiary-registration and academic-period aggregates MUST be reconciled through an accepted domain and migration decision before course-attendance tables are added; every physical foreign key MUST preserve tenant AND leaf-school scope; a migration proposal with a cross-tenant key or an unreviewed duplicate aggregate MUST be rejected before schema execution.
- **FR-004** (`BP-BLUEPRINT-0521-001`; atomic requirement; full-scope proposal, outside the pilot subset): A course session version MUST bind an exact offering, period, authoritative school-local interval plus canonical instants, timezone and calendar version, a stable school-scoped room or resource reference, and a stable staff-assignment reference with effective version; the acting publisher is retained separately. Display duration MUST NOT be a second authority; cross-school offerings or resources, label-only room identity, changed timezone or calendar versions and stale staff assignments MUST be rejected before publication.
- **FR-005** (`BP-BLUEPRINT-0521-001`; atomic requirement; full-scope proposal, outside the pilot subset): Lifecycle transitions (draft, published, completed, cancelled, corrected) come from the approved session policy; invalid transitions MUST be rejected; correcting a completed or cancelled session MUST preserve prior versions and provenance; neither a mutable status string nor an illustrative session-type enum authorises a transition.
- **FR-006** (`BP-BLUEPRINT-0522-001`; control prerequisite; full-scope proposal, outside the pilot subset): Attendance decisions MUST be separate from capture signals and MUST retain an explicit `unmarked` state; a check-in signal MUST NOT write the decision directly and MUST NOT silently replace unmarked with present or expose clinical remarks. Evidence with the wrong roster, policy, base or operation identity, or with client capture time substituted for authoritative receipt time, MUST be rejected without changing the aggregate.
- **FR-007** (`BP-BLUEPRINT-0522-001`; control prerequisite; full-scope proposal, outside the pilot subset): Capture time MUST retain canonical instant, school-local value, timezone and calendar version and separate capture and receipt provenance; manual capture MUST work while NFC, QR and biometric methods remain unapproved; a remark is stored only for its approved purpose, audience and retention, with attributable correction. Every remark write MUST carry a durable client intent id, kept with the remark version; a write that corrects an existing remark MUST also carry a non-blank correction reason; a replay of the same intent and content MUST return the original version and append nothing, and the same intent with different content MUST be refused. A replay receipt MUST NOT keep a remark's text or any correction reason: it keeps a keyed one-way digest of the request content, so the remark and correction rows stay the only copy under their own retention and correction rules; while no digest key is configured such a write MUST be refused.
- **FR-008** (`BP-BLUEPRINT-0523-001`; atomic requirement; full-scope proposal, outside the pilot subset): Session-batch publication MUST be an idempotent draft-then-publish operation for one exact offering, period and timetable version: replay after response loss and a timetable version change MUST reuse the original committed identity or return an explicit version conflict; only the current authorised published version is visible; failed supersession preserves it; successful replacement retains prior publication and independent recipient-delivery states. The publication transaction MUST itself recheck the sources of every session (offering and period linkage, calendar version, timetable version and staff assignment) after it has serialised against other publications, and hold them against change until it commits: a source revoked or superseded while the publication waits MUST be refused and nothing is published.
- **FR-009** (`BP-BLUEPRINT-0525-001`; atomic requirement; full-scope proposal, outside the pilot subset): Biometric attendance MUST remain disabled until jurisdiction and data-class legal basis, necessity and proportionality, an accessible alternative, template custody, retention and deletion, liveness, error and bias evidence, a device and provider threat model, and human correction and appeal are all approved; removing any one MUST keep activation denied. A valid match with a revoked enrolment, session or scope MUST NOT commit attendance; a match is separate evidence; raw templates MUST never become attendance or telemetry payloads.
- **FR-010** (`BP-BLUEPRINT-0526-001`; control prerequisite; full-scope proposal, outside the pilot subset): Biometric, QR and NFC capture MUST be separate operations, each with its own candidate, acceptance criteria, threat evidence, release-profile operation and recovery control; approving one MUST NOT enable another, and listing a method in a document does not activate it.
- **FR-011** (`BP-BLUEPRINT-0527-001`; atomic requirement; full-scope proposal, outside the pilot subset): A QR challenge MUST be short-lived, session- and offering-bound and issued by an authorised lecturer; the enrolled learner's authenticated app returns a one-use response; NestJS checks expiry, replay, tenant, school, session, enrolment and risk; a typed check-in signal enters review and MUST NOT overwrite a lecturer correction; knowing or photographing the code is not proof of presence; a valid unexpired challenge for another offering, tenant, school or session, or from an unauthorised issuer, MUST NOT record presence.
- **FR-012** (`BP-BLUEPRINT-0528-001`; control prerequisite; full-scope proposal, outside the pilot subset): A registered, attested NFC reader submits a one-use, session-bound card signal; NestJS validates reader, card-to-principal mapping, enrolment, scope and replay; offline reader batches keep device, sequence and tamper evidence and are reconciled rather than trusted by arrival order; lost or shared cards have immediate revoke and correction paths; reader attestation removal, tamper evidence, repeated sequence, forged card linkage or same-session challenge reuse commits no mark and retains attributable rejected or pending evidence. Revoking a card MUST be authorised explicitly and never by release admission alone: either by the lecturer currently assigned to a named session whose roster holds the card's holder, or by a person the school has named as an approver for card revocation; anyone else, including another lecturer, another school and another tenant, MUST be refused with nothing changed, and nobody revokes a card as its own approver.

#### Supporting record lifecycles of the attendance decision tables

These clauses govern how the records that [feature 86](feature-86-tertiary-attendance-decisions.md) reads are written. They add no requirement id, admit no operation and are refused in a release runtime until the release catalogue admits each route.

- **Capability grants (SL-GRANT).** A tertiary attendance capability MUST be granted only by a person the school has named as an approver for capability grants, never to that person, to a person who holds a role in that school, for one capability of the closed vocabulary and a window that ends in the future by the database clock. A grant MUST be append-only: it is never deleted or edited, and its only change is one revocation that records who, when and why. A write that depends on a grant MUST recheck it inside its own transaction, holding the grant row against a concurrent revocation and judging the window by the database clock after the row is locked. Another school and another tenant read and change nothing. Replaying the same intent with the same content returns the recorded grant and writes nothing; the same intent with different content is refused.
- **Policy rules (SL-RULE).** An attendance decision rule (eligibility, notice, excuse, exception or engagement model) MUST be a numbered version drafted by one person and published by another, both named by the school as approvers for attendance rules. Publication MUST refuse a rule whose content cannot be read for its kind; no value is ever supplied by the platform, except that an engagement model MUST NOT set a minimum cohort below the floor of five learners recorded for staff-internal learner aggregates (LB-08-SUPPRESSION in [feature 31](feature-31-record-boundaries.md)), and MUST carry its own interpretation text. Versions are append-only: a draft is never edited, and a published version changes only by the end of its window being set or brought forward when its successor takes effect. A successor MUST NOT take effect in the past or before the version it follows, a reader uses only the version in force, and a decision already recorded keeps the rule version it was made under. A published course session keeps the attendance policy version it was published with (FR-002).
- **Engagement indicators (SL-ENGAGE).** An engagement indicator MUST be computed only under an engagement model in force, for one course offering of the actor's school, and only from the course attendance recorded for that tenant and school: the latest correction of each record of a published, completed or corrected session that has ended, never a capture signal and never an `unmarked` record. It carries counts of the recorded states, the sessions they come from and whether any rostered learner is unrecorded; it carries no percentage, score or risk label, and its interpretation text is the model's own. Where nothing is recorded, or the recorded learners are fewer than the larger of the model's minimum cohort and the floor of five (LB-08-SUPPRESSION), or the model's purpose is withdrawn or its bias evidence is not valid, no figure is stored or shown and the answer says it is not available; an indicator that no longer qualifies is removed, and a zero or default is never shown as a measurement. The same floor applies to every figure inside an indicator: a session recording fewer distinct learners than the floor MUST be left out of the published counts; a state resting on fewer distinct learners than the floor MUST publish no count and is not named, and then one further state and the total of marks MUST be withheld too, so a withheld count cannot be recovered by subtraction. A computation needs the engagement read capability, rechecked inside its transaction, and a repeat with unchanged facts writes nothing.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0517-001`, `BP-BLUEPRINT-0520-001`, `BP-BLUEPRINT-0522-001`, `BP-BLUEPRINT-0526-001`, `BP-BLUEPRINT-0528-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-BLUEPRINT-0519-001`, `BP-BLUEPRINT-0521-001`, `BP-BLUEPRINT-0523-001`, `BP-BLUEPRINT-0525-001`, `BP-BLUEPRINT-0527-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- Tertiary attendance is outside FIRST_SCHOOL_PORTAL_V1 (LB-04 Option A: one primary or secondary day school). All ten requirements are `FULL_SCOPE_PROPOSAL_UNAPPROVED`; no availability claim is made.
- School-level attendance rows (`BP-ATTENDANCE-POLICY-001`, `-SESSION-001`, `-CAPTURE-001`, `-COMMIT-001`, `-CORRECT-001`, `-PROJECTION-001`) are list A for the school profile and are separate operations; the decided school defaults (every learner starts UNMARKED, a register commits only when complete, correction appends with a mandatory reason, portal attendance is online-only) are the model the tertiary lane follows but is not covered by.
- The existing `attendance` module is class-and-day based (`attendance_records` unique on tenant, class and date; entries unique on record and student; `attendance` table has date-only `@db.Date` and a free status string; `course_enrollments.attendance_percentage` stores a derived percentage on the enrolment). It has no course-session, unmarked, evidence-signal, denominator or per-leaf key. Reconciliation is decided: a separate course-attendance aggregate sits beside the unchanged school-day register, sharing scope, sealed-record, reasoned append-only correction and atomic audit patterns, not tables (`BP-BLUEPRINT-0520-001`, O-85-1; reaffirmed 2026-12-22).
- Biometric, QR and NFC are all unapproved; manual capture is the only baseline. Their contracts are specified so no later enablement bypasses the denial rules.
- Attendance decisions are online ceremonies; the native app MAY later queue an allowlisted bounded roster intent (never arbitrary HTTP) that the server revalidates against the current roster and relationship before commit.
- No percentage, grace period, late-count conversion or session-type enumeration in BLUEPRINT.md is a default.

## Edge Cases

- Attendance enabled, biometric not: a biometric signal arrives from a rogue device: denied, not stored as evidence for the decision.
- Learner registered for the lecture but not the lab of the same offering: only the registered session's roster includes them.
- Competency placement with no sessions: the unit is the placement; denominators follow its policy.
- Zero scheduled sessions: the denominator is undefined, not 100 percent or 0 percent.
- Session published, then the timetable version changes: the old version stays visible to those it was delivered to; the new one needs explicit supersession.
- Timezone or calendar version changes after drafting: publication revalidates the canonical interval and refuses stale references.
- Lecturer removed from the offering after publication: the session stays; completion by the removed lecturer is denied.
- Client sends capture time in the future or far in the past: receipt time is authoritative; capture time retained as claimed provenance.
- Two lecturers mark the same session: base version arbitrates; the loser gets a typed conflict.
- QR photographed and replayed from another seat: one-use plus risk check; becomes evidence in review, not presence.
- NFC batch arrives out of order after a device was offline: ordered by device sequence; gaps and tamper flags quarantine the affected signals.
- Remark contains clinical information: refused or stored only in the separately authorised sensitive field.
- Duplicate offline roster replay: the same operation identity returns the same result; a different payload under the same key is a typed conflict.
- Device lost with unsynced roster: the queued intent is purged or quarantined on revocation; no silent send.

## Success Criteria

- **SC-001**: Every one of the 10 ac_map entries has a D1 requirement-trace case and a distinct case in each of D2, D3, D4 and D5 named in the Test Coverage Map.
- **SC-002**: With course attendance enabled and every secondary capability disabled, zero biometric, warning, exam-bar or guardian effects exist after 1,000 mark commits in the mutation suite.
- **SC-003**: No literal 75, 15 or 3 appears as a threshold, grace or late conversion in policy code (static guard).
- **SC-004**: A cross-tenant or cross-school key in a proposed migration is rejected by the review gate in 100 percent of seeded cases.
- **SC-005**: A session version whose display duration disagrees with its interval, or whose staff assignment is stale, is rejected in 100 percent of seeded cases.
- **SC-006**: Replaying one session batch 10 times yields one set of sessions; a changed timetable version yields an explicit conflict.
- **SC-007**: A signal never changes an `unmarked` learner to present in the mutation suite; only a deliberate decision does.
- **SC-008**: Replayed, photographed, out-of-order or revoked-source signals commit zero marks.

---

## Data Ownership & Isolation

| Rule | Requirement |
|------|-------------|
| **Authorization leaf** | A tertiary institution is one ADR-006 school leaf: `organizations.type` stays `school` with exactly one same-tenant `schools` profile; faculty, department, programme, course, section and cohort are data inside that leaf, never new authorization leaf types. |
| **Predicates** | Every backend query and mutation carries explicit `tenant_id` AND the ADR-006 leaf `organization_id` AND the resource id (INV-TENANCY-001, INV-TENANCY-002, INV-TENANCY-004). Prisma uses `service_role` and bypasses RLS, so RLS can never repair an unscoped query. |
| **Current table gap** | The existing `university_*` exam tables, `course_offerings`, `course_enrollments` and `student_course_enrollments` carry `tenant_id` only. The existing `POST /university/course-offerings` states that offerings have no school key and require tenant-wide authority. This feature adds the school key and composite same-leaf foreign keys through migration; until then those operations stay disabled. |
| **Who may act** | Capability and relationship, not title: a department title, role rank (INV-AUTHZ-001) or a rendered screen never authorises a transition. Each operation names its capability owner (INV-AUTHZ-011) and is absent from the release manifest until admitted (INV-AUTHZ-028). |
| **Conflict of interest** | Reviewers, graders, invigilators and approvers are conflict-checked against the exact learner or subject at decision time; a conflicted actor is refused and the refusal is audited. |
| **Delegation ceilings** | A delegate holds at most the delegator's bounded scope, learner, exam and policy version; an expired or out-of-scope delegation denies. Separation of duties is enforced where the operation names it (INV-AUTHZ-023). |
| **Learner and guardian visibility** | A tertiary enrolment never implies guardian entitlement; a learner sees only own records through a current principal relationship; guardian disclosure is a separate authorised relationship (INV-AUTHZ-021). |
| **Cross-school** | A request naming another leaf of the same tenant is refused with resource opacity; no cross-school aggregate is built from tenant-only queries. |
| **Time** | Authority and deadlines use the school timezone and half-open intervals (INV-TIME-001, INV-TIME-006); stored instants are `timestamptz`; a date-only column never carries an instant. |
| Attendance writers | Only the assigned lecturer or a delegate with the exact attendance capability for that offering and session version may capture or commit; the role (lecturer, registrar, dean) is not enough on its own. |
| Roster | The roster is derived from current registrations in the same leaf; a learner outside the offering, school or tenant cannot be marked. |
| Evidence | Capture signals are scoped to a session; a QR challenge, NFC card or biometric match cannot be used across sessions, offerings, schools or tenants. |
| Sensitive remarks | Remarks and any health reason live in a separately authorised field; ordinary lecturers never read clinical content. |

---

## Key Entities

- **CourseSession**: tenant, school, offering version, period, session policy version, session type (policy-defined), authoritative school-local interval, canonical start and end instants, timezone and calendar version, room/resource ref, staff assignment ref and version, lifecycle version, publisher.
- **SessionBatch**: idempotency identity, offering, period, timetable version, draft or published, supersedes.
- **AttendanceUnitPolicy**: unit kind, denominator rule, exemptions and accommodations, threshold and consequence rules (only if approved), version.
- **CourseAttendanceRecord**: session, registration reference, roster version, policy version, aggregate base version, operation identity, state (`UNMARKED` default, then policy values), decided-by, decided-at (receipt instant), school-local value.
- **CaptureSignal**: method (`MANUAL`, `QR`, `NFC`, `BIOMETRIC` each gated), claimed capture time, receipt time, source device/reader, risk flags, outcome (`ACCEPTED_AS_EVIDENCE`, `REJECTED`, `QUARANTINED`); never a decision.
- **QrChallenge** (short-lived, session-bound), **NfcReader** (attestation, status), **NfcCard** (principal mapping, status), **NfcBatch** (device, sequence, tamper evidence).
- **AttendanceRemark**: purpose class, audience, retention, version.
- **ActivationState**: per-capability flags (attendance, QR, NFC, biometric, warnings, exam bar, guardian disclosure) in the release manifest.

---

## API Requirements

Proposed operations (none is in the FIRST_SCHOOL_PORTAL_V1 manifest; `catalogue_operation_id` is assigned by the release-authority lane). All carry tenant and leaf-school predicates server-side.

| Operation | Method and path | Authorization predicate |
|-----------|-----------------|-------------------------|
| Draft / publish session batch | `POST /tertiary/attendance/session-batches` (`/:id/publish`) | Timetable publication capability; exact offering/period/timetable version; `Idempotency-Key`; `409 VERSION_CONFLICT` on changed timetable |
| Read published sessions | `GET /tertiary/attendance/sessions` | Learner or lecturer relationship; paginated (`limit <= 100`); only current published version |
| Correct / cancel session | `POST /tertiary/attendance/sessions/:id/corrections` | Session policy transition; retains prior versions |
| Open roster | `GET /tertiary/attendance/sessions/:id/roster` | Assigned lecturer; roster and policy version stamped |
| Submit capture signal | `POST /tertiary/attendance/sessions/:id/signals` | Method-gated; a method that is not enabled answers the same disabled-operation response as every other unadmitted operation (see "Disabled response" below); stores evidence only |
| Commit attendance | `POST /tertiary/attendance/sessions/:id/records` | Attendance capability; `baseVersion`; roster/policy version; operation identity; receipt time server-set |
| Correct attendance | `POST /tertiary/attendance/records/:id/corrections` | Reason required; appends superseding version |
| QR challenge / response | `POST /tertiary/attendance/sessions/:id/qr-challenges`, `/qr-responses` | Lecturer issuer; learner response one-use, session-bound |
| NFC reader batch | `POST /tertiary/attendance/nfc/batches` | Attested reader; sequence and tamper evidence; quarantine on gaps |
| Biometric enrolment/match | `/tertiary/attendance/biometrics/**` | **Disabled**: all return the single registered disabled-operation response (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4) until every prerequisite is approved |
| Remarks | `PUT /tertiary/attendance/records/:id/remark` | Purpose, audience and retention bound |

Errors: `STATE_CONFLICT`, `VERSION_CONFLICT`, `IDEMPOTENCY_CONFLICT`, `ROSTER_STALE`, `POLICY_STALE`, `RELEASE.OPERATION.DISABLED`, `NOT_AUTHORISED` (404/403 opacity). Throttling per device, reader and principal; QR challenge issuance rate limited. DTOs validated (`whitelist`, `forbidNonWhitelisted`); every list paginates (`limit <= 100`).

**Idempotency on every effectful operation (independent audit addition):** every `POST`/`PUT` in the table above (batch draft and publish, session correction, signal submission, attendance commit and correction, QR challenge issue and response, NFC batch, remark write) MUST carry a client-generated `Idempotency-Key` (SECURITY_SPEC 1.5) bound to principal, operation, target resource and a canonical payload digest: the same key and payload returns the original committed result; the same key with a different payload returns `409 IDEMPOTENCY_CONFLICT`; an NFC batch is additionally keyed by `(reader_id, sequence)`. No mutation in this feature is exempt.
**Disabled response (one convention):** an operation that is not admitted by the active release profile is refused before any domain read by the release-admission layer with one registered code and one status for the whole lane; today `ReleaseAdmissionGuard` answers `503 RELEASE_AUTHORITY_UNAVAILABLE`, and the per-operation code used in this spec is `RELEASE.OPERATION.DISABLED`, registered once with the status that feature 53 fixes (O-53-4 (decided 2026-10-09); recommended 404-class non-disclosing, with 503 kept only for a release-authority outage), never a mix of `403` and `503`. A disabled operation never reveals whether the session, learner or reader exists.
**Rate limits:** each limiter (per principal for commit and QR response, per lecturer and session for QR issuance, per reader for NFC batches) uses an atomic counter shared across Vercel instances, fails closed on counter-store failure and answers `429` with the registered retry semantics (SECURITY_SPEC 1.2); numeric limits are measured profile evidence for the tertiary profile, not invented here.

**Policy functions (D2 helper, pure):** `attendanceActivation(flags)`, `attendanceUnit(policy, learnerRegistration)`, `migrationScopeSafe(proposal)`, `sessionVersionValid(session, offering, assignment)`, `signalMayBecomeDecision(signal)`, `batchPublicationOutcome(request, existing)`, `biometricActivationAllowed(prereqs)`, `captureMethodGate(method, approvals)`, `qrResponseAdmissible(challenge, response, learner)`, `nfcSignalAdmissible(batch, reader, card)`.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Native (Material 3 / Cupertino) lecturer app is the primary surface for roster capture in a later tertiary profile; the portal (MUI v7) provides the same operations online-only for desktop use and administration. Release 1 enables neither tertiary surface.

| View | States and requirements |
|------|--------------------------|
| Session list (today) | Skeleton, empty ("No sessions today"), error with retry, denied; each row shows time in the school timezone, offering, room label (display only), status. |
| Roster | Every learner starts **Unmarked**; marking is deliberate; no "mark all present"; large touch targets (>= 48 px); marks are queued visibly with a pending badge; conflict banner on stale roster or policy. |
| Signal inbox (review) | QR and NFC evidence listed separately from decisions with accept-as-evidence/reject; quarantine reasons in plain text. |
| Remarks | Hidden unless the lecturer holds the exact remark purpose; clinical content never shown. |
| Admin | Timetable batch review with diff, supersession preview, delivery state per recipient group. |
| Offline | Native may hold a bounded roster intent with truthful states `PENDING`, `CONFLICTED`, `INDETERMINATE`; the UI never says "saved" before server acceptance; the portal is online-only. |
| Accessibility | WCAG 2.2 AA / TalkBack and VoiceOver labels per learner row; status never by colour alone; manual capture is always available when other methods fail. |
| Low data | Roster pages <= 100 learners, delta refresh; no images by default. |

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Release 1 admits no tertiary attendance operation. The reconciliation (`BP-BLUEPRINT-0520-001`, O-85-1; reaffirmed 2026-12-22) is decided: `attendance_records`/`attendance_entries` remain school attendance; a separate course-attendance aggregate uses its own tables. It shares tenant and school scope, sealed-record, mandatory-reason append-only correction and atomic audit patterns, not tables, with school attendance. See `docs/architecture/ADR/ADR-DRAFT-TERTIARY-ATTENDANCE-AGGREGATE.md`. Migrations in `supabase/migrations/` must be reversible, enable RLS, and carry `tenant_id` AND `organization_id`:

| Table | Key rules |
|-------|-----------|
| `course_sessions` | `(tenant_id, organization_id)`; FK to offering with composite `(tenant_id, organization_id, id)`; `starts_at`, `ends_at` `timestamptz`; `local_date` `date`; `timezone`, `calendar_version`; `duration_minutes` generated from the interval (not stored independently); lifecycle `version`; `supersedes_id` |
| `course_session_batches` | unique `(tenant_id, organization_id, idempotency_key)` |
| `course_attendance` | unique `(session_id, registration_id)`; `state` default `unmarked`; `roster_version`, `policy_version`, `base_version`, `intent_id`; `received_at` set by the database |
| `attendance_capture_signals` | append-only; method, risk, outcome; no foreign key that can overwrite `course_attendance` |
| `attendance_qr_challenges`, `attendance_nfc_readers`, `_cards`, `_batches` | expiry and attestation columns; unique `(reader_id, sequence)` |
| `attendance_remarks` | purpose class, audience, retention, version |

Constraints: no stored attendance percentage as a source of truth (derive from numerator and denominator with policy version); cross-tenant and cross-school composite keys; unique operation identity; no cascade delete from learner or lecturer to evidence; `@db.Date` only for school-local calendar facts (INV-TIME-002).

---

## Security, Privacy & Offline

**Threats:** proxy attendance (photographed QR, shared card, biometric spoof); replay and out-of-order offline batches; forged client time; tampered reader; wrong-roster commits; privilege creep from signal to decision; lecturer collusion; exposure of clinical remarks; template theft (biometric); surveillance by default; cross-school writes.

**PII classes:** learner identity and registration, attendance state and time, remarks (possibly health), biometric templates (special-category, never collected here), device and reader identifiers.

**Audit events:** session published, superseded, corrected; roster opened; signal received with outcome; attendance committed and corrected; QR issued and consumed; NFC batch reconciled; reader and card revoked; activation flag changes. Audit writes are atomic with the mutation.

**Offline:** Online-only unless a section says otherwise. Authoritative decisions, publications, custody events, settlement and capacity commits are connected ceremonies; a queued replay could apply stale authority (INV-AUTHZ-004). Read-only cached views, where a section permits them, are version-stamped, expire, are bound to the principal and school, and are purged or locked on logout, principal switch, revocation or device loss. Native roster capture (later profile) may queue only the allowlisted operation "commit roster intent" with a durable intent, explicit conflict and indeterminate states and custody-aware quarantine or purge; the server revalidates the current roster, policy version and relationship before commit; arbitrary HTTP mutations are never queued; QR and NFC signals queued offline are evidence, never decisions. Session publication, correction and biometric activation are connected only.

**Retention:** attendance records and corrections per institutional policy and legal matrix; signals shorter by policy; biometric templates none (disabled).

---

## Non-Functional Requirements

| Area | Requirement |
|------|-------------|
| Latency | Roster open p95 <= 700 ms for 300 learners; commit p95 <= 900 ms; signal intake p95 <= 300 ms; batch publish p95 <= 2 s for 200 sessions. |
| Data budget | Roster payload <= 60 KB for 300 learners (no photos by default); delta sync after first load; QR challenges < 1 KB. |
| Device and network | Meets the profile budget on a current obtainable low-end Android phone (2-3 GB RAM) over 3G with a 2 s p95 time-to-roster after first install; offline roster preload bounded and versioned. |
| Scale | Per institution: up to 5,000 learners, 400 concurrent sessions in the peak hour; QR challenge issuance and NFC batch intake rate limited per session. |
| Availability, RPO, RTO | Commit is authoritative; lost responses reconcile by operation identity; planning RPO per OWNER-OPS-001; capture degrades to manual when other methods fail. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent. |
| Localisation | Multi-script names, long names, RTL, school-local calendars and time zones; session labels are display text. |
| Accessibility | WCAG 2.2 AA; screen reader roster navigation; accessible alternative for every capture method. |
| Retention | Per legal matrix (LB-08); until it exists the lane cannot be enabled. Recommended defaults for the matrix proposal (OPEN, see Dependencies): committed attendance and corrections retained with the academic record; capture signals and QR responses 90 days after the session unless attached to an open correction or appeal; NFC batch raw evidence 90 days; rejected or quarantined evidence 180 days; biometric templates never collected. |

---

## Observability & Operations

- **Plan-declared production signals (SOURCE-BP-CAND-0517 to -0528):** `capture_signal_rejected`, `roster_conflict`, `accessible_fallback_used`.
- **Logs:** request id, route template, status, duration, release SHA, opaque ids; no learner names, no signal payloads.
- **Metrics (bounded labels):** `attendance_commits_total{result}`, `attendance_conflicts_total{kind}`, `capture_signals_total{method,outcome}`, `qr_responses_rejected_total{reason}`, `nfc_batches_quarantined_total`, `session_publication_conflicts_total`, `offline_intents_pending`, `roster_open_seconds`.
- **Alerts:** conflict-rate spike, rejection-rate spike for a method, quarantined NFC batches, stale pending intents beyond the profile limit, denial-rate spike. Recommended starting thresholds until the tertiary profile measures its own (falsifiable: each has a synthetic-fault staging test that must fire it): attendance commit conflict rate > 5% of commits over 15 min; any method rejection rate > 20% over 15 min with >= 20 signals; any NFC batch quarantined (ticket, not page); native pending intent older than 24 h; authorization denials > 50 per operation per 15 min.
- **Authorization denials:** every denial (wrong tenant, wrong school leaf, wrong offering, missing capability, disabled method) is logged as `attendance.authz_denied{operation, reason_class}` with request id and route template only; never learner, session, card or reader identifiers, and never the request body (CLAUDE.md rule 8). The count feeds a per-operation denial-rate alert.
- **Audit search:** by session, record, reader and actor.
- **Runbooks:** revoke a reader or card, reopen a session for correction, reconcile an offline roster, disable a capture method.
- **Support tooling:** read-only evidence timeline for authorised staff.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Recovery |
|---------|-----------|------------------------|----------|
| Network loss on commit | No acknowledgement | "Not confirmed" with pending intent (native) or retry prompt (portal); never "saved" | Replay by operation identity |
| Provider outage (QR/NFC backend dependency) | Health + error rate | Method hidden/disabled; manual remains | Manual capture; reconcile later |
| Partial write | Transaction | Whole commit or nothing | Retry |
| Duplicate request | Operation identity | Same result | None |
| Concurrent edit | `baseVersion` | Typed conflict, reload | Re-apply on new base |
| Lost response | Idempotent replay | Same result | None |
| Revoked access mid-flow | Per-request check | Denied | Reassign |
| Stale roster or policy | Version stamp | `ROSTER_STALE` banner | Refresh then recommit |
| Device lost with queue | Revocation | Intent purged/quarantined | Lecturer re-captures; evidence in audit |
| Out-of-order NFC batch | Sequence gap | Quarantine | Reconcile by authorised human |

---

## Rollout, Migration & Feature Flags

- **Release-profile gating:** disabled in FIRST_SCHOOL_PORTAL_V1; each capture method has its own manifest row; biometric has none.
- **Migration order:** (1) record the aggregate reconciliation decision; (2) expand with school keys and new tables behind RLS; (3) backfill school keys from the tenant's single leaf; (4) dual-read behind the manifest row; (5) contract the legacy percentage column usage. All steps idempotent; reversible by disabling the row.
- **Import from existing systems:** historical class-day attendance is retained as school attendance; it is not converted into course sessions.
- **Flag and kill switch:** per-method manifest rows and an emergency-disable key; the kill switch stops signal intake without touching committed attendance.
- **Rollback plan:** Vercel rollback; expand steps stay; disabling the row hides the lane.

---

## Dependencies, Risks & Open Questions

| Kind | Item | Mitigation or owner |
|------|------|---------------------|
| Upstream | Feature 88 offerings and timetable versions; academic publication lane | Consumed by exact version. |
| Downstream | Feature 86 consumes committed attendance and denominators | Only committed decisions, never signals. |
| Risk | Legacy stored `attendance_percentage` mistaken for eligibility | Derive projections; mark the column deprecated. |
| Risk | Proxy attendance via QR/NFC | One-use, session-bound, risk review, human correction. |
| Risk | Biometric creep via vendor SDK | Disabled; SDK absent from dependencies; telemetry forbidden. |
| Risk | Offline queue storing arbitrary writes | Allowlisted operation only (CLAUDE.md rule 6). |
| Decision | Aggregate reconciliation | DECIDED: O-85-1, reaffirmed by the supervising session for the owner on 2026-12-22: a separate course-attendance aggregate (`course_sessions` / `course_attendance`) beside the unchanged school-day register; share scope, sealed-record, reasoned correction and audit patterns, not tables. This decision admits no release operation. |
| Open question | Write boundary: no task in `PRODUCT_DEVELOPMENT_TASKS.json` lists `supabase/migrations/**` or `backend/prisma/schema.prisma`, so the tables in Data Model Requirements cannot be delivered inside the current D3-D5 write ceilings | OPEN: engineering lead (graph lane), before D3. Recommended default: add a migration task for this feature, sequenced after the aggregate reconciliation decision; until then D3 implements only pure policy and denial behaviour. |
| Open question | Signal and evidence retention periods | OPEN: accountable owner under LB-08 (OWNER-LEGAL-001); recommended defaults listed in Non-Functional Requirements (Retention). |
| Open question | Is a tertiary profile planned? | Owner, LB-04 reversal, post-launch. |

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-MODULE-PATH-WIDEN** (DECIDED). Per-feature module and test paths outside the declared write sets (PATH-GAP items and 'amend graph write paths' questions): audit, academic, gdpr, hr, mentorship, platform, security/maintenance, attendance pages, sync, scripts/, .github/workflows, vercel.json, portal and Flutter test files. How are they admitted? **Decided value:** Same mechanism as STRUCT-CATALOGUE-REBIND but a separate, per-feature GRAPH-TASKS edit; it is NOT covered by the four-glob rebind and must not be reported as done. Each exact path is added to the owning D2-D5 task before that task starts. Defaults per feature where the spec offers an in-boundary alternative: 02 delivers assessment persistence under feature 01's footprint; 35 keeps manifests and bindings as signed content-addressed files (no table); 37 keeps principal/ anchors as shared-contract proof and records BP-BLUEPRINT-0249-R03, 0274-R04 and 0511-REPORT as unverified at module level; 45 hosts mentorship under backend/src/alumni/** until widened; 75 and 85 deliver pure policy and observe-only admission first; 77 wraps the academic/research-projects prototype through the university facade instead of widening into academic/. Paths to add: 01 backend/src/attendance/** and portal attendance pages; 04 lead route and reviewer screens; 07 clinical-* files and backend/src/sync/* (removal of clinic_visits from ALLOWED_SYNC_TABLES stays a feature 57 obligation); 15 backend/src/audit/** and storage modules; 17 backend/src/hr/** and pages/staff; 24 backend/src/academic/** and backend/src/gdpr/**; 33 backend/src/security/** and backend/src/maintenance/**; 36 platform slug/domain/deletion modules; 46 apps/portal/src/pages/alumni/ operator page; 49, 50, 51, 52, 53, 54, 55, 56 the named portal *.test.tsx and one Flutter widget test path per touched screen; 73 portal OAuth/Bearer files; 76 webhook processor, integrations-webhooks controller/service/DTO and the platform probe/SSRF guard; 78 settings/security/platform audit-read code; 80 scripts/, .github/workflows/, vercel.json and Flutter tests (workflow edits keep the protected-path rules).
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-08-RETENTION** (DECIDED-PENDING-EVIDENCE). Retention and legal-hold periods across 40+ specs (audit facts, operational logs, files, messages, tickets, membership history, reading history, visitor/round/incident evidence, archived tenants, events, receipts, job rows, error reports, signals, outbox payloads, consumed-invitation hashes). **Decided value:** Counsel sets every period in the LB-08 matrix; no retention period is defaulted in code (convention 14) and nothing is collected for real before the matrix exists. Provisional planning targets handed to counsel as the brief: platform audit facts and denial facts referencing restricted domains never shorter than the longest case retention the matrix sets (feature 10); visitor entries and round observations 12 months, incident evidence per matrix with legal hold (feature 33); non-financial provider receipts 13 months, financial receipts kept with the financial record they settle (feature 55); job rows 30 days completed and 90 days failed/blocked/cancelled with payloads nulled at completion (feature 95); backend error reports at most 30 days (LB-26, feature 83); event feed: no promised horizon, full resync beyond the watermark (feature 26); tertiary signal/evidence per feature 85 NFR; archived-tenant deletion after confirmed data return within counsel's period, with backup age-out shorter than the deletion promise or purge-on-request (LB-06-F12, LB-08-RIGHTS-INCIDENT). Every implementation reads the period from a versioned policy row and refuses to purge or to promise retention when the row is absent. Evidence that changes it: counsel's signed matrix (draft 2026-11-13, final 2026-11-27).
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **TERTIARY-PROFILE** (DECIDED). Is any tertiary profile planned (84, 85, 86, 87, 88, 89 Q2) and what defaults bind tertiary lanes? **Decided value:** No tertiary profile and no timetable in release 1 (LB-04, LB-05); every tertiary operation is absent. Defaults for the later profile: exam modes WRITTEN only (87); attendance eligibility with no rule answers PENDING/POLICY_MISSING, never INELIGIBLE, no grace or late conversion (86); attendance appeals accepted with no expiry until a window is set, reviewer differs from decider (86); course attendance is a separate aggregate (O-85-1); period model, grading, moderation, board and qualification rules are institution facts.
- **O-85-1** (DECIDED). Tertiary attendance aggregate: extend attendance_records or a new aggregate? **Decided value:** A separate course-attendance aggregate (course_sessions / course_attendance) beside the school-day register.
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

**Test pyramid for this feature** (every layer maps to anchors in the Test Coverage Map; D1 cases are requirement-trace, D2 pure policy, D3 domain/service, D4 surface/controller contract, D5 end-to-end acceptance):

| Layer | What it proves | Where |
|-------|----------------|-------|
| Unit | Pure policy functions, DTO validation, guards, helpers | Jest, `backend/src/**/*.spec.ts`; D2 policy-helper spec |
| Integration (real PostgreSQL) | Tenant, school and resource predicates, transactions, constraints, idempotency | Canonical backend verification in Docker |
| Contract | OpenAPI export fresh, generated TypeScript and Dart projections match, error envelope typed | `cd backend && npm run swagger:export`; CI `openapi-freshness`; contract specs |
| End to end | Declared journeys through the portal, PWA fallback excluded unless profile-approved | Playwright (`apps/portal/e2e`) when a screen exists |
| Device | Native flows when the native profile is enabled (N/A for FIRST_SCHOOL_PORTAL_V1) | Flutter `integration_test` (`FLUTTER_SUPPRESS_ANALYTICS=true`) |
| Load / performance | p95 budgets in Non-Functional Requirements on the named low-end Android profile and adverse network | k6 scripts under `k6/` and staging measurement |
| Security | Wrong-tenant, wrong-school, wrong-resource, stale-role, revoked-grant and replay negatives | Per-operation negative cases; mutation proof |

**Quality gates (all must pass before the feature is marked done):**
- `docker info` first (a dead daemon gives a false green); then `node scripts/canonical-backend-verification.mjs run` followed immediately by `check`; coverage gate 99/99/99/81 (lines, statements, functions, branches).
- `bash scripts/ci-local-gates.sh` (includes the `tsc` gate because ts-jest is transpile-only, lint, god-file caps, the semgrep invariants ratchet `scripts/semgrep-invariants-ratchet.sh` and the spec-traceability gate).
- Mutation proof for every new guard: revert the guard, watch the anchor fail, restore, watch it pass (the proof IS the conformance proof, `INV-VERIFY-013`).
- God-file caps: backend `*.service.ts` <= 200 lines, `*.controller.ts` <= 150, portal source <= 300, Flutter lib <= 200; extract to `-helper.ts` or `-guard.ts` when over.
- Generated files untouched (`apps/portal/src/integrations/supabase/types.ts`, `client.ts`, `supabase/config.toml`, generated OpenAPI clients) except through the pinned generation scripts.
- Edge functions, if touched: `bash scripts/test-edge-functions.sh supabase/functions/<fn>/<test>.ts`.

**Feature-specific expectations:**
- Activation matrix: enable attendance with every combination of disabled secondary flags; assert exactly the admitted operation exists and no secondary effect row is written.
- Unit policy: lecture, tutorial, lab, competency placement, cohort; zero-session denominator is undefined; missing rule gives pending review.
- Migration review gate: seeded proposals with a cross-tenant key, a tenant-only key and an unreviewed duplicate aggregate are rejected before schema execution.
- Session version: display-duration mismatch, expired assignment, cross-school offering or resource, label-only room, changed timezone or calendar version, invalid lifecycle transition.
- Evidence: wrong roster, policy, base, operation identity; client time substituted for receipt time; manual capture with other methods unapproved; remark audience.
- Replay and concurrency: batch replay with changed timetable version; two lecturers; duplicate offline roster; same key different payload.
- QR and NFC: replay, photograph, wrong session/offering/tenant, unauthorised issuer, revoked reader, shared card, out-of-order batch, forged mapping.
- Biometric: remove each of the eight prerequisites in turn; each keeps activation denied; a match with revoked enrolment commits nothing.
- Existing suites to keep green: `attendance/*` (mark atomicity, record version CAS, tenant-day guard, sessions idempotency), Flutter attendance data and screen tests.

---

### Route proofs for SL-GRANT, SL-RULE and SL-ENGAGE

Each row is proved over the real route with the real guard chain; only sign-in supplies the session.

| Row | Slice | What the route does | State |
|-----|-------|---------------------|-------|
| RP-1 | SL-RULE | A school-named drafter drafts an engagement model and a second school-named person publishes it | proved; the callers also hold a role label |
| RP-2 | SL-GRANT | A school-named person grants a capability to another person of the school | proved; the caller and the grantee also hold a role label |
| RP-3 | SL-ENGAGE | The grantee computes one audited indicator from the records of RP-1 and RP-2 | proved; the caller also holds a role label |
| RP-4 | SL-ENGAGE | A person with stored grants and no role label is refused by the role guard | current behaviour, not the target |
| RP-5 | SL-GRANT | A grantee with stored grants and no role label can be granted a capability | expected to fail until the staff admission rebind |
| RP-6 | SL-GRANT | A grantee with only a role label and no stored grant is refused | expected to fail until the staff admission rebind (PROVISIONAL) |

PROVISIONAL (owner question): the ruling behind RP-6 names a "grantor"; the membership check it cites judges the grantee, so RP-6 is written for the grantee.

## DevSecOps & Supply Chain

**STRIDE per operation**

| Operation or flow | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
|-------------------|----------|-----------|-------------|------------------------|-------------------|------------------------|
| Commit attendance | Principal from session | Base version, operation identity | Mark audited | Roster limited to assigned scope | Rate limit per principal | Exact capability per offering |
| QR challenge / response | Authenticated learner app | One-use, short-lived, session-bound | Challenge and response audited | No learner data in QR | Issuance throttle | Issuer must be authorised lecturer |
| NFC reader batch | Reader attestation | Sequence and tamper evidence | Batch reconciliation audited | Card ids pseudonymous | Batch size and rate bounds | Reader cannot decide attendance |
| Biometric (disabled) | n/a | n/a | Activation attempts audited | No template ever stored | Endpoint returns 503 | No activation without approvals |
| Session publication | Publisher capability | Immutable versions | Publication and delivery audited | Only current version visible | Batch limits | Publisher retained separately from staff assignment |

**Standards mapping:** OWASP ASVS V2 (authentication), V3 (session), V4 (access control), V7 (error handling and logging), V8 (data protection), V13 (API); OWASP API Top 10 2023 API1 (object-level authorization), API2 (authentication), API3 (property-level authorization), API4 (resource consumption), API5 (function-level authorization), API6 (sensitive business flows), API8 (misconfiguration), API9 (inventory). Each is exercised by at least one anchor or a recorded N/A reason.

**Scanners and rules:** Semgrep rules live in `.claude/semgrep/brightpath-invariants.yml`; any new invariant check is added there and the ratchet baseline (`.semgrep-baseline`) may only fall. SAST, dependency, secret and licence scans run on push to `main` per the owner CI policy; a scanner with a missing target or suppressed exit is a failure (INV-SEC-017). DAST only against an explicit allowlisted non-production origin (INV-SEC-019).

**Secrets:** never in code, migrations, fixtures or logs (INV-SEC-001, INV-SEC-005); provider keys live in the platform secret store with a rotation owner; verification masks `backend/.env` and admits no application environment; no live Supabase mutation by an agent (owner rule G-18).

**Dependencies:** no new runtime dependency is added unless listed below; any addition needs licence, maintenance, CVE policy and lockfile review (INV-SEC-016) and a frozen `pnpm-lock.yaml`.

**Supply chain and release:** the release artifact is immutable and content-addressed; the exact artifact digest and profile id bind the security verdict (ADR-007, `BP-RELEASE-ARTIFACT-001`); SBOM and signature impact: none added by this feature beyond the standard pipeline.

**Least privilege:** the backend connects as `service_role` and bypasses RLS, so every query carries explicit tenant, school and resource predicates; RLS independently protects non-bypassing roles; no client receives a service key.

**Feature-specific:**
- No biometric SDK, NFC SDK or third-party analytics dependency is added; QR uses platform primitives.
- Reader attestation keys and card mappings are secrets handled outside the repository.
- Semgrep rule (new, in `.claude/semgrep/`): no literal attendance thresholds or grace constants in policy code.

---

## Code Quality & Consistency

- **Layering:** controller (thin: auth decorators, DTO, delegate) -> service (orchestration, transactions) -> helper/policy (pure, testable). No business rule in a controller; no Prisma query in a controller.
- **Validation:** every endpoint has a class-validator DTO with `whitelist` and `forbidNonWhitelisted`; unknown fields are rejected, not stripped silently (INV-SEC-008, INV-CONTRACT-011).
- **Error envelope:** the canonical typed error contract (SECURITY_SPEC section 4); new error codes are registered once and reused; no free-text status decisions in clients.
- **Pagination and envelopes:** list endpoints paginate (`limit <= 100`, cursor) and return the standard `{ success, data, meta }` envelope without double nesting.
- **Naming:** files `kebab-case`, `*.service.ts`, `*.controller.ts`, `*-helper.ts`, `*-guard.ts`; DTOs `*.dto.ts`; specs beside the unit; migrations `YYYYMMDDHHMMSS_description.sql`.
- **File-size caps and generated code:** as in Testing Strategy; generated clients and `types.ts` are never hand-edited.
- **Consistency with siblings:** reuse the existing idempotency, audit, pagination and scope helpers rather than adding parallel ones.

**Reuse these existing modules and components:**
- `backend/src/attendance/*` (mark service, bulk service, record-version helper, tenant-day helper, ownership helpers, sessions service), `backend/src/university/*` scope helpers.
- Flutter `apps/flutter/lib/features/attendance/**` (roster loader, pending overlay, offline save) is the native consumer; its files stay under the 200-line cap.
- The D2 policy helper `backend/src/common/graph-tertiary-attendance-capture-policy-helper.ts` for pure activation, unit, version and evidence rules.

**Feature-specific:**
- Introduce course sessions beside, not inside, the school-day register until the reconciliation decision is recorded.
- Services stay under 200 lines: split roster, signal, commit and correction.
- Replace `attendance_percentage` reads with derived projections that expose numerator and denominator.

---

## UX Content, Design System & Accessibility

- **Design system:** web uses MUI v7 only, styled with `sx` or `styled()`, theme tokens for colour, spacing and typography (no Tailwind in new web code); native uses Material 3 / Cupertino widgets and no WebView.
- **Information architecture:** each view has one primary action, breadcrumbs for nested views, and a visible state banner for denied, stale, conflict, offline and indeterminate cases; navigation absent for unauthorised routes is presentation only.
- **Copy and microcopy:** plain language at roughly grade 8, active voice, errors say what happened and what to do next ("Reload to see the latest version"), never blame the user, never expose codes or identifiers; destructive actions name the effect and require a typed confirmation where the invariants say so.
- **Localisation and RTL readiness:** all strings are message keys with ICU plural and date formats; layouts use logical properties (start/end) so RTL scripts work; English is the only enabled locale at release 1 (OWNER-UX-001) and others are candidates, not claims; school-local dates, times and currency formats come from the tenant profile.
- **Responsive and low bandwidth:** layouts reflow from 360 px; no horizontal page scroll; lists paginate; images are optional; no auto-refresh faster than 60 s; works on a 2-3 GB RAM Android phone over 3G within the data budget.
- **WCAG 2.2 AA:** keyboard operation and visible focus, screen-reader names and landmarks, `aria-live` for async results, contrast >= 4.5:1 text and 3:1 UI, touch targets >= 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception), status never by colour alone, reduced-motion respected. Tested with automated axe checks in Vitest/Playwright and a manual keyboard and screen-reader pass recorded as release evidence.

**Feature-specific:**
- The roster uses "Unmarked" as an explicit state with a distinct, accessible style; there is no bulk "present" shortcut.
- Rejected signals explain in one sentence ("This code was already used") and tell the lecturer what to do (mark manually).
- Biometric is never offered in the UI while disabled; no placeholder buttons.
- Time is shown in the school timezone with the date; session labels are display-only text.

---

## Compliance & Data Governance

- **Data classes and minimisation:** only fields the operation needs are read, stored, returned or logged; sensitive classes (health, safeguarding, discipline, finance, minors data, biometrics) are partitioned and disclosed only to their named audience.
- **Lawful basis and consent:** BrightPath does not claim blanket GDPR, POPIA, NDPA/NDPR or pan-African compliance; no country enters a production profile until the counsel-approved legal matrix exists (SECURITY_SPEC section 3, LB-08). Consent is used only where valid, specific, informed, versioned and withdrawable; other lawful bases are separately evidenced inputs.
- **Retention and deletion:** retention triggers and periods come from the matrix, not from code defaults; immutable academic, financial and audit facts are corrected by append, never deleted by a generic request; backups, tombstones and legal holds are enumerated.
- **Subject access and export:** through the rights process (feature 83) and `BP-EXPORT-001`, with third-party redaction and no over-disclosure.
- **Cross-border transfer and processors:** provider, region and transfer mechanism are named by the profile; vendor marketing is not evidence; the sub-processor list is a counsel input (LB-08-SUBPROCESSORS).
- **Audit trail:** each protected mutation writes an audit fact atomically with the change (`BP-AUDIT-ATOMICITY-001`); audit search is authorised (`BP-AUDIT-SEARCH-001`); logs carry opaque ids only.
- **Decision links:** LB-04 (topology and actors), LB-07 (school policy values), LB-08 (legal and privacy matrix), LB-26 (telemetry), OWNER-DOC-001 (approval receipts).

**Feature-specific:**
- Attendance of adult learners may still be personal data; guardian disclosure is a separate authorised relationship (feature 86).
- Biometric data is special-category in many jurisdictions: disabled; necessity, proportionality and an accessible alternative are mandatory prerequisites.
- Capture signals and device identifiers are minimised, short-retained and never sent to analytics (feature 83).
- Remarks may contain health information: separately authorised field with purpose, audience and retention.

---

## Documentation & Support

- **API documentation:** Swagger decorators on every new or changed endpoint; `backend/openapi.json` regenerated through `npm run swagger:export`; generated TypeScript and Dart projections refreshed through the pinned scripts.
- **Living references:** update `docs/architecture/ROUTE_CLASSIFICATION.md` when a route changes surface; `docs/architecture/RBAC.md` when a capability changes; the release profile and `PRODUCT_REQUIREMENT_REGISTER.csv` status through the governed rebind, never by hand-editing receipts.
- **Operator and teacher guides:** a short task-based guide in `docs/` for each affected role, in plain language, with screenshots only when the screen exists.
- **Runbooks:** each new operational failure mode gets an entry under `docs/ops/RUNBOOKS/` with detection, containment and recovery.
- **Release notes:** one entry in `CHANGELOG.md` per shipped behaviour change, naming the release profile and the feature.
- **Training and support routes:** support requests route to the solo operator in release 1 (OWNER-OPS-001); the support macro names the exact journey and the known limits.

**Feature-specific:**
- Lecturer guide: marking from Unmarked, handling rejected signals, corrections.
- Registrar guide: session batches, supersession, attendance units and policy versions.
- Runbook: revoke a reader or card, reconcile an offline roster, disable a method.

---

## Blueprint Reconciliation

**BLUEPRINT.md spans behind this feature** (all `ACCEPTED`, `owner_decision` none):

| Span | Line | Section | Candidate | Requirement |
|------|------|---------|-----------|-------------|
| BP-SPAN-0847 | 4485 | 19.5 Tertiary Attendance Management | BP-CAND-0517 | `BP-BLUEPRINT-0517-001` |
| BP-SPAN-0850 | 4505 | Attendance Model for Tertiary | BP-CAND-0519 | `BP-BLUEPRINT-0519-001` |
| BP-SPAN-0852 | 4514 | Attendance Discovery Data Sketch | BP-CAND-0520 | `BP-BLUEPRINT-0520-001` |
| BP-SPAN-0854 | 4526 | course_sessions | BP-CAND-0521 | `BP-BLUEPRINT-0521-001` |
| BP-SPAN-0856 | 4546 | course_attendance | BP-CAND-0522 | `BP-BLUEPRINT-0522-001` |
| BP-SPAN-0858 | 4565 | Session Creation | BP-CAND-0523 | `BP-BLUEPRINT-0523-001` |
| BP-SPAN-0862 | 4589 | Marking Attendance | BP-CAND-0525 | `BP-BLUEPRINT-0525-001` |
| BP-SPAN-0863 | 4596 | Marking Attendance | BP-CAND-0526 | `BP-BLUEPRINT-0526-001` |
| BP-SPAN-0865 | 4602 | Marking Attendance | BP-CAND-0527 | `BP-BLUEPRINT-0527-001` |
| BP-SPAN-0867 | 4612 | Marking Attendance | BP-CAND-0528 | `BP-BLUEPRINT-0528-001` |

**Contradictions and resolutions**

| # | Conflict | Resolution |
|---|----------|------------|
| 1 | BLUEPRINT line 4505 names 75% as an inherited example for eligibility. | Resolved: example, non-normative per BP-CAND-0519; FR-002 forbids a universal threshold. |
| 2 | The data sketch (line 4514 onward) lists tables with `present`, `absent`, `late`, `excused` and session-type enums. | Resolved: sketch is explicitly not a migration; values are candidate policy values; explicit `unmarked` is mandatory (FR-006). |
| 3 | BLUEPRINT sketch uses `organization_id` while ADR-006 and the live schema use tenant plus school leaf. | Resolved: keys carry tenant and leaf school (FR-003); naming follows the accepted ADR-006 pairing. |
| 4 | Biometric, QR and NFC are listed in one subsection; PRODUCT_SPEC splits them into separate operations. | Resolved: separate operations and gates (FR-009 to FR-012). |
| 5 | The live attendance module is class-and-day based and stores `attendance_percentage`; BLUEPRINT requires sessions and derived projections. | Resolved: O-85-1, reaffirmed 2026-12-22, chooses a separate course-attendance aggregate beside the unchanged school-day register, sharing scope, sealed-record, reasoned correction and atomic audit patterns, not tables. The decision approves the aggregate boundary, not activation. |
| 6 | The release profile has attendance in the portal for a school; BLUEPRINT calls attendance native-primary. | Resolved for the profile by OWNER-UX-001 Q2 (portal, online-only for the school cohort); tertiary stays native-primary in intent, disabled in release 1. |
| 7 | The profile excludes tertiary institutions. | Resolved: Release Status marks all rows disabled (LB-04). |

---

## Acceptance Criteria (Gherkin)

Anchors named in the Test Coverage Map are `JEST-CASE <file>::<describe> <it>` strings (Jest full name = describe path and test name joined by one space). Every scenario below cites its PRODUCT_SPEC acceptance id and requirement id; control prerequisites are written as verification-gate behaviour.

### US-85.1 — Course attendance activates separately from biometrics, eligibility and guardian disclosure

#### Scenario: Course attendance enabled alone activates no biometric, warning, exam-bar or guardian effect (BP-BLUEPRINT-0517-AC-001 / BP-BLUEPRINT-0517-001)
*   **Given** course attendance enabled
*   **And** biometric capture, warnings, exam consequences and guardian disclosure unapproved
*   **And** separately, course attendance disabled
*   **When** an attendance mark is committed or attendance capture and publication are attempted
*   **Then** with attendance disabled capture and publication deny
*   **And** with attendance enabled only the admitted attendance operation commits
*   **And** none of the secondary effects is activated or exposed

---

### US-85.2 — Attendance unit and denominator come from the approved policy

#### Scenario: Competency placement and a different threshold follow the unit policy with no universal percentage (BP-BLUEPRINT-0519-AC-001 / BP-BLUEPRINT-0519-001)
*   **Given** a competency placement and, separately, distinct lecture, tutorial and lab sessions with different registrations, exemptions and accommodations
*   **And** a different threshold in the approved unit policy and, separately, a missing rule
*   **When** denominators and consequences are derived
*   **Then** each denominator and consequence follows its exact policy and version
*   **And** no universal 75 percent is applied
*   **And** a missing rule produces pending review
*   **And** an authorised adverse eligibility decision retains notice and appeal

---

### US-85.3 — Course-attendance aggregates are reconciled before scoped migration

#### Scenario: Cross-tenant key or unreviewed duplicate aggregate in a migration proposal is rejected before execution (BP-BLUEPRINT-0520-AC-001 / BP-BLUEPRINT-0520-001)
*   **Given** a course-attendance migration proposal with a cross-tenant foreign key
*   **And** another with an unreviewed duplicate aggregate
*   **When** the migration review gate runs
*   **Then** both proposals are rejected before any schema execution
*   **And** every physical key must preserve tenant and leaf-school scope

---

### US-85.4 — Course sessions are versioned against exact offering, period, interval, resource and staff

#### Scenario: Inconsistent session version is rejected before publication (BP-BLUEPRINT-0521-AC-001 / BP-BLUEPRINT-0521-001)
*   **Given** a session whose display duration conflicts with its canonical interval
*   **And** a session whose staff assignment expired
*   **And** cross-school offerings or resources, label-only room identity or a changed timezone or calendar version
*   **When** publication is attempted and a lifecycle transition is requested on a completed or cancelled session
*   **Then** each inconsistent version is rejected
*   **And** the assigned staff version is retained separately from the publisher
*   **And** invalid lifecycle transitions are rejected
*   **And** corrections preserve prior versions and provenance
*   **And** no mutable status string or session-type enum authorises a transition

#### Scenario: Session batch replay returns the original identity or an explicit version conflict (BP-BLUEPRINT-0523-AC-001 / BP-BLUEPRINT-0523-001)
*   **Given** a committed session-batch publication
*   **And** a draft schedule and a published version, then a wrong offering, period or resource or a stale supersession
*   **And** a changed timetable version
*   **When** the publication is replayed after response loss and a supersession is attempted
*   **Then** the original committed identity is reused or an explicit version conflict is returned
*   **And** only the current authorised published version is visible
*   **And** failed supersession preserves it
*   **And** a successful replacement retains prior publication and independent recipient-delivery states

---

### US-85.5 — Capture signals stay separate from attendance decisions

#### Scenario: Check-in signal for an unmarked learner stays evidence and the learner stays unmarked (BP-BLUEPRINT-0522-AC-001 / BP-BLUEPRINT-0522-001)
*   **Given** an unmarked learner and a check-in signal
*   **And** records with the wrong roster, policy, base or operation identity or with client capture time used as receipt time
*   **And** manual capture enabled while NFC, QR and biometric are unapproved
*   **And** a permitted minimum remark
*   **When** the signal and records are received
*   **Then** the signal is retained separately
*   **And** unmarked is not silently replaced by present and no clinical remark is exposed
*   **And** inconsistent records are rejected without changing the aggregate
*   **And** canonical instant, school-local value, timezone and calendar version and separate capture and receipt provenance are retained
*   **And** unapproved methods cannot create a mark
*   **And** unauthorised remark read or correction denies and an authorised correction retains prior attribution

---

### US-85.6 — QR challenge responses are reviewed evidence

#### Scenario: Photographed and replayed QR challenges become reviewed evidence at most (BP-BLUEPRINT-0527-AC-001 / BP-BLUEPRINT-0527-001)
*   **Given** an expired QR challenge photographed and replayed as another learner
*   **And** a valid unexpired challenge for another offering, tenant, school or session, and one issued by an unauthorised actor
*   **When** responses are submitted
*   **Then** only an enrolled authenticated one-use response may enter evidence review
*   **And** a replayed or photographed challenge stays evidence subject to the approved risk and correction decision
*   **And** no lecturer correction is overwritten
*   **And** the cross-scope or unauthorised-issuer response records no presence
*   **And** an image or possession of an unexpired code alone is not verified attendance

---

### US-85.7 — NFC reader and card evidence is attested, ordered and revocable

#### Scenario: Out-of-order batch from a revoked reader or shared card is quarantined (BP-BLUEPRINT-0528-AC-001 / BP-BLUEPRINT-0528-001)
*   **Given** an out-of-order NFC batch from a revoked reader or a shared card
*   **And** a reader with attestation removed, tamper evidence, a repeated sequence, forged card-to-principal linkage or a reused same-session challenge
*   **When** the batch is submitted
*   **Then** the signal is rejected or unambiguously quarantined
*   **And** no new mark commits
*   **And** attributable rejected or pending evidence is retained for authorised reconciliation
*   **And** revoke and correction recovery are explicit
*   **And** possession of the card is not attendance

---

### US-85.8 — Biometric attendance stays disabled until every prerequisite is approved

#### Scenario: Biometric activation is denied unless every prerequisite is approved and a match alone commits nothing (BP-BLUEPRINT-0525-AC-001 / BP-BLUEPRINT-0525-001)
*   **Given** biometric attendance with each prerequisite removed in turn: legal basis, necessity, accessible alternative, template custody, liveness/error/bias evidence, device/provider threat model, human correction and appeal
*   **And** a legitimate approval set with a wrong or revoked enrolment, session or scope
*   **When** activation or a match is attempted
*   **Then** activation stays denied for that exact profile
*   **And** even with approvals a wrong or revoked enrolment, session or scope cannot commit attendance
*   **And** an authorised match is separate evidence subject to human correction and appeal
*   **And** raw templates never become attendance or telemetry payloads

#### Scenario: Approving QR capture only leaves biometric and NFC ingestion denied (BP-BLUEPRINT-0526-AC-001 / BP-BLUEPRINT-0526-001)
*   **Given** QR capture approved
*   **And** biometric and NFC without their own operation, threat and evidence decisions
*   **When** biometric or NFC ingestion is attempted
*   **Then** each absent independent operation is denied
*   **And** approving one method does not enable another

---

## Test Coverage Map

One row per `ac_map` entry of every graph task; machine-readable twin: `features/anchors/BPB-TERTIARY-ATTENDANCE-CAPTURE.json`. The graph write-path set is closed: D3 and D4 anchors are cases to be added to the nearest declared spec file, and a new source file outside the declared paths needs a graph amendment rather than an ad hoc file. State: `trace` = requirement-trace specification case; `new` = case to be authored in the declared file. No anchor reuses an existing test: a reused test must already prove its full AC at the right surface, and the nearby existing tests prove only adjacent behaviour, so they are listed below the table as regression guards, never as AC evidence.

| Scenario | Task | Requirement | AC | Executable anchor | State |
|----------|------|-------------|----|-------------------|-------|
| Course attendance enabled alone activates no biometric, warning, exam-bar or guardian effect | D1 | `BP-BLUEPRINT-0517-001` | `BP-BLUEPRINT-0517-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Competency placement and a different threshold follow the unit policy with no universal percentage | D1 | `BP-BLUEPRINT-0519-001` | `BP-BLUEPRINT-0519-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Cross-tenant key or unreviewed duplicate aggregate in a migration proposal is rejected before execution | D1 | `BP-BLUEPRINT-0520-001` | `BP-BLUEPRINT-0520-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Inconsistent session version is rejected before publication | D1 | `BP-BLUEPRINT-0521-001` | `BP-BLUEPRINT-0521-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Check-in signal for an unmarked learner stays evidence and the learner stays unmarked | D1 | `BP-BLUEPRINT-0522-001` | `BP-BLUEPRINT-0522-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Session batch replay returns the original identity or an explicit version conflict | D1 | `BP-BLUEPRINT-0523-001` | `BP-BLUEPRINT-0523-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Biometric activation is denied unless every prerequisite is approved and a match alone commits nothing | D1 | `BP-BLUEPRINT-0525-001` | `BP-BLUEPRINT-0525-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Approving QR capture only leaves biometric and NFC ingestion denied | D1 | `BP-BLUEPRINT-0526-001` | `BP-BLUEPRINT-0526-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Photographed and replayed QR challenges become reviewed evidence at most | D1 | `BP-BLUEPRINT-0527-001` | `BP-BLUEPRINT-0527-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Out-of-order batch from a revoked reader or shared card is quarantined | D1 | `BP-BLUEPRINT-0528-001` | `BP-BLUEPRINT-0528-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Course attendance enabled alone activates no biometric, warning, exam-bar or guardian effect | D2 | `BP-BLUEPRINT-0517-001` | `BP-BLUEPRINT-0517-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-attendance-capture-policy-helper.spec.ts::BPB-TERTIARY-ATTENDANCE-CAPTURE policy BP-BLUEPRINT-0517-AC-001 Course attendance enabled alone activates no biometric, warning, exam-bar or guardian effect` | new |
| Competency placement and a different threshold follow the unit policy with no universal percentage | D2 | `BP-BLUEPRINT-0519-001` | `BP-BLUEPRINT-0519-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-attendance-capture-policy-helper.spec.ts::BPB-TERTIARY-ATTENDANCE-CAPTURE policy BP-BLUEPRINT-0519-AC-001 Competency placement and a different threshold follow the unit policy with no universal percentage` | new |
| Cross-tenant key or unreviewed duplicate aggregate in a migration proposal is rejected before execution | D2 | `BP-BLUEPRINT-0520-001` | `BP-BLUEPRINT-0520-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-attendance-capture-policy-helper.spec.ts::BPB-TERTIARY-ATTENDANCE-CAPTURE policy BP-BLUEPRINT-0520-AC-001 Cross-tenant key or unreviewed duplicate aggregate in a migration proposal is rejected before execution` | new |
| Inconsistent session version is rejected before publication | D2 | `BP-BLUEPRINT-0521-001` | `BP-BLUEPRINT-0521-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-attendance-capture-policy-helper.spec.ts::BPB-TERTIARY-ATTENDANCE-CAPTURE policy BP-BLUEPRINT-0521-AC-001 Inconsistent session version is rejected before publication` | new |
| Check-in signal for an unmarked learner stays evidence and the learner stays unmarked | D2 | `BP-BLUEPRINT-0522-001` | `BP-BLUEPRINT-0522-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-attendance-capture-policy-helper.spec.ts::BPB-TERTIARY-ATTENDANCE-CAPTURE policy BP-BLUEPRINT-0522-AC-001 Check-in signal for an unmarked learner stays evidence and the learner stays unmarked` | new |
| Session batch replay returns the original identity or an explicit version conflict | D2 | `BP-BLUEPRINT-0523-001` | `BP-BLUEPRINT-0523-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-attendance-capture-policy-helper.spec.ts::BPB-TERTIARY-ATTENDANCE-CAPTURE policy BP-BLUEPRINT-0523-AC-001 Session batch replay returns the original identity or an explicit version conflict` | new |
| Biometric activation is denied unless every prerequisite is approved and a match alone commits nothing | D2 | `BP-BLUEPRINT-0525-001` | `BP-BLUEPRINT-0525-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-attendance-capture-policy-helper.spec.ts::BPB-TERTIARY-ATTENDANCE-CAPTURE policy BP-BLUEPRINT-0525-AC-001 Biometric activation is denied unless every prerequisite is approved and a match alone commits nothing` | new |
| Approving QR capture only leaves biometric and NFC ingestion denied | D2 | `BP-BLUEPRINT-0526-001` | `BP-BLUEPRINT-0526-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-attendance-capture-policy-helper.spec.ts::BPB-TERTIARY-ATTENDANCE-CAPTURE policy BP-BLUEPRINT-0526-AC-001 Approving QR capture only leaves biometric and NFC ingestion denied` | new |
| Photographed and replayed QR challenges become reviewed evidence at most | D2 | `BP-BLUEPRINT-0527-001` | `BP-BLUEPRINT-0527-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-attendance-capture-policy-helper.spec.ts::BPB-TERTIARY-ATTENDANCE-CAPTURE policy BP-BLUEPRINT-0527-AC-001 Photographed and replayed QR challenges become reviewed evidence at most` | new |
| Out-of-order batch from a revoked reader or shared card is quarantined | D2 | `BP-BLUEPRINT-0528-001` | `BP-BLUEPRINT-0528-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-attendance-capture-policy-helper.spec.ts::BPB-TERTIARY-ATTENDANCE-CAPTURE policy BP-BLUEPRINT-0528-AC-001 Out-of-order batch from a revoked reader or shared card is quarantined` | new |
| Course attendance enabled alone activates no biometric, warning, exam-bar or guardian effect | D3 | `BP-BLUEPRINT-0517-001` | `BP-BLUEPRINT-0517-AC-001` | `JEST-CASE backend/src/attendance/attendance.service.spec.ts::BPB-TERTIARY-ATTENDANCE-CAPTURE domain BP-BLUEPRINT-0517-AC-001 Course attendance enabled alone activates no biometric, warning, exam-bar or guardian effect` | new |
| Competency placement and a different threshold follow the unit policy with no universal percentage | D3 | `BP-BLUEPRINT-0519-001` | `BP-BLUEPRINT-0519-AC-001` | `JEST-CASE backend/src/attendance/attendance-sessions.service.spec.ts::BPB-TERTIARY-ATTENDANCE-CAPTURE domain BP-BLUEPRINT-0519-AC-001 Competency placement and a different threshold follow the unit policy with no universal percentage` | new |
| Cross-tenant key or unreviewed duplicate aggregate in a migration proposal is rejected before execution | D3 | `BP-BLUEPRINT-0520-001` | `BP-BLUEPRINT-0520-AC-001` | `JEST-CASE backend/src/attendance/attendance.module.spec.ts::BPB-TERTIARY-ATTENDANCE-CAPTURE domain BP-BLUEPRINT-0520-AC-001 Cross-tenant key or unreviewed duplicate aggregate in a migration proposal is rejected before execution` | new |
| Inconsistent session version is rejected before publication | D3 | `BP-BLUEPRINT-0521-001` | `BP-BLUEPRINT-0521-AC-001` | `JEST-CASE backend/src/attendance/attendance-sessions.service.spec.ts::BPB-TERTIARY-ATTENDANCE-CAPTURE domain BP-BLUEPRINT-0521-AC-001 Inconsistent session version is rejected before publication` | new |
| Check-in signal for an unmarked learner stays evidence and the learner stays unmarked | D3 | `BP-BLUEPRINT-0522-001` | `BP-BLUEPRINT-0522-AC-001` | `JEST-CASE backend/src/attendance/attendance-mark.service.spec.ts::BPB-TERTIARY-ATTENDANCE-CAPTURE domain BP-BLUEPRINT-0522-AC-001 Check-in signal for an unmarked learner stays evidence and the learner stays unmarked` | new |
| Session batch replay returns the original identity or an explicit version conflict | D3 | `BP-BLUEPRINT-0523-001` | `BP-BLUEPRINT-0523-AC-001` | `JEST-CASE backend/src/attendance/attendance-sessions.service.spec.ts::BPB-TERTIARY-ATTENDANCE-CAPTURE domain BP-BLUEPRINT-0523-AC-001 Session batch replay returns the original identity or an explicit version conflict` | new |
| Biometric activation is denied unless every prerequisite is approved and a match alone commits nothing | D3 | `BP-BLUEPRINT-0525-001` | `BP-BLUEPRINT-0525-AC-001` | `JEST-CASE backend/src/attendance/attendance-write-authz.helper.spec.ts::BPB-TERTIARY-ATTENDANCE-CAPTURE domain BP-BLUEPRINT-0525-AC-001 Biometric activation is denied unless every prerequisite is approved and a match alone commits nothing` | new |
| Approving QR capture only leaves biometric and NFC ingestion denied | D3 | `BP-BLUEPRINT-0526-001` | `BP-BLUEPRINT-0526-AC-001` | `JEST-CASE backend/src/attendance/attendance-write-authz.helper.spec.ts::BPB-TERTIARY-ATTENDANCE-CAPTURE domain BP-BLUEPRINT-0526-AC-001 Approving QR capture only leaves biometric and NFC ingestion denied` | new |
| Photographed and replayed QR challenges become reviewed evidence at most | D3 | `BP-BLUEPRINT-0527-001` | `BP-BLUEPRINT-0527-AC-001` | `JEST-CASE backend/src/attendance/attendance-bulk.service.spec.ts::BPB-TERTIARY-ATTENDANCE-CAPTURE domain BP-BLUEPRINT-0527-AC-001 Photographed and replayed QR challenges become reviewed evidence at most` | new |
| Out-of-order batch from a revoked reader or shared card is quarantined | D3 | `BP-BLUEPRINT-0528-001` | `BP-BLUEPRINT-0528-AC-001` | `JEST-CASE backend/src/attendance/attendance-bulk.service.spec.ts::BPB-TERTIARY-ATTENDANCE-CAPTURE domain BP-BLUEPRINT-0528-AC-001 Out-of-order batch from a revoked reader or shared card is quarantined` | new |
| Course attendance enabled alone activates no biometric, warning, exam-bar or guardian effect | D4 | `BP-BLUEPRINT-0517-001` | `BP-BLUEPRINT-0517-AC-001` | `JEST-CASE backend/src/attendance/attendance.controller.spec.ts::BPB-TERTIARY-ATTENDANCE-CAPTURE surface BP-BLUEPRINT-0517-AC-001 Course attendance enabled alone activates no biometric, warning, exam-bar or guardian effect` | new |
| Competency placement and a different threshold follow the unit policy with no universal percentage | D4 | `BP-BLUEPRINT-0519-001` | `BP-BLUEPRINT-0519-AC-001` | `JEST-CASE backend/src/attendance/attendance.controller.spec.ts::BPB-TERTIARY-ATTENDANCE-CAPTURE surface BP-BLUEPRINT-0519-AC-001 Competency placement and a different threshold follow the unit policy with no universal percentage` | new |
| Cross-tenant key or unreviewed duplicate aggregate in a migration proposal is rejected before execution | D4 | `BP-BLUEPRINT-0520-001` | `BP-BLUEPRINT-0520-AC-001` | `JEST-CASE backend/src/attendance/attendance-organization-scope.spec.ts::BPB-TERTIARY-ATTENDANCE-CAPTURE surface BP-BLUEPRINT-0520-AC-001 Cross-tenant key or unreviewed duplicate aggregate in a migration proposal is rejected before execution` | new |
| Inconsistent session version is rejected before publication | D4 | `BP-BLUEPRINT-0521-001` | `BP-BLUEPRINT-0521-AC-001` | `JEST-CASE backend/src/attendance/dto/attendance-session.dto.spec.ts::BPB-TERTIARY-ATTENDANCE-CAPTURE surface BP-BLUEPRINT-0521-AC-001 Inconsistent session version is rejected before publication` | new |
| Check-in signal for an unmarked learner stays evidence and the learner stays unmarked | D4 | `BP-BLUEPRINT-0522-001` | `BP-BLUEPRINT-0522-AC-001` | `JEST-CASE backend/src/attendance/attendance-write.controller.spec.ts::BPB-TERTIARY-ATTENDANCE-CAPTURE surface BP-BLUEPRINT-0522-AC-001 Check-in signal for an unmarked learner stays evidence and the learner stays unmarked` | new |
| Session batch replay returns the original identity or an explicit version conflict | D4 | `BP-BLUEPRINT-0523-001` | `BP-BLUEPRINT-0523-AC-001` | `JEST-CASE backend/src/attendance/attendance-sessions.service.spec.ts::BPB-TERTIARY-ATTENDANCE-CAPTURE surface BP-BLUEPRINT-0523-AC-001 Session batch replay returns the original identity or an explicit version conflict` | new |
| Biometric activation is denied unless every prerequisite is approved and a match alone commits nothing | D4 | `BP-BLUEPRINT-0525-001` | `BP-BLUEPRINT-0525-AC-001` | `JEST-CASE backend/src/attendance/attendance-write.controller.spec.ts::BPB-TERTIARY-ATTENDANCE-CAPTURE surface BP-BLUEPRINT-0525-AC-001 Biometric activation is denied unless every prerequisite is approved and a match alone commits nothing` | new |
| Approving QR capture only leaves biometric and NFC ingestion denied | D4 | `BP-BLUEPRINT-0526-001` | `BP-BLUEPRINT-0526-AC-001` | `JEST-CASE backend/src/attendance/attendance-write.controller.spec.ts::BPB-TERTIARY-ATTENDANCE-CAPTURE surface BP-BLUEPRINT-0526-AC-001 Approving QR capture only leaves biometric and NFC ingestion denied` | new |
| Photographed and replayed QR challenges become reviewed evidence at most | D4 | `BP-BLUEPRINT-0527-001` | `BP-BLUEPRINT-0527-AC-001` | `JEST-CASE backend/src/attendance/attendance-write.controller.spec.ts::BPB-TERTIARY-ATTENDANCE-CAPTURE surface BP-BLUEPRINT-0527-AC-001 Photographed and replayed QR challenges become reviewed evidence at most` | new |
| Out-of-order batch from a revoked reader or shared card is quarantined | D4 | `BP-BLUEPRINT-0528-001` | `BP-BLUEPRINT-0528-AC-001` | `JEST-CASE backend/src/attendance/dto/bulk-mark-attendance.dto.spec.ts::BPB-TERTIARY-ATTENDANCE-CAPTURE surface BP-BLUEPRINT-0528-AC-001 Out-of-order batch from a revoked reader or shared card is quarantined` | new |
| Course attendance enabled alone activates no biometric, warning, exam-bar or guardian effect | D5 | `BP-BLUEPRINT-0517-001` | `BP-BLUEPRINT-0517-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-attendance-capture-acceptance.spec.ts::BPB-TERTIARY-ATTENDANCE-CAPTURE acceptance BP-BLUEPRINT-0517-AC-001 Course attendance enabled alone activates no biometric, warning, exam-bar or guardian effect` | new |
| Competency placement and a different threshold follow the unit policy with no universal percentage | D5 | `BP-BLUEPRINT-0519-001` | `BP-BLUEPRINT-0519-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-attendance-capture-acceptance.spec.ts::BPB-TERTIARY-ATTENDANCE-CAPTURE acceptance BP-BLUEPRINT-0519-AC-001 Competency placement and a different threshold follow the unit policy with no universal percentage` | new |
| Cross-tenant key or unreviewed duplicate aggregate in a migration proposal is rejected before execution | D5 | `BP-BLUEPRINT-0520-001` | `BP-BLUEPRINT-0520-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-attendance-capture-acceptance.spec.ts::BPB-TERTIARY-ATTENDANCE-CAPTURE acceptance BP-BLUEPRINT-0520-AC-001 Cross-tenant key or unreviewed duplicate aggregate in a migration proposal is rejected before execution` | new |
| Inconsistent session version is rejected before publication | D5 | `BP-BLUEPRINT-0521-001` | `BP-BLUEPRINT-0521-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-attendance-capture-acceptance.spec.ts::BPB-TERTIARY-ATTENDANCE-CAPTURE acceptance BP-BLUEPRINT-0521-AC-001 Inconsistent session version is rejected before publication` | new |
| Check-in signal for an unmarked learner stays evidence and the learner stays unmarked | D5 | `BP-BLUEPRINT-0522-001` | `BP-BLUEPRINT-0522-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-attendance-capture-acceptance.spec.ts::BPB-TERTIARY-ATTENDANCE-CAPTURE acceptance BP-BLUEPRINT-0522-AC-001 Check-in signal for an unmarked learner stays evidence and the learner stays unmarked` | new |
| Session batch replay returns the original identity or an explicit version conflict | D5 | `BP-BLUEPRINT-0523-001` | `BP-BLUEPRINT-0523-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-attendance-capture-acceptance.spec.ts::BPB-TERTIARY-ATTENDANCE-CAPTURE acceptance BP-BLUEPRINT-0523-AC-001 Session batch replay returns the original identity or an explicit version conflict` | new |
| Biometric activation is denied unless every prerequisite is approved and a match alone commits nothing | D5 | `BP-BLUEPRINT-0525-001` | `BP-BLUEPRINT-0525-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-attendance-capture-acceptance.spec.ts::BPB-TERTIARY-ATTENDANCE-CAPTURE acceptance BP-BLUEPRINT-0525-AC-001 Biometric activation is denied unless every prerequisite is approved and a match alone commits nothing` | new |
| Approving QR capture only leaves biometric and NFC ingestion denied | D5 | `BP-BLUEPRINT-0526-001` | `BP-BLUEPRINT-0526-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-attendance-capture-acceptance.spec.ts::BPB-TERTIARY-ATTENDANCE-CAPTURE acceptance BP-BLUEPRINT-0526-AC-001 Approving QR capture only leaves biometric and NFC ingestion denied` | new |
| Photographed and replayed QR challenges become reviewed evidence at most | D5 | `BP-BLUEPRINT-0527-001` | `BP-BLUEPRINT-0527-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-attendance-capture-acceptance.spec.ts::BPB-TERTIARY-ATTENDANCE-CAPTURE acceptance BP-BLUEPRINT-0527-AC-001 Photographed and replayed QR challenges become reviewed evidence at most` | new |
| Out-of-order batch from a revoked reader or shared card is quarantined | D5 | `BP-BLUEPRINT-0528-001` | `BP-BLUEPRINT-0528-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-attendance-capture-acceptance.spec.ts::BPB-TERTIARY-ATTENDANCE-CAPTURE acceptance BP-BLUEPRINT-0528-AC-001 Out-of-order batch from a revoked reader or shared card is quarantined` | new |

**Adjacent existing tests (regression guards that must stay green; not anchors, because none proves its full AC):**

- D3 `BP-BLUEPRINT-0523-AC-001`: `JEST-CASE backend/src/attendance/attendance-sessions.service.spec.ts::AttendanceSessionsService createSession tenant-calendar day guard is idempotent: returns the existing session on a re-submit instead of a duplicate create`
- D4 `BP-BLUEPRINT-0523-AC-001`: `JEST-CASE backend/src/attendance/attendance-sessions.service.spec.ts::AttendanceSessionsService createSession tenant-calendar day guard concurrent double-submit (offline-sync retry) returns the winning session on a P2002 instead of surfacing a 500`

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement Feature 85 (BPB-TERTIARY-ATTENDANCE-CAPTURE) from @features/feature-85-tertiary-attendance-capture.md on branch `feature/85-tertiary-attendance-capture` (start from current `dev`; short-lived feature branch; PR to `dev` only).

Read first: CLAUDE.md, docs/architecture/MASTERPIECE_WORKFLOW.md, docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md (clauses cited above), docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md and this file's Release Status section.

Layer order (graph packages): D1 specification trace -> D2 pure policy helper + its spec -> D3 backend operations, DTOs (class-validator), Swagger, migrations, generated-contract refresh -> D4 portal / native surfaces and controller contract tests -> D5 acceptance spec that exercises every scenario end to end.
Map every Gherkin scenario to its anchors in the Test Coverage Map and the machine-readable twin features/anchors/BPB-TERTIARY-ATTENDANCE-CAPTURE.json; every anchor must exist under exactly that file and full name. Write each test first, watch it fail, then implement.
Edit only the files declared in the task write_paths. Never hand-edit generated files or supabase/config.toml. Route all business data through NestJS; predicate tenant, school and resource scope explicitly on every Prisma query (service_role bypasses RLS). Keep god-file caps (services 200 lines, controllers 150).
Verification: check `docker info`, then `node scripts/canonical-backend-verification.mjs run` followed immediately by `check`; run `bash scripts/ci-local-gates.sh`; prove each new guard with a mutation (revert, fail, restore, pass).
If routes, payloads, schema or product rules change, update the OpenAPI export, docs/architecture references and the living reference in the same PR.
Complete the Definition of Done. Do not implement behaviour that is not in this spec; where this spec says OPEN, stop at the decision id and ask the owner.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-TERTIARY-ATTENDANCE-CAPTURE.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPB-TERTIARY-ATTENDANCE-CAPTURE`: `backend/src/attendance/tertiary-attendance-capture.controller.ts`, `backend/src/attendance/tertiary-attendance-capture.helper.ts`, `backend/src/attendance/dto/tertiary-attendance-capture.dto.ts`

---

## Definition of Done

- [ ] every anchor in the Test Coverage Map implemented and passing in its canonical check (`CANONICAL-SPECIFICATION-V1` for D1, `CANONICAL-BACKEND-V1` for D2/D4/D5, `CANONICAL-MULTISURFACE-V1` for D3)
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated through the pinned scripts (`cd backend && npm run swagger:export`), whole diff reviewed
- [ ] isolation / authorization negative tests pass (wrong tenant, wrong school leaf, wrong resource, stale role rank, revoked grant)
- [ ] UX states + accessibility verified (loading, empty, error, denied, conflict, offline/online-only); docs and living reference updated
- [ ] every mutating operation proves idempotency (same key + payload returns the original result; same key + changed payload returns `409 IDEMPOTENCY_CONFLICT`) and every limiter returns `429` under burst with a counter shared across two instances
- [ ] in a FIRST_SCHOOL_PORTAL_V1 build every `/tertiary/attendance/**` route answers the single registered disabled response before any domain read, and no tertiary screen or navigation entry renders
- [ ] the static guard (semgrep rule) rejecting literal attendance thresholds/grace constants is added to `.claude/semgrep/brightpath-invariants.yml` and proven by mutation
- [ ] authorization-denial logs inspected in a test: no learner, session, card or reader identifier and no body appears
- [ ] graph product completion recorded; release-profile status updated; no claim beyond the Release Status section

---

## Out of Scope

- Eligibility decisions, warnings, notices, excuse and appeal flows, late-arrival semantics and engagement analytics (feature 86); this feature keeps only the attendance unit and denominator rule, including the pending-review state and the notice and appeal retained for an authorised adverse eligibility decision (`BP-BLUEPRINT-0519-001`).
- Course registration, offerings, timetable authoring and capacity (feature 88).
- Examination attendance, sittings and seating (feature 87).
- School-level (primary or secondary) daily attendance rows `BP-ATTENDANCE-*` (school attendance lane; list A in the release profile).
- SMS and USSD check-in (feature 86 owns the distinct operation).
- Biometric enrolment hardware, vendor selection and template custody (disabled; separate future decision).
- Telemetry and analytics of attendance behaviour (feature 83).

---

## Release Status

| Item | Status in FIRST_SCHOOL_PORTAL_V1 |
|------|----------------------------------|
| All 10 requirements | `FULL_SCOPE_PROPOSAL_UNAPPROVED`; **disabled**: the profile excludes tertiary institutions (LB-04 Option A). |
| School attendance neighbours | `BP-ATTENDANCE-POLICY-001`, `-SESSION-001`, `-CAPTURE-001`, `-COMMIT-001`, `-CORRECT-001`, `-PROJECTION-001` are list A (portal, online-only per OWNER-UX-001 Q2); `BP-ATTENDANCE-BULK-001` is list B, disabled. They are separate operations this feature does not enable. |
| Capture methods | QR, NFC and biometric: no manifest row exists; biometric needs eight approvals. |
| Waiting on owners | Tertiary institution-type decision (LB-04 reversal), legal matrix for any biometric, native threat-model ADR. Aggregate reconciliation is decided by O-85-1, reaffirmed 2026-12-22; it enables nothing. |
| Post-launch | Entire lane. |

Allowed claim: none.

**Activation blockers from the register (generated).** 10 of the 10 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

**Guiding question:** if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? The answer below is conditional on the owner actions named in Release Status; nothing here may be called FIXED-NOT-LIVE without a named owner action.

### 1. Specification integrity

**Objective evidence that this spec is the correct, current, complete-enough expression of the intended outcome:**
- The 10 ac_map entries were read verbatim from `PRODUCT_SPEC.md`; BLUEPRINT.md spans 4485 to 4612 are `ACCEPTED`; PLAN criteria SOURCE-BP-CAND-0517 to -0528 supply signals and recovery text.
- The live `attendance` module and Prisma schema (class-day registers, stored percentage, no sessions or evidence) were read to record present-versus-required gaps; the Flutter attendance data layer exists and is the native consumer.
- Honest limit: no approved tertiary profile exists, and the school defaults (LB-07-ATTENDANCE) are agent-decided under delegation, not owner-approved.

**Falsifiers - evidence that would prove this specification wrong:**
- Evidence invalidates the separate aggregate boundary chosen by O-85-1: a successor domain decision must precede changing FR-003 or sharing school-attendance tables.
- A jurisdiction requires a mandatory attendance threshold: it must arrive as an approved policy, not a default; if it requires biometrics the necessity case is made then.
- Lecturers will not tolerate Unmarked-first capture on large lectures: the UX needs a reviewed bulk-with-confirmation exception rather than default-present.
- QR/NFC risk review cannot distinguish proxy from genuine presence at acceptable false-positive rates: methods remain evidence-only.
- Offline roster loss rates exceed the profile limit on target devices: the allowlisted intent design needs revision.

### 2. Implementation conformance

Traceability chain (requirement -> AC -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control):

| Requirement and AC | Decision | Implementation boundary | Independent evidence | Production signal | Recovery control |
|---|---|---|---|---|---|
| `0517-001` / `0517-AC-001` | LB-04 (disabled) | activation flags, D2 `attendanceActivation` | D2/D5 activation matrix | `capture_signals_total{method,outcome}` | Disable the row |
| `0519-001`, `0520-001` | plan decision ids; O-85-1 (separate aggregate, reaffirmed 2026-12-22) | `attendance-sessions.*`, review gate | unit-policy and migration-gate cases | `roster_conflict` | Pending review; reject migration |
| `0521-001`, `0523-001` | timetable lane | session service, DTO, batch idempotency | version and replay cases | `session_publication_conflicts_total` | Supersede; keep prior version |
| `0522-001` | LB-07-ATTENDANCE defaults | mark service, evidence model | signal/decision separation cases | `capture_signal_rejected` | Human correction appends |
| `0525-001`, `0526-001` | none (disabled) | biometric gate | eight-prerequisite removal cases | `accessible_fallback_used` | Stay disabled |
| `0527-001`, `0528-001` | native threat-model ADR (pending) | QR/NFC evidence services | replay/photo/sequence cases | `qr_responses_rejected_total`, `nfc_batches_quarantined_total` | Revoke reader/card; reconcile |

**Detect:** the plan signals capture_signal_rejected, roster_conflict and accessible_fallback_used plus the metrics above and the no-literal static guard.

**Contain:** per-method manifest rows, emergency-disable key, revoke reader or card, lock affected partitions of the offline queue.

**Reverse:** Vercel rollback; disable the lane; corrections append; revoked signals become explicit evidence states.

A disabled profile row, release guard or kill switch contains current risk but is not conformance evidence for the code behind it: dormant admitted code stays in audit scope until independently verified, removed from the artifact or placed out of scope by an authorised disposition (current-impact versus activation reachability).

### 3. Completion path

| State | What makes it true for this feature |
|---|---|
| IMPLEMENTED | All 50 anchors exist in their declared files; D2 helper and reconciliation decision recorded. |
| VERIFIED | Canonical backend battery green; Flutter attendance tests green with mutation proofs for the activation matrix and evidence gates. |
| CODE-CONVERGED | Zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H across the attendance paths. |
| RELEASE-READY | Only if a tertiary profile exists: approved attendance policy, session policy, device/network measurements on the named low-end phone, native threat-model ADR for QR/NFC. |
| PRODUCTION-COMPLETE | Not applicable until enabled and observed; nothing in FIRST_SCHOOL_PORTAL_V1 depends on it. |

**Owned follow-ups:**
- Engineering: implement the separate aggregate decided by O-85-1 and recorded in the draft aggregate ADR; deprecate the stored percentage.
- Owner: tertiary institution-type decision; any biometric necessity case.
- Native lane: allowlisted roster intent contract and device measurements.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

**Assigned-lecturer binding (PROVISIONAL, 2026-12-29).** Admission and the capability never say which lecturer. After them, and before any other read, replay or write, each operation below MUST refuse with `TERTIARY_ATTENDANCE.CAPABILITY.REQUIRED` (403) a caller who is not the lecturer currently assigned in that tenant and school (a current assignment of a live staff record of the caller). A missing session and another lecturer's session are refused alike; publish of a batch that does not exist in the school still answers 404. On the two biometric routes the FR-009 prerequisite denial is answered first, unchanged, and this rule applies once every prerequisite is approved.

**Assigned-lecturer binding inside the write (PROVISIONAL, 2026-12-29).** A check made before the write is not enough. The correction, NFC batch and publication writes MUST recheck the caller's assignment inside their own transaction, before any write or replayed result, and share-lock the assignment and the live staff record until commit, so an assignment ended in between is refused and nothing is written. A publication MUST also be refused, with nothing written, when the live publication it would supersede names a current assignment that is not the caller's: a lecturer never hides another lecturer's published sessions. An ended assignment does not block its replacement. Both refusals are `TERTIARY_ATTENDANCE.CAPABILITY.REQUIRED` (403). This admits nobody new: who may publish a timetable shared by several lecturers is an open owner question, and until it is answered such a publication is refused.

| Operation | The caller must be |
|---|---|
| Session draft | the lecturer of every staff assignment the draft names, on the drafted offering |
| Session publish | the lecturer of every staff assignment the stored batch names, on its offering; a replay is refused alike |
| Session correction | the lecturer of that session |
| NFC batch submission | the lecturer of the batch's session |
| Biometric match | the lecturer of the named session |
| Biometric enrolment | nobody: an enrolment names no session or offering, so no lecturer is assigned to it and every caller is refused |

Delegates are not served: no delegate record exists. Who else may publish a batch, and who may enrol, are owner questions.
