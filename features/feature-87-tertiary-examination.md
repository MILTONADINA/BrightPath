# Feature: Tertiary Examination Registration, Scheduling, Custody and Results

**Feature ID:** 87
**BrightPath feature:** BPB-TERTIARY-EXAMINATION
**Branch pattern:** `feature/87-tertiary-examination`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Run tertiary examinations as independently gated modes whose periods, registrations, components, venues, seats, invigilators, schedules, cards, custody, results and reports are scoped to the exact school leaf, versioned and published atomically, with registration, finance, accommodation, sitting and results kept as separate authorities, minimal accommodation disclosure, immutable moderated results, and an honest connected-versus-cached boundary.
**Graph tasks:** PRODUCT-D1-BPB-TERTIARY-EXAMINATION (spec) · PRODUCT-D2..D5-BPB-TERTIARY-EXAMINATION (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): no cross-feature edge; always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): Feature 88 (registration: programme, course and offering versions, academic periods) supplies the exact offerings; feature 86 (attendance decisions) supplies eligibility decisions; feature 84 (admission and progression) consumes results and awards. Graph prerequisites below cover the university scaffolding.
**Related:** PRODUCT_SPEC `BP-BLUEPRINT-0558-001` to `0578-001` (21 requirements); BLUEPRINT.md section 20.5 (Exam Management, Tertiary); INV-TIME-001, INV-TIME-006, INV-TIME-007, INV-TENANCY-004, INV-CONC-002, INV-AUTHZ-004, INV-AUTHZ-021, INV-AUTHZ-023, INV-TRUTH-008; owner decisions LB-04, LB-07, LB-08; release profile FIRST_SCHOOL_PORTAL_V1 sections 1, 2 and 3

---

## User Stories

### US-87.1: Each examination mode is gated independently on scoped aggregates
**As a** registrar enabling an examination mode  
**I want to** written, practical, oral, competency and external modes to be activated one by one on tenant-plus-school-scoped, versioned aggregates  
**So that** enabling a written exam never lets an oral or digital sitting borrow its admission, and a tenant-only foreign key or a created_at deadline is rejected in review

**Priority:** P1  
**Independent test:** Approve written only and attempt an oral, digital or practical sitting (each denies). Propose exam relations with tenant-only keys or created_at as a deadline (review rejects)  
**Acceptance scenarios:** see ### US-87.1 under Acceptance Criteria

### US-87.2: Exam periods have explicit, versioned windows
**As a** exam officer  
**I want to** to publish exam-period intervals and lifecycle with explicit inclusive or exclusive registration boundaries in the school timezone  
**So that** registering one instant before, on or after a boundary behaves exactly as the published version says, even across timezone changes

**Priority:** P1  
**Independent test:** Register at, before and after window boundaries across a school timezone change; the explicit policy is applied and prior published windows stay intact; a draft period is non-active  
**Acceptance scenarios:** see ### US-87.2 under Acceptance Criteria

### US-87.3: Registration, finance, accommodation and sitting outcomes stay separate
**As a** learner or exam officer  
**I want to** registration decisions to be separate from payment, clinical accommodation, sitting attendance, script custody and published results  
**So that** a payment flag never creates settlement, a diagnosis never appears on a registration, and attempts and retakes keep their history

**Priority:** P1  
**Independent test:** Attach a payment flag or diagnosis to registration (refused); exercise approved, denied, cancelled, expired and corrected transitions from a non-approved initial state; repeat an attempt request and create an authorised supplementary attempt  
**Acceptance scenarios:** see ### US-87.3 under Acceptance Criteria

### US-87.4: Exam schedules are exact, component-aware and venue-safe
**As a** timetabler  
**I want to** each exam bound to its exact offering, school-local interval, component identity and a venue admitted by current safety and accessibility evidence  
**So that** mismatched scopes or durations, duplicate publication of one component and unsafe venues never reach publication

**Priority:** P1  
**Independent test:** Schedule with mismatched offering scope or interval (rejected); publish two components for one course and period then replay one (second accepted, replay deduplicated); create a venue with capacity but no safety approval (unschedulable)  
**Acceptance scenarios:** see ### US-87.4 under Acceptance Criteria

### US-87.5: Seats and invigilators are exact reservations and lifecycle transitions
**As a** exam officer  
**I want to** per-candidate seat reservations and invigilator assignments to be versioned with acceptance, replacement and cancellation states  
**So that** aggregate counts and role labels never over-seat a room or appoint someone with expired authority

**Priority:** P1  
**Independent test:** Race seat allocation with matching counts but overlapping seats (exact reservations prevent duplicates); replace an invigilator with expired authority or no acknowledgment (refused, history preserved)  
**Acceptance scenarios:** see ### US-87.5 under Acceptance Criteria

### US-87.6: Schedules publish atomically before any notification
**As a** exam officer  
**I want to** publication to be an immutable atomic version with delivery tracked separately  
**So that** a rollback leaves no visible publication or dispatchable notification and an outage after commit never republishes or duplicates an effect

**Priority:** P1  
**Independent test:** Force rollback before commit (nothing visible or dispatchable); force provider outage and response loss after commit (publication stands, delivery pending, retry does not republish)  
**Acceptance scenarios:** see ### US-87.6 under Acceptance Criteria

### US-87.7: Exam cards come from current decisions and never prove payment
**As a** learner  
**I want to** to confirm my exact published exams, request special arrangements and receive my card or admission slip only for my current approved registration  
**So that** requesting an arrangement is not approval and rendering a card proves no payment

**Priority:** P2  
**Independent test:** Request a card before approval (refused); confirm exams and request arrangements (request does not approve); a lawful waiver registers without fictitious settlement  
**Acceptance scenarios:** see ### US-87.7 under Acceptance Criteria

### US-87.8: Eligibility, planning and accommodations are explicit, noticed and minimal

#### FR-019-J088-J104 — exam arrangements (PROVISIONAL, CTO 2026-12-31)

| Named school permission | Connected act | Disclosure |
| --- | --- | --- |
| `tertiary.accommodation.read` | Pick a registration, record a request, inspect one request | Private reason on detail only |
| `tertiary.accommodation.approve` | Inspect one request and approve operational adjustments | Private reason on detail only |

Neither permission is assigned by default; both require a live second factor and an explicit current grant in the learner's active school. Neither grants hostel or financial access. Pending operations are not release admissions. PROVISIONAL: a request is a draft, not a decision. Refuse missing school/learner identity, self-service, stale drafts and ambiguous scope. No reason in lists, exports, logs or operational decisions.

- AC1 (`ExamAccommodations.test.tsx`, `exam-accommodations.http.spec.ts`): from the exams menu pick a learner and period without entering IDs; submit a draft, review its detail and approve separately. Show empty, loading, success and refusal states.
- AC2 (`exam-accommodations.http.spec.ts`): real session-to-school guard chain with access_grants only; deny missing, revoked, wrong school/tenant, unelevated and support access. Lists omit reasons.
- AC3 (`exam-accommodations.http.spec.ts`): deny the drafter even with approval authority; only a different principal can append the decision.
- AC4: backend and portal type checks, 300-line portal, 200-line service and 150-line controller caps.
**As a** exam officer and invigilator  
**I want to** restrictions to be explicit, noticed and appealable, plans to be human-published, and invigilators to see only operational adjustments  
**So that** no implicit debt or attendance bar, no algorithm-conferred authority and no diagnosis in a roster

**Priority:** P2  
**Independent test:** Apply an implicit debt bar or 75 percent threshold (denied); use a deterministic proposal as authority (refused, human publication required); request accommodations as an invigilator (operational fields only)  
**Acceptance scenarios:** see ### US-87.8 under Acceptance Criteria

### US-87.9: Custody, identity and recovery are specified per assessment mode
**As a** invigilator or operator  
**I want to** each practical, oral, digital, competency or take-home mode to have its own identity, timing, submission, custody and recovery evidence  
**So that** paper custody never proves a digital assessment and integrity suspicion never becomes a finding

**Priority:** P2  
**Independent test:** Apply paper custody as proof of a digital assessment (admission incomplete); report an integrity suspicion as proven misconduct (refused; custody gap and appeal retained)  
**Acceptance scenarios:** see ### US-87.9 under Acceptance Criteria

### US-87.10: Results are moderated, immutable and separate from retake decisions
**As a** grader and board  
**I want to** pseudonymous versioned marks, conflict-checked moderation and immutable publication  
**So that** an unmoderated mark never publishes and supplementary, retake and deferred decisions each keep their own reason, notice and appeal

**Priority:** P2  
**Independent test:** Publish from an unmoderated mark and auto-schedule a retake (both refused); a published correction links the exact transcript and GPA source  
**Acceptance scenarios:** see ### US-87.10 under Acceptance Criteria

### US-87.11: Reports are exact, suppressed for small cohorts and never falsely complete
**As a** exam officer and analyst  
**I want to** registration, venue-utilisation, sitting-attendance and grade-distribution reports with scope, source version, denominator and completeness  
**So that** small cohorts cannot be re-identified and a concurrent correction cannot yield a falsely current complete report

**Priority:** P2  
**Independent test:** Filter a distribution to an identifiable small cohort (consistent suppression across report and export); correct a source mid-report (omitted rows flagged, never claimed complete)  
**Acceptance scenarios:** see ### US-87.11 under Acceptance Criteria

### US-87.12: Connected versus cached exam boundaries are explicit
**As a** learner or invigilator on a poor network  
**I want to** cached views to be version-stamped and expiring and connected ceremonies to say so  
**So that** an uncached first load offline or a replay after revocation shows an honest denied or connected path, never a false submission

**Priority:** P2  
**Independent test:** Open an uncached exam view offline and replay a registration after revocation: explicit connected or denied outcomes, no blanket offline claim  
**Acceptance scenarios:** see ### US-87.12 under Acceptance Criteria

### US-87.13: Adverse cases are verified independently before activation
**As a** release steward  
**I want to** concurrent identity, qualification, seat, invigilator and result changes, accommodation disclosure attempts and custody interruptions to have exact expected refusals and recoveries  
**So that** an exam card, admission number or rendered transcript is never acceptance proof

**Priority:** P1  
**Independent test:** Run the named adverse suite; each case has an authoritative result, safe signal, containment and accessible recovery  
**Acceptance scenarios:** see ### US-87.13 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (`BP-BLUEPRINT-0558-001`; atomic requirement; full-scope proposal, outside the pilot subset): Written, practical, oral, competency and external examination modes MUST be activated independently; enabling written examination MUST NOT enable another mode; an alternative mode binds its own authority, integrity, accommodation, custody and recovery requirements before it can run.
- **FR-002** (`BP-BLUEPRINT-0559-001`; control prerequisite; full-scope proposal, outside the pilot subset): Scoped, versioned examination aggregates MUST be reconciled with school and tertiary assessment, registration, academic-period, identity and result aggregates through an accepted migration decision before database changes; every relationship and unique constraint MUST retain tenant plus leaf-school scope and version provenance; tenant-only foreign keys or `created_at` used as a registration deadline MUST be rejected by schema and contract review.
- **FR-003** (`BP-BLUEPRINT-0560-001`; atomic requirement; full-scope proposal, outside the pilot subset): Exam periods MUST be created as non-active drafts and change availability only through approved versioned publication, cancellation, supersession and correction transitions; registration window boundaries MUST be explicit, with the inclusive or exclusive treatment of each boundary named by the approved policy rather than implied, evaluated in the school timezone and stored as half-open instant intervals (INV-TIME-006), preserving prior published windows; a wrong academic-period or exam-type policy denies.
- **FR-004** (`BP-BLUEPRINT-0561-001`; control prerequisite; full-scope proposal, outside the pilot subset): Exam registration decisions MUST be separate from finance, accommodations and sitting outcomes: a payment flag MUST NOT create settlement, a clinical diagnosis MUST NOT be attachable to a registration, and registration alone creates no attendance, absence, deferral, script custody or published result. Transitions approved, denied, cancelled, expired and corrected start from a non-approved initial state under current decision policy.
- **FR-005** (`BP-BLUEPRINT-0561-001`; control prerequisite; full-scope proposal, outside the pilot subset): Substituting course, programme or period versions, or the request or receipt clock source, while retaining learner identity MUST reject the inconsistent tenant and leaf-school aggregate and retain authoritative instant, local time, timezone, calendar and source provenance.
- **FR-006** (`BP-BLUEPRINT-0562-001`; atomic requirement; full-scope proposal, outside the pilot subset): Exam-attempt identities MUST be unique within tenant, school and exam-attempt scope with idempotency; the same request deduplicates only the original identity while policy-authorised supplementary, retake, deferred and corrected attempts preserve history.
- **FR-007** (`BP-BLUEPRINT-0563-001`; control prerequisite; full-scope proposal, outside the pilot subset): An exam MUST be scheduled against its exact offering assessment with an authoritative school-local interval, timezone and calendar version and canonical instants; mismatched offering scope or duration and interval inconsistencies MUST be rejected before publication; changing timezone, calendar, venue or invigilator reference after drafting MUST revalidate at publication, and stale references return conflict; display codes and free-text instructions grant no authority.
- **FR-008** (`BP-BLUEPRINT-0564-001`; atomic requirement; full-scope proposal, outside the pilot subset): Assessment components MUST have stable identity and versioning under the approved assessment plan; two legitimate components for one course and period MUST both publish; accidental duplicates MUST be rejected without assuming one examination per course and period.
- **FR-009** (`BP-BLUEPRINT-0565-001`; control prerequisite; full-scope proposal, outside the pilot subset): A venue MUST be schedulable only with current capacity, accessibility and safety evidence; a positive capacity alone is insufficient; withdrawn or expired inspection, power or equipment evidence after drafting MUST refuse publication for the affected venue and session and retain the prior state; nominal capacity cannot override safety.
- **FR-010** (`BP-BLUEPRINT-0566-001`; atomic requirement; full-scope proposal, outside the pilot subset): Seats MUST be reserved as versioned per-candidate records or a content-addressed seating artifact; an aggregate `students_allocated` count is a projection, not capacity truth; racing allocations with matching counts but overlapping learner seats MUST be prevented by exact reservations from producing duplicate or over-capacity seating.
- **FR-011** (`BP-BLUEPRINT-0567-001`; control prerequisite; full-scope proposal, outside the pilot subset): Invigilator assignment MUST use effective staff capability and versioned offered, assigned, confirmed, declined, replaced, cancelled and corrected transitions retaining actor, reason, operation and base identity and authoritative local and canonical time; a role label or stale assignment cannot create a transition and replay cannot duplicate it; replacement with expired authority or without the acknowledgment policy MUST be refused while preserving history.
- **FR-012** (`BP-BLUEPRINT-0568-001`; atomic requirement; full-scope proposal, outside the pilot subset): Examination schedules MUST be conflict-free and published atomically as an immutable version before any per-recipient notification record exists; a rollback before commit leaves no audience-visible publication and no dispatchable record; after commit, provider outage or response loss leaves publication authoritative and delivery pending or indeterminate, and retry MUST NOT republish or duplicate an effect; a notification is not proof of publication or receipt.
- **FR-013** (`BP-BLUEPRINT-0569-001`; atomic requirement; full-scope proposal, outside the pilot subset): Exam registration and admission slips MUST derive from current approved decisions and lawful clearance and never prove payment by rendering. The learner confirms exact published exams and requests special arrangements (a request does not approve an accommodation); a lawfully approved waiver or no-fee path registers without fictitious settlement while any required exact-money obligation stays separate; a slip is issued and retrieved only for the current authorised registration and recipient.
- **FR-014** (`BP-BLUEPRINT-0570-001`; control prerequisite; full-scope proposal, outside the pilot subset): Exam eligibility, financial restrictions and accommodations MUST be explicit, noticed and appealable. The versioned programme and exam policy MAY reference approved attendance, prerequisite, attempt, accommodation and administrative decisions; no 75 percent threshold, debt bar or vague "good standing" rule is universal; a separately approved service restriction applies only its least-impact lawful scope with notice and appeal and cannot rewrite academic eligibility or infer a debt or attendance threshold.
- **FR-015** (`BP-BLUEPRINT-0571-001`; control prerequisite; full-scope proposal, outside the pilot subset): A deterministic planner MAY propose seating and invigilator allocations against versioned capacity, accessibility, safety, separation and conflict inputs, but authorised staff MUST review and publish; the proposal confers no invigilator authority and makes no accommodation decision; atomic publication prevents over-allocation and preserves prior versions; concurrent conflicting publication yields one accepted plan or a typed conflict; invigilators see only the minimum operational accommodation.
- **FR-016** (`BP-BLUEPRINT-0572-001`; control prerequisite; full-scope proposal, outside the pilot subset): Practical, oral, digital, competency and take-home assessments MUST each specify their own custody, identity, accessible participation, timing, authorised submission and receipt, and interruption recovery; a paper script-custody test MUST NOT prove digital or take-home assessment; missing mode-specific authority refuses that mode without borrowing paper or digital evidence or discarding retained learner work.
- **FR-017** (`BP-BLUEPRINT-0573-001`; atomic requirement; full-scope proposal, outside the pilot subset): Results MUST be published as immutable moderated versions: authorised graders enter versioned marks against pseudonymous scripts where required, binding grader, rubric and exact examined version; conflicted reviewers or missing board or separation approval cannot publish; an unmoderated mark MUST NOT publish and a retake MUST NOT be scheduled automatically; a correction links the exact transcript and GPA source; supplementary, retake and deferred decisions each retain their own reason, notice and appeal.
- **FR-018** (`BP-BLUEPRINT-0574-001`; atomic requirement; full-scope proposal, outside the pilot subset): Exam identity and integrity controls MUST be proportionate and accessible with false-positive and appeal handling; a suspicion MUST NOT be reported as a proven finding or exposed in ordinary results; minimum-necessary incident evidence is partitioned with its own custody; interrupted paper or digital handover MUST preserve an attributable custody gap; seat, learner or exam-version substitution is denied.
- **FR-019** (`BP-BLUEPRINT-0575-001`; control prerequisite; full-scope proposal, outside the pilot subset): Only operational accommodations (extra time, accessible room, scribe) MAY be projected to schedulers and invigilators from a separately authorised accommodation decision; an ordinary exam-office role or a missing or stale accommodation decision MUST NOT read the sensitive basis or apply an adjustment; other staff keep no implicit clinical access.
- **FR-020** (`BP-BLUEPRINT-0576-001`; control prerequisite; full-scope proposal, outside the pilot subset): Registration, venue-utilisation and sitting-attendance reports MUST carry exact scope, source version, denominator and completeness; grade distributions MUST bind the exact grading version and minimum-cohort suppression applied consistently across report and export; concurrent source correction or wrong-school requests MUST NOT yield an omitted-row or falsely current complete report or export.
- **FR-021** (`BP-BLUEPRINT-0577-001`; control prerequisite; full-scope proposal, outside the pilot subset): Each approved profile MUST name which exam views MAY be cached and the maximum stale and exposure window, enforcing version, expiry and principal and school custody; registration decisions, publication, authoritative custody and settlement remain connected ceremonies unless a typed offline operation is specified and proved; logout, switch, revocation, device loss, outage and duplicate or indeterminate replies MUST yield explicit lock, purge, repair or reconciliation without false submission or recovered-byte claims; an uncached first load offline shows an explicit connected path.
- **FR-022** (`BP-BLUEPRINT-0578-001`; control prerequisite; full-scope proposal, outside the pilot subset): Before activation, independent evidence MUST cover duplicate or swapped applicant identity, stale qualification or equivalency evidence, reviewer conflict, expired or corrected offers, enrolment idempotency and cross-school replay, deferral and withdrawal races, award-rule and source-result correction, exam-window boundaries, venue and seat races, invigilator replacement, accommodation disclosure, script custody and result supersession; each case has the exact expected refusal or recovery, and admission numbers, cards and rendered transcripts establish none of these outcomes.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0558-001`, `BP-BLUEPRINT-0560-001`, `BP-BLUEPRINT-0562-001`, `BP-BLUEPRINT-0564-001`, `BP-BLUEPRINT-0566-001`, `BP-BLUEPRINT-0568-001`, `BP-BLUEPRINT-0569-001`, `BP-BLUEPRINT-0573-001`, `BP-BLUEPRINT-0574-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-BLUEPRINT-0559-001`, `BP-BLUEPRINT-0561-001`, `BP-BLUEPRINT-0563-001`, `BP-BLUEPRINT-0565-001`, `BP-BLUEPRINT-0567-001`, `BP-BLUEPRINT-0570-001`, `BP-BLUEPRINT-0571-001`, `BP-BLUEPRINT-0572-001`, `BP-BLUEPRINT-0575-001`, `BP-BLUEPRINT-0576-001`, `BP-BLUEPRINT-0577-001`, `BP-BLUEPRINT-0578-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- Tertiary examinations are outside FIRST_SCHOOL_PORTAL_V1 (LB-04 Option A). All 21 requirements are `FULL_SCOPE_PROPOSAL_UNAPPROVED`; no availability claim is made. The profile has no exam rows at all; `exam officer` is an actor only if the school policy names one, for grade moderation (list B candidates).
- The existing `university/exams/*` routes and `university_exam_*` tables are tenant-only and use date-only and time-only columns; the school `exams` module has timetable slots, a deterministic seating-plan generator and reports. Neither carries leaf-school keys, versions, seat reservations, safety evidence or invigilator lifecycle; the spec records these as gaps, not as conformance.
- Exam results feed the transcript and GPA projection in separate lanes; this feature publishes immutable result versions and never computes a GPA.
- Financial obligations are separate exact-money records owned by the finance lane; this feature only reads clearance decisions.
- No exam-period length, window rule, pass mark, retake rule or grading scale is supplied here; all come from approved versioned policy.
- Offline use is limited to explicitly approved cached read views; authoritative actions are connected ceremonies.

## Edge Cases

- Registration at the exact window start/end instant across a daylight or timezone change: the published half-open interval decides.
- Exam period saved as draft then registration attempted: refused (non-active).
- Payment flag set directly on a registration row: refused; settlement lives in finance.
- Learner repeats the same attempt request after a lost response: one attempt; a policy-authorised retake creates a new attempt identity.
- Course has two papers in one period: both publish with distinct component identities.
- Venue inspection expires after drafting: publication refuses that venue; others unaffected.
- Last seat contested by two registrations: exactly one reservation; the other gets a typed conflict.
- Invigilator staff authority expires before confirmation: replacement refused; prior assignment history intact.
- Publication transaction aborts: no visible schedule, no dispatchable notifications.
- Provider outage after publication commit: delivery pending; publication stands.
- Admission slip requested while registration is under review: refused.
- Accommodation request by learner: recorded as a request; not an approval.
- Paper handover interrupted: custody gap recorded with actor and time; reconciliation by an authorised person.
- Result correction after publication: linked superseding version; transcript source updated by its own lane.
- Cohort below the policy's minimum cohort size in a distribution (for example four learners under a minimum of five): suppressed in report and export identically. The minimum is a versioned policy input, never a code constant (OPEN below).
- Device lost with a cached timetable: view expires and is purged at next contact; no submission is queued.

## Success Criteria

- **SC-001**: Every one of the 22 ac_map entries has a D1 requirement-trace case and a distinct case in each of D2, D3, D4 and D5 named in the Test Coverage Map.
- **SC-002**: No relation created by the migrations lacks `tenant_id` and the ADR-006 leaf `organization_id` with composite same-leaf keys (schema review gate, 100 percent of new tables).
- **SC-003**: Registration at, one second before and one second after every window boundary follows the published policy in all seeded timezone cases.
- **SC-004**: Under 200 concurrent seat reservations for a 100-seat room exactly 100 reservations exist and none overlap.
- **SC-005**: A forced rollback before commit leaves zero visible publications and zero dispatchable notifications.
- **SC-006**: No learner-facing, scheduler-facing or invigilator-facing response contains a diagnosis or accommodation basis field (field-allowlist test).
- **SC-007**: No published result exists without a moderation receipt; no retake is scheduled without a decision record.
- **SC-008**: Grade distributions below the minimum cohort are suppressed identically in report and export in 100 percent of seeded cases.

---

## Data Ownership & Isolation

| Rule | Requirement |
|------|-------------|
| **Authorization leaf** | A tertiary institution is one ADR-006 school leaf: `organizations.type` stays `school` with exactly one same-tenant `schools` profile; faculty, department, programme, course, section and cohort are data inside that leaf, never new authorization leaf types. |
| **Predicates** | Every backend query and mutation carries explicit `tenant_id` AND the ADR-006 leaf `organization_id` (the school's leaf organization, never the `schools` profile id and never null as a wildcard) AND the resource id (INV-TENANCY-001, INV-TENANCY-002, INV-TENANCY-004). Prisma uses `service_role` and bypasses RLS, so RLS can never repair an unscoped query. |
| **Current table gap** | The existing `university_*` exam tables, `course_offerings`, `course_enrollments` and `student_course_enrollments` carry `tenant_id` only. The existing `POST /university/course-offerings` states that offerings have no school key and require tenant-wide authority. This feature adds the school key and composite same-leaf foreign keys through migration; until then those operations stay disabled. |
| **Who may act** | Capability and relationship, not title: a department title, role rank (INV-AUTHZ-001) or a rendered screen never authorises a transition. Each operation names its capability owner (INV-AUTHZ-011) and is absent from the release manifest until admitted (INV-AUTHZ-028). |
| **Conflict of interest** | Reviewers, graders, invigilators and approvers are conflict-checked against the exact learner or subject at decision time; a conflicted actor is refused and the refusal is audited. |
| **Delegation ceilings** | A delegate holds at most the delegator's bounded scope, learner, exam and policy version; an expired or out-of-scope delegation denies. Separation of duties is enforced where the operation names it (INV-AUTHZ-023). |
| **Learner and guardian visibility** | A tertiary enrolment never implies guardian entitlement; a learner sees only own records through a current principal relationship; guardian disclosure is a separate authorised relationship (INV-AUTHZ-021). |
| **Cross-school** | A request naming another leaf of the same tenant is refused with resource opacity; no cross-school aggregate is built from tenant-only queries. |
| **Time** | Authority and deadlines use the school timezone and half-open intervals (INV-TIME-001, INV-TIME-006); stored instants are `timestamptz`; a date-only column never carries an instant. |
| Exam officers | Capability per operation (period, publication, seating, invigilator, card, result), not the umbrella role; conflict and separation-of-duties checks apply to moderation and board approval. |
| Accommodation | Schedulers and invigilators receive operational adjustments only; the sensitive basis lives behind a separate decision capability. |
| Learner view | A learner sees only own registration, card, seat and published results; draft seating or timetable is not visible to learner-only roles (existing school behaviour retained). |
| Pseudonymous marking | Graders see pseudonymous script ids where the profile requires; the key to identities is held by a separate capability. |

---

## Key Entities

- **ExamModeActivation**: mode (`WRITTEN`, `PRACTICAL`, `ORAL`, `DIGITAL`, `COMPETENCY`, `EXTERNAL`), manifest row, approvals, custody/identity/recovery policy references.
- **ExamPeriodVersion**: academic period ref, exam type, school-local interval, registration window (boundary flags), timezone and calendar version, lifecycle (`DRAFT`, `PUBLISHED`, `CANCELLED`, `SUPERSEDED`, `CORRECTED`), supersedes.
- **ExamAssessmentComponent**: stable component identity, offering assessment ref, version.
- **ExamRegistration**: learner, programme enrolment aggregate, course registration, period version, attempt identity, state (`REQUESTED`, `APPROVED`, `DENIED`, `CANCELLED`, `EXPIRED`, `CORRECTED`), request and receipt clock provenance.
- **ExamAttempt**: attempt number/kind (`ORIGINAL`, `SUPPLEMENTARY`, `RETAKE`, `DEFERRED`, `CORRECTED`), policy reference.
- **ExamTimetableEntryVersion**: component, interval, venue ref, invigilation plan ref, publication version.
- **ExamVenue**: label, capacity, facility evidence references (safety, accessibility, power, equipment) with validity windows.
- **ExamSeatReservation**: candidate, venue, timetable entry, seat id, version; **SeatingPlanArtifact** (content hash).
- **InvigilatorAssignment**: staff, venue, timetable entry, state, effective instant, actor, reason, base version.
- **ExamPublication**: immutable version, per-recipient **ExamDelivery** states.
- **ExamAdmissionSlip**: registration, recipient, issue instant; no payment meaning.
- **ExamAccommodationProjection**: operational adjustments only.
- **ScriptCustodyEvent**: script/mode, custodian, handover, gap flag; **IntegrityIncident** (restricted).
- **ExamResultVersion**: pseudonymous marks, grader, rubric, moderation receipt, publication instant, supersedes; **RetakeDecision**, **SupplementaryDecision**, **DeferralDecision**.
- **ExamReport**: scope, source version, denominator, completeness, suppression rule.
- **CachedExamView**: version, expiry, principal and school custody.

---

## API Requirements

Proposed operations; none is in the FIRST_SCHOOL_PORTAL_V1 manifest. They supersede the tenant-only `university/exams/*` routes, which stay disabled.

| Operation | Method and path | Authorization predicate |
|-----------|-----------------|-------------------------|
| Activate/read exam mode | release manifest, `GET /tertiary/exams/modes` | Platform/release authority; read for staff |
| Create / publish / cancel / supersede exam period | `POST /tertiary/exam-periods`, `/:id/publish`, `/:id/cancel`, `/:id/supersede` | Exam-period capability; draft first; explicit window flags; `baseVersion` |
| Register / cancel / correct registration | `POST /tertiary/exam-registrations`, `/:id/transitions` | Learner (self) or delegated actor; decision capability for approve/deny; idempotency key; window evaluated server-side |
| Attempt request | `POST /tertiary/exam-registrations/:id/attempts` | Policy-authorised attempt kinds only |
| Schedule / publish timetable | `POST /tertiary/exam-timetable`, `/publications` | Timetable capability; atomic publication; conflict checks; `409` stale references |
| Components | `POST /tertiary/exam-components` | Assessment plan authority |
| Venues and evidence | `POST /tertiary/exam-venues`, `/:id/evidence` | Facility authority; evidence validity windows |
| Seat reservation / seating plan | `POST /tertiary/exam-seats/reservations`, `/seating-plans` | Reservation capability; exact per-candidate; proposals via `/seating-plans/proposals` need human `/publish` |
| Invigilators | `POST /tertiary/exam-invigilators/assignments`, `/:id/transitions` | Staff capability; acknowledgment policy; replay-safe |
| Cards and slips | `GET /tertiary/exam-registrations/:id/slip` | Current registration and recipient only |
| Accommodation projection | `GET /tertiary/exam-sessions/:id/accommodations` | Scheduler/invigilator capability; operational fields only |
| Results | `POST /tertiary/exam-results`, `/moderation`, `/publish`, `/corrections` | Grader, moderator, board capabilities; conflict and separation checks |
| Retake/supplementary/deferral decisions | `POST /tertiary/exam-decisions` | Decision capability; reason, notice, appeal |
| Custody and integrity | `POST /tertiary/exam-custody/events`, `/integrity/incidents` | Custodian/invigilator; incident restricted |
| Reports | `GET /tertiary/exam-reports/{registration|venue-utilisation|attendance|grade-distribution}` | Report capability; scope, source version, denominator, completeness; paginated (`limit <= 100`); suppression applied |
| Cached view manifest | `GET /tertiary/exam-views/manifest` | Principal and school bound; version and expiry |

Errors: `WINDOW_CLOSED`, `STATE_CONFLICT`, `VERSION_CONFLICT`, `STALE_REFERENCE`, `SEAT_TAKEN`, `VENUE_NOT_ADMITTED`, `NOT_MODERATED`, `POLICY_MISSING`, `IDEMPOTENCY_CONFLICT`, `RELEASE.OPERATION.DISABLED`, `NOT_AUTHORISED` (404/403 opacity). All mutations idempotent; lists paginated with cursors; DTOs validated; publication endpoints rate limited per actor.

**Policy functions (D2 helper, pure):** `examModeEnabled(mode, approvals)`, `examSchemaScopeSafe(relations)`, `registrationWindowState(window, instant, tz)`, `registrationTransitionAllowed(from, to, policy)`, `attemptIdentity(request, existing)`, `timetableConsistent(entry, offering)`, `componentIdentity(component, existing)`, `venueSchedulable(venue, now)`, `seatReservationAllowed(seat, existing)`, `invigilatorTransitionAllowed(from, to, authority)`, `publicationOutcome(commit, provider)`, `slipIssuable(registration, recipient)`, `restrictionAllowed(policy)`, `planPublishable(proposal, reviewer)`, `modeCustodyComplete(mode, evidence)`, `resultPublishable(result)`, `integrityVisibility(viewer)`, `accommodationProjection(decision, viewer)`, `distributionSuppressed(cohort, rule)`, `cachedViewAllowed(view, session)`, `adverseCasesComplete(suite)`.

### Legacy exam-preparation catalogue is not available (J089, existing `exams` module)

The routes `GET /exams/practice-tests` and `POST /exams/practice-tests/results` belong to the existing `exams` module and are not part of the tertiary examination journeys above. The jurisdiction and curriculum scope, the content supplier and the content rights of the `kcpe_prep_modules` catalogue are owner decisions that are not taken. Until they are:

- **PEC-1 No content.** Listing practice tests MUST refuse with `503 EXAMS.PRACTICE_CATALOGUE.NOT_AVAILABLE` and a displayable message, in every runtime, without reading the catalogue. An empty or populated success list is never returned.
- **PEC-2 No result.** Submitting a result MUST refuse with the same code and write nothing.
- **PEC-3 Caller and learner first.** A caller with no resolved tenant is refused before PEC-1 or PEC-2 applies. A submission for a learner outside the caller's tenant or school scope still answers as an unknown id (INV-TENANCY-034).

This clause covers the two `exams` routes only.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI v7) staff screens under `/portal/tertiary/exams`; a learner portal or native view (Material 3) in a later profile. Release 1 enables none.

| View | States and requirements |
|------|--------------------------|
| Exam periods | Draft/Published badges (text + icon), window boundaries shown in school local time with inclusive/exclusive wording, supersession history. |
| Registrations | Queue with state chips, decision panel (reason, notice), separate finance and accommodation indicators ("Finance: handled separately"). |
| Timetable builder | Component-aware grid, conflict list with explicit causes, venue evidence status, atomic publish preview ("Nothing is visible until publish succeeds"). |
| Venues | Capacity and evidence validity with expiry warnings; unschedulable venues disabled with reason. |
| Seating | Proposed vs published plans, human publish step, diff against prior version; reservation conflicts explained. |
| Invigilators | Assignment lifecycle with acknowledgment state; operational accommodation chips only. |
| Slip / card | Printable accessible document with recipient and current-registration stamp; no payment wording. |
| Results | Pseudonymous marking list, moderation status, board approval; publish disabled until moderated; correction flow with link to the transcript source. |
| Custody | Handover log with gap flags; integrity incidents in a restricted tab. |
| Reports | Scope, source version, denominator, completeness banner; suppressed cells show "Suppressed (small group)". |
| Loading / empty / error / denied / offline | Skeleton; "No exams in this period"; typed error with correlation id; non-disclosing denied page; online-only except approved cached views with a visible "Last updated" and expiry. |
| Accessibility | WCAG 2.2 AA; keyboard timetable navigation; screen-reader grid; slips as accessible documents; no colour-only status. |
| Low data | Paginated lists; no inline images; documents via capability links. |

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Release 1 adds no table. Enabling the lane requires a reconciliation decision (`BP-BLUEPRINT-0559-001`) then migrations in `supabase/migrations/` (reversible, RLS enabled, `tenant_id` AND leaf `organization_id`, composite same-leaf keys, version provenance). The legacy `university_exam_periods`, `_registrations`, `_timetable`, `_venues`, `_invigilators` have only `tenant_id`, date-only and time-only columns, a nullable venue capacity and a registration `status` defaulting to `registered`; they are superseded, not extended.

| Table | Key rules |
|-------|-----------|
| `exam_period_versions` | `starts_at`, `ends_at`, `registration_opens_at`, `registration_closes_at` `timestamptz`; boundary flags; `timezone`, `calendar_version`; lifecycle; `supersedes_id`; check closes > opens |
| `exam_registrations` | unique `(tenant_id, organization_id, learner_id, component_id, attempt_no)`; state default `REQUESTED`; `requested_at`, `received_at`; clock source column; no payment or diagnosis columns |
| `exam_attempts` | kind enum; policy ref |
| `exam_components` | stable id; unique `(offering_assessment_id, component_key)` |
| `exam_timetable_entries` | interval `timestamptz`; derived duration; venue FK composite; publication version |
| `exam_venues`, `exam_venue_evidence` | evidence validity ranges; schedulable view requires current evidence |
| `exam_seat_reservations` | unique `(timetable_entry_id, seat_id)` and unique `(timetable_entry_id, learner_id)`; versions; `students_allocated` only as a derived view |
| `exam_invigilator_assignments` | state, base version, unique `(entry_id, staff_id, role)` partial on active states |
| `exam_publications`, `exam_deliveries` | immutable publication row written in the same transaction as the timetable freeze; deliveries created afterwards |
| `exam_result_versions`, `exam_moderation_receipts` | immutable; `supersedes_id`; pseudonymous script id mapping in a restricted table |
| `exam_custody_events`, `exam_integrity_incidents` | restricted; append-only |
| `exam_accommodation_projections` | operational fields only; source decision ref |

Constraints: no `created_at` is used as a deadline; `@db.Date`/`@db.Time` columns are not used for instants (INV-TIME-002); no cascade delete from learner to results; `Decimal` marks serialise as strings.

---

## Security, Privacy & Offline

**Threats:** impersonation at sittings; script loss or tampering; unauthorised result changes; collusion between grader and learner; queue-jumping for seats; leaking accommodation diagnoses; publication of unsafe venues; replay of registration after revocation; cached timetable abuse; mass disclosure through reports; denial of service on registration opening.

**PII classes:** learner identity, registration and result data, accommodation decisions (health, special category), integrity incident evidence, staff assignments.

**Audit events:** period publish/supersede, registration transitions, slip issue, timetable publication and delivery, venue evidence changes, seat reservations, invigilator transitions, accommodation projection reads, custody events, moderation and result publication, corrections, report exports. Audit writes atomic.

**Offline:** Online-only unless a section says otherwise. Authoritative decisions, publications, custody events, settlement and capacity commits are connected ceremonies; a queued replay could apply stale authority (INV-AUTHZ-004). Read-only cached views, where a section permits them, are version-stamped, expire, are bound to the principal and school, and are purged or locked on logout, principal switch, revocation or device loss. Approved cached read views: learner own timetable, seat and slip (stamped with publication version, short expiry, purged on logout or revocation) and invigilator own assignment list; no authoritative action, publication, custody event or result entry is offline; an uncached first load offline shows the connected path; a replay after revocation is refused.

**Retention:** results and award-bearing records are institutional records; custody and integrity records per policy; accommodation projections shortest necessary; legal matrix governs (LB-08).

---

## Non-Functional Requirements

| Area | Requirement |
|------|-------------|
| Latency | Planning values, not approved thresholds (UX_SPEC section 9; OWNER-UX-001 Q1: frozen from measurement and recorded as versioned profile evidence for a tertiary profile): registration submit p95 <= 700 ms outside the opening spike; registration opening spike of 5,000 learners handled with queueing and typed `WINDOW_NOT_OPEN` or retry-after; publication p95 <= 3 s for 2,000 entries; slip retrieval p95 <= 400 ms. |
| Data budget | Learner timetable view <= 30 KB; slips as small PDFs via capability links; no auto-refresh faster than 60 s. |
| Device and network | Meets the profile budget on a 2-3 GB RAM Android phone over 3G for learner timetable and slip. |
| Scale | Planning values for a tertiary profile (none applies to FIRST_SCHOOL_PORTAL_V1): per institution: 20,000 registrations per period, 400 venues-sessions per day, 5,000 invigilator assignments per period. |
| Availability, RPO, RTO | Exam day is a critical window: planning RPO per OWNER-OPS-001; publication authoritative; reports degrade to "stale" labels. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent. |
| Localisation | Multi-script names, long names, RTL, school-local time/calendar; no locale supplies window or grading rules. |
| Accessibility | WCAG 2.2 AA; accessible slips; accommodation rooms and times visible to the learner in plain language. |
| Retention | Per legal matrix. |

---

## Observability & Operations

- **Plan-declared production signals (SOURCE-BP-CAND-0558 to -0578):** `exam_registration_conflict`, `seat_capacity_failure`, `script_custody_gap`, `accommodation_disclosure_denied`.
- **Logs:** request id, route template, status, duration, release SHA, opaque ids; never marks, diagnoses or script content.
- **Metrics (bounded labels):** `exam_registrations_total{state}`, `exam_window_rejections_total{reason}`, `exam_publication_total{result}`, `exam_publication_rollbacks_total`, `exam_delivery_pending`, `seat_conflicts_total`, `venue_evidence_expiring`, `invigilator_transitions_total{state}`, `results_published_total`, `moderation_pending_age_seconds`, `report_suppressions_total`.
- **Alerts:** page on any (count > 0) publication rollback after commit attempt, custody gap or accommodation-basis field in a non-decision response; warn on delivery backlog, `seat_conflicts_total`, `accommodation_disclosure_denied` and evidence expiring within the profile horizon above thresholds set under OPS-ALERTING-001 (OPEN: owner values for the tertiary profile; recommended defaults: delivery backlog older than 30 minutes, seat conflicts above 5 percent of reservations in 10 minutes, any disclosure denial burst above 10 per actor in 10 minutes, evidence expiring within 14 days). No threshold is a code constant.
- **Runbooks:** reopen/supersede a period, republish after rollback, replace an invigilator, handle a custody gap, supersede a result.
- **Support tooling:** read-only timelines for authorised staff.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Recovery |
|---------|-----------|------------------------|----------|
| Network loss on registration | No acknowledgement | "Not confirmed" | Replay by idempotency key |
| Provider outage on notices | Delivery `PENDING` | Publication visible; notice pending | Retry deliveries |
| Partial write | Transaction | Whole or nothing | Retry |
| Duplicate request | Idempotency key | Same result | None |
| Concurrent edit | `baseVersion` | Conflict banner | Reload |
| Seat race | Unique constraint | `SEAT_TAKEN` | Choose another seat/room |
| Lost response on publication | Idempotent replay | Same publication | None |
| Revoked access mid-flow | Per-request check | Denied | Reassign |
| Venue evidence expires | Validity check | Venue unschedulable | Renew evidence, republish |
| Script handover interrupted | Custody gap flag | Gap recorded | Authorised reconciliation |
| Result source corrected | Version link | Linked correction | Supersede |
| Device lost with cached view | Expiry/revocation | View lock/purge | Re-login |

---

## Rollout, Migration & Feature Flags

- **Release-profile gating:** disabled in FIRST_SCHOOL_PORTAL_V1; each mode and operation has its own manifest row; the legacy `university/exams/*` routes stay disabled.
- **Migration order:** (1) record the aggregate reconciliation decision; (2) expand new versioned tables with school keys and RLS; (3) backfill school keys from the tenant's single leaf for retained legacy rows; (4) dual-run behind the manifest row; (5) contract legacy tables only by a later reviewed migration. Idempotent; reversible by row disable.
- **Import from existing systems:** legacy exam periods, timetables and registrations import as historical read-only rows with a `legacy` provenance flag, never as approved decisions.
- **Flag and kill switch:** per-mode and per-operation rows; emergency-disable key; publication kill switch freezes new publications without deleting existing ones.
- **Rollback plan:** Vercel rollback; expand steps stay; results and publications are immutable.

---

## Dependencies, Risks & Open Questions

| Kind | Item | Mitigation or owner |
|------|------|---------------------|
| Upstream | Feature 88 offerings and periods; feature 86 eligibility; finance clearance | Exact version references only. |
| Downstream | Transcript/GPA and award lanes consume results | Immutable versions with links. |
| Risk | Tenant-only legacy tables used as if scoped | Disabled routes; migration adds school keys. |
| Risk | Exam-day load spike | Queueing, typed retry, capacity tests. |
| Risk | Accommodation leakage via JSON blobs | Field allowlist; separate decision tables. |
| Risk | Algorithmic seating treated as authority | Human publish step; policy function test. |
| Open question | Which exam modes does a tertiary profile need first? | Owner/institution, post-launch; due before any tertiary profile draft. Recommended default: `WRITTEN` only, every other mode disabled. |
| Open question | Grading, moderation and board rules | Institution policy; blocks results enablement. |
| Open question | Minimum cohort size for grade-distribution suppression (FR-020, SC-008) | Institution policy with counsel (LB-08); due before the report capability is enabled. Recommended default: suppress any cell with fewer than 5 learners, applied identically in report and export. |
| Open question | Write-path reconciliation: the declared D3-D5 write paths do not include `supabase/migrations`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/*`, yet enabling the lane adds thirteen versioned tables, new `/tertiary/*` routes and regenerated clients | Engineering lead, before D3 starts. Recommended default: add them through the task catalogue (same mechanism as [Feature 15](feature-15-durable-process.md) C1); until then anchors are placement, not evidence, and no D3 state is reported VERIFIED. |

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-08-SUPPRESSION** (DECIDED-PENDING-EVIDENCE). Minimum cohort / suppression thresholds (31 Q4, 45 a, 49 Q1, 63 Q2, 87). **Decided value:** One platform rule, applied identically to rows, counts, totals, exports and error messages, with complementary suppression across filters: any aggregate that leaves the school's own authorised staff (alumni directory, outcomes, public, regulator or cross-school views) is suppressed below 10 people (deny mode: no rows and no count); staff-internal learner aggregates (class and cohort reports, grade distributions, participation indicators) are suppressed below 5 learners. Counsel or school policy may raise either floor, never lower it. Feature 45's differencing budget (at most 50 distinct filter combinations per principal per day) and 60-second withdrawal propagation apply to the alumni directory. Evidence that changes it: counsel's matrix or the school's signed policy setting a higher floor.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **TERTIARY-PROFILE** (DECIDED). Is any tertiary profile planned (84, 85, 86, 87, 88, 89 Q2) and what defaults bind tertiary lanes? **Decided value:** No tertiary profile and no timetable in release 1 (LB-04, LB-05); every tertiary operation is absent. Defaults for the later profile: exam modes WRITTEN only (87); attendance eligibility with no rule answers PENDING/POLICY_MISSING, never INELIGIBLE, no grace or late conversion (86); attendance appeals accepted with no expiry until a window is set, reviewer differs from decider (86); course attendance is a separate aggregate (O-85-1); period model, grading, moderation, board and qualification rules are institution facts.
- **TERTIARY-INSTITUTION-FACTS** (OWNER-ONLY). Institution-supplied values for tertiary/TVET (77 programme rules and ethics, 84 authorities, 87 grading/board, 88 period model, 89 Q1 timetable values, 90 Q2 grading/GPA, 91 Q1 accreditor, 92 Q1 evidence classes). **Decided value:** Not decidable here: supplied by the institution and accreditor when a tertiary or TVET profile is proposed (queued as OWNER-TVET-001 and OWNER-TRANSCRIPT-001). Until then calculations refuse rather than guess. Stays open, owner-only.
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
- Schema review gate: seeded relations with tenant-only keys and `created_at` deadlines are rejected; every new table has tenant, school and composite keys.
- Window matrix: instants at, before and after each boundary, inclusive/exclusive flags, timezone and daylight changes, school-local calendar edges.
- State machine: registration transitions from a non-approved initial state; payment/diagnosis attach attempts refused; attempt identity and policy-authorised retakes.
- Scheduling: mismatched scope/interval, component duplicates, venue evidence expiry after drafting, stale references after timezone change.
- Concurrency on real PostgreSQL: 200-way seat reservation, invigilator replacement races, conflicting publication, window-opening spike.
- Atomic publication: failure injection before commit and provider outage after commit.
- Field-allowlist tests: no diagnosis or accommodation basis in scheduler, invigilator, learner or report responses.
- Results: unmoderated publish refused, retake not auto-scheduled, correction link to transcript source.
- Reports: small-cohort suppression identical across report and export; mid-report source correction flagged.
- Existing suites to keep green: `university-exams*`, `university-exam-venues*`, `exams/*` (seating plan, timetable slots, reports, learner visibility).

---

## DevSecOps & Supply Chain

**STRIDE per operation**

| Operation or flow | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
|-------------------|----------|-----------|-------------|------------------------|-------------------|------------------------|
| Registration | Learner principal | Idempotency and clock provenance | Transitions audited | No payment/diagnosis fields | Opening-spike throttle and queue | Decision capability separate from learner |
| Publication | Publisher identity | Immutable version, atomic commit | Publish and delivery audited | Only published version visible | Rate limit; atomic bounded batch | Publisher cannot edit results |
| Seat and invigilator assignment | Staff identity | Unique constraints, versions | Assignments audited | Operational accommodations only | Reservation throttles | Capability not role label |
| Results | Grader identity, pseudonymous scripts | Immutable result versions, moderation receipts | Entry, moderation and publication audited | Pseudonymisation; restricted key table | Bounded batch entry | Separation of duties and conflict checks |
| Custody and integrity | Custodian identity | Append-only custody log | Handovers audited | Incident evidence partitioned | n/a | Incident visibility restricted |
| Reports | Report capability | Source version stamps | Exports audited | Suppression and denominators | Export size/time bounds | Scope predicates per leaf |

**Standards mapping:** OWASP ASVS V2 (authentication), V3 (session), V4 (access control), V7 (error handling and logging), V8 (data protection), V13 (API); OWASP API Top 10 2023 API1 (object-level authorization), API2 (authentication), API3 (property-level authorization), API4 (resource consumption), API5 (function-level authorization), API6 (sensitive business flows), API8 (misconfiguration), API9 (inventory). Each is exercised by at least one anchor or a recorded N/A reason.

**Scanners and rules:** Semgrep rules live in `.claude/semgrep/brightpath-invariants.yml`; any new invariant check is added there and the ratchet baseline (`.semgrep-baseline`) may only fall. SAST, dependency, secret and licence scans run on push to `main` per the owner CI policy; a scanner with a missing target or suppressed exit is a failure (INV-SEC-017). DAST only against an explicit allowlisted non-production origin (INV-SEC-019).

**Secrets:** never in code, migrations, fixtures or logs (INV-SEC-001, INV-SEC-005); provider keys live in the platform secret store with a rotation owner; verification masks `backend/.env` and admits no application environment; no live Supabase mutation by an agent (owner rule G-18).

**Dependencies:** no new runtime dependency is added unless listed below; any addition needs licence, maintenance, CVE policy and lockfile review (INV-SEC-016) and a frozen `pnpm-lock.yaml`.

**Supply chain and release:** the release artifact is immutable and content-addressed; the exact artifact digest and profile id bind the security verdict (ADR-007, `BP-RELEASE-ARTIFACT-001`); SBOM and signature impact: none added by this feature beyond the standard pipeline.

**Least privilege:** the backend connects as `service_role` and bypasses RLS, so every query carries explicit tenant, school and resource predicates; RLS independently protects non-bypassing roles; no client receives a service key.

**Feature-specific:**
- Script scanning or remote proctoring tools are NOT introduced; digital modes need their own approved provider and threat model.
- No new runtime dependency in the baseline; PDF generation reuses the existing pipeline.
- Result pseudonym keys are held under separate access control and rotated on policy.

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
- `backend/src/exams/*` (seating plan helper, timetable slots, reports, completeness, learner visibility helper) and `backend/src/university/university-exam*.ts` (venues, invigilators, write helper) as the current base; the D2 policy helper `backend/src/common/graph-tertiary-examination-policy-helper.ts` for pure rules.
- Shared idempotency, audit, pagination and organization-scope helpers; the existing `exam-slot-time-guard` pattern for time checks (extended to timezone-aware intervals).

**Feature-specific:**
- Do not extend `university_exam_*` tables; add versioned school-scoped aggregates and migrate.
- One service per concern (period, registration, timetable, venue, seating, invigilation, publication, results, custody, reports) each under 200 lines.
- Replace date-only/time-only pairs with `timestamptz` intervals plus a school-local display derived from timezone.

---

## UX Content, Design System & Accessibility

- **Design system:** web uses MUI v7 only, styled with `sx` or `styled()`, theme tokens for colour, spacing and typography (no Tailwind in new web code); native uses Material 3 / Cupertino widgets and no WebView.
- **Information architecture:** each view has one primary action, breadcrumbs for nested views, and a visible state banner for denied, stale, conflict, offline and indeterminate cases; navigation absent for unauthorised routes is presentation only.
- **Copy and microcopy:** plain language at roughly grade 8, active voice, errors say what happened and what to do next ("Reload to see the latest version"), never blame the user, never expose codes or identifiers; destructive actions name the effect and require a typed confirmation where the invariants say so.
- **Localisation and RTL readiness:** all strings are message keys with ICU plural and date formats; layouts use logical properties (start/end) so RTL scripts work; English is the only enabled locale at release 1 (OWNER-UX-001) and others are candidates, not claims; school-local dates, times and currency formats come from the tenant profile.
- **Responsive and low bandwidth:** layouts reflow from 360 px; no horizontal page scroll; lists paginate; images are optional; no auto-refresh faster than 60 s; works on a 2-3 GB RAM Android phone over 3G within the data budget.
- **WCAG 2.2 AA:** keyboard operation and visible focus, screen-reader names and landmarks, `aria-live` for async results, contrast >= 4.5:1 text and 3:1 UI, touch targets >= 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception), status never by colour alone, reduced-motion respected. Tested with automated axe checks in Vitest/Playwright and a manual keyboard and screen-reader pass recorded as release evidence.

**Feature-specific:**
- Exam cards say "Your exam registration is confirmed for COURSE" without payment wording; arrangements show "Request received - not yet approved".
- Suppressed report cells read "Suppressed (small group)" and explain why in a tooltip accessible by keyboard.
- Custody gap messages are factual ("Handover between A and B not recorded at 10:32") and non-accusatory.
- Times always show the school timezone abbreviation and date; exam venue labels are display text next to a stable venue id.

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
- Accommodation decisions and integrity incidents are sensitive; shortest retention, restricted access, separate partitions.
- Results are institutional records; corrections append links; learners' access rights are not suppressed by unrelated obligations.
- Pseudonymous marking is a privacy control, not anonymisation; the key table is personal data.
- Reports and exports follow disclosure analysis (feature 83) and minimum cohorts.

---

## Documentation & Support

- **API documentation:** Swagger decorators on every new or changed endpoint; `backend/openapi.json` regenerated through `npm run swagger:export`; generated TypeScript and Dart projections refreshed through the pinned scripts.
- **Living references:** update `docs/architecture/ROUTE_CLASSIFICATION.md` when a route changes surface; `docs/architecture/RBAC.md` when a capability changes; the release profile and `PRODUCT_REQUIREMENT_REGISTER.csv` status through the governed rebind, never by hand-editing receipts.
- **Operator and teacher guides:** a short task-based guide in `docs/` for each affected role, in plain language, with screenshots only when the screen exists.
- **Runbooks:** each new operational failure mode gets an entry under `docs/ops/RUNBOOKS/` with detection, containment and recovery.
- **Release notes:** one entry in `CHANGELOG.md` per shipped behaviour change, naming the release profile and the feature.
- **Training and support routes:** support requests route to the solo operator in release 1 (OWNER-OPS-001); the support macro names the exact journey and the known limits.

**Feature-specific:**
- Exam officer guide: periods, windows, components, venues and evidence, seats, invigilators, publication, slips.
- Grader and board guide: pseudonymous marking, moderation, publication, corrections.
- Runbooks: republish after rollback, replace invigilators, handle custody gaps, supersede results, disable a mode.
- Learner guide (later profile): confirming exams, requesting arrangements, reading a slip, what offline does and does not do.

---

## Blueprint Reconciliation

**BLUEPRINT.md spans behind this feature** (all `ACCEPTED`, `owner_decision` none): BP-SPAN-0933 (line 4940, 20.5 Exam Management), 0936 (4960, Exam Discovery Data Sketch), 0938 (4974, exam_periods), 0940 and 0941 (5003 and 5036, student_exam_registrations), 0943 and 0944 (5048 and 5071, exam_timetable), 0946 (5083, exam_venues), 0948 (5114, exam_venue_allocations), 0950 (5133, exam_invigilators), 0952, 0954, 0955 (5159, 5168, 5175, Exam Scheduling and Registration), 0957 (5183, Venue and Invigilator Assignment), 0960 and 0962 (5200 and 5206, Exam Day and Results), 0964, 0966, 0968 (5219, 5226, 5233, Security and Analytics), 0970 and 0971 (5240 and 5249, Offline and recovery boundary); candidates BP-CAND-0558 to BP-CAND-0578.

**Contradictions and resolutions**

| # | Conflict | Resolution |
|---|----------|------------|
| 1 | The BLUEPRINT data sketch (lines 4960 to 5133) lists tables with generic `created_at`/`updated_at`, count columns and enums; line 4960 itself says it is not a migration. | Resolved: sketch is candidate shape only; version provenance, school keys and per-seat records replace counts (FR-002, FR-010). |
| 2 | BLUEPRINT line 5175 area states "No 75% threshold, debt bar or vague good-standing rule is universal" while earlier text implies attendance-based bars. | Resolved: eligibility is a decision over approved policy only (FR-014). |
| 3 | The sketch uses `organization_id`; ADR-006 and the live schema use tenant plus school leaf. | Resolved: tenant plus leaf school keys (FR-002). |
| 4 | The live `university_exam_*` tables are tenant-only with date and time columns and default registration status `registered`. | Resolved by supersession (migration plan); the routes stay disabled until then. |
| 5 | The live school `exams` seating generator replaces plans on regeneration with no versions. | Resolved: versioned seating plans with human publication replace it for the tertiary lane; the school generator is unchanged and out of scope. |
| 6 | BLUEPRINT presents a paper-exam flow as the default; PRODUCT_SPEC requires per-mode custody and identity. | Resolved: mode gates and per-mode evidence (FR-001, FR-016). |
| 7 | Release profile has no exams and excludes tertiary. | Resolved: disabled, no claim (LB-04). |
| 8 | Grading scales, pass marks, moderation and board rules; accommodation law; proctoring technology. | OPEN: institution policy and counsel, decisions LB-07/LB-08 pattern; blocks results and digital-mode enablement. |

---

## Acceptance Criteria (Gherkin)

Anchors named in the Test Coverage Map are `JEST-CASE <file>::<describe> <it>` strings (Jest full name = describe path and test name joined by one space). Every scenario below cites its PRODUCT_SPEC acceptance id and requirement id; control prerequisites are written as verification-gate behaviour.

### US-87.1 — Each examination mode is gated independently on scoped aggregates

#### Scenario: Written exam approved; oral, digital or practical sitting stays gated (BP-BLUEPRINT-0558-AC-001 / BP-BLUEPRINT-0558-001)
*   **Given** written examination approved
*   **And** practical, oral, competency and external examination unapproved
*   **When** an oral, digital or practical sitting is attempted
*   **Then** each distinct custody, identity and recovery mode remains independently gated
*   **And** none borrows written-exam admission
*   **And** an enabled alternative binds its own authority, integrity, accommodation, custody and recovery requirements before it can run

#### Scenario: Tenant-only foreign keys or created_at as a deadline are rejected in review (BP-BLUEPRINT-0559-AC-001 / BP-BLUEPRINT-0559-001)
*   **Given** examination relations created with tenant-only foreign keys
*   **And** registration deadline derived from created_at
*   **When** schema and contract review runs
*   **Then** the lost school or time authority is rejected
*   **And** every relationship retains tenant plus leaf-school scope and version provenance

---

### US-87.2 — Exam periods have explicit, versioned windows

#### Scenario: Registration at, before and after window boundaries follows the explicit policy (BP-BLUEPRINT-0560-AC-001 / BP-BLUEPRINT-0560-001)
*   **Given** an exam period created as a non-active draft
*   **And** explicit inclusive or exclusive window policy
*   **And** a school timezone change
*   **When** registration happens immediately before, on and after the boundaries and only approved transitions change availability
*   **Then** the explicit policy is enforced and the versioned published period is preserved
*   **And** only approved versioned publication, cancellation, supersession and correction transitions change availability
*   **And** a wrong academic-period or exam-type policy denies and prior published-window history remains intact

---

### US-87.3 — Registration, finance, accommodation and sitting outcomes stay separate

#### Scenario: Payment flag or diagnosis cannot be attached to a registration (BP-BLUEPRINT-0561-AC-001 / BP-BLUEPRINT-0561-001)
*   **Given** a payment flag or clinical diagnosis proposed on an exam registration
*   **And** approved, denied, cancelled, expired and corrected transitions from the non-approved initial state
*   **And** substituted course, programme or period versions or request and receipt clock source
*   **When** the registration is created and transitioned
*   **Then** finance and accommodation authorities stay separate
*   **And** registration creates no settlement and reveals no diagnosis
*   **And** registration alone creates no attendance, absence, deferral, script custody or published result
*   **And** the inconsistent tenant and leaf-school aggregate is rejected and authoritative instant, local time, timezone, calendar and source provenance are retained

#### Scenario: Repeated attempt request deduplicates the original while an authorised supplementary attempt is preserved (BP-BLUEPRINT-0562-AC-001 / BP-BLUEPRINT-0562-001)
*   **Given** the same exam-attempt request repeated
*   **And** a policy-authorised supplementary attempt
*   **When** both are processed
*   **Then** only the original identity is deduplicated
*   **And** the valid later attempt and all history are preserved

---

### US-87.4 — Exam schedules are exact, component-aware and venue-safe

#### Scenario: Mismatched offering scope or interval is rejected before publication; later reference changes revalidate (BP-BLUEPRINT-0563-AC-001 / BP-BLUEPRINT-0563-001)
*   **Given** an exam with mismatched offering scope or duration and interval
*   **And** a drafted session whose timezone, calendar, venue or invigilator reference later changes
*   **When** publication is attempted
*   **Then** the inconsistent relationship and time are rejected before publication
*   **And** publication revalidates the exact school-local and canonical interval and scoped references
*   **And** display code or free-text instructions grant no authority and stale references return conflict

#### Scenario: Two legitimate components publish; an accidental replay is deduplicated (BP-BLUEPRINT-0564-AC-001 / BP-BLUEPRINT-0564-001)
*   **Given** two legitimate components for one course and period
*   **And** a replay of one component
*   **When** both are published and one is replayed
*   **Then** distinct approved component identities are permitted
*   **And** accidental duplicates are rejected
*   **And** no one-exam-per-course assumption exists

#### Scenario: Venue without current safety and accessibility approval is unschedulable (BP-BLUEPRINT-0565-AC-001 / BP-BLUEPRINT-0565-001)
*   **Given** a venue with positive capacity and no current safety or accessibility approval
*   **And** inspection, power or equipment evidence withdrawn or expired after drafting
*   **When** scheduling and publication are attempted
*   **Then** the venue remains unschedulable
*   **And** publication refuses the affected venue and session and retains its prior state until current authorised evidence is supplied
*   **And** nominal capacity cannot override safety

---

### US-87.5 — Seats and invigilators are exact reservations and lifecycle transitions

#### Scenario: Racing seat allocation with matching counts cannot duplicate or over-seat (BP-BLUEPRINT-0566-AC-001 / BP-BLUEPRINT-0566-001)
*   **Given** matching aggregate counts but overlapping learner seats
*   **And** concurrent allocation requests
*   **When** seats are allocated
*   **Then** exact versioned per-candidate reservations prevent duplicate seating
*   **And** over-capacity seating is prevented
*   **And** the aggregate count is a projection only

#### Scenario: Invigilator replacement follows the lifecycle with expired authority refused (BP-BLUEPRINT-0567-AC-001 / BP-BLUEPRINT-0567-001)
*   **Given** an invigilator with expired staff authority or without the acknowledgment policy
*   **And** offered, assigned, confirmed, declined, replaced, cancelled and corrected transitions
*   **When** a replacement and replays are requested
*   **Then** the old assignment history is preserved and only the valid new lifecycle transition is accepted
*   **And** each transition retains actor, reason, operation and base identity and authoritative local and canonical time
*   **And** a role label or stale assignment cannot create the transition and replay cannot duplicate it

---

### US-87.6 — Schedules publish atomically before any notification

#### Scenario: Rollback before commit leaves nothing visible; outage after commit never republishes (BP-BLUEPRINT-0568-AC-001 / BP-BLUEPRINT-0568-001)
*   **Given** a forced publication rollback before durable commit
*   **And** then a committed immutable publication with provider outage and response loss
*   **When** dispatch is attempted and delivery retried
*   **Then** no audience-visible publication and no dispatchable per-recipient notification record or effect exists after rollback
*   **And** after commit publication remains authoritative and delivery stays pending or indeterminate
*   **And** retry does not republish or duplicate an effect

#### Scenario: Fresh rollback-and-outage check on the immutable publication (second proof) (BP-BLUEPRINT-0568-FRESH019-AC-001 / BP-BLUEPRINT-0568-001)
*   **Given** a forced rollback before durable commit
*   **And** a committed immutable publication with provider outage and response loss
*   **When** publication and dispatch are exercised again as an independent second proof
*   **Then** rollback leaves no audience-visible publication or dispatchable record
*   **And** post-commit outage leaves publication authoritative and delivery separately pending
*   **And** retry does not republish or duplicate an effect

---

### US-87.7 — Exam cards come from current decisions and never prove payment

#### Scenario: Exam card requires current approval; arrangements request is not approval; waiver registers without settlement (BP-BLUEPRINT-0569-AC-001 / BP-BLUEPRINT-0569-001)
*   **Given** an exam card requested before current registration approval or lawful clearance
*   **And** a learner confirming exact published exams and requesting special arrangements
*   **And** a lawfully approved waiver or no-fee path
*   **When** the card or slip is requested and issued
*   **Then** the card derives only from authoritative decisions and never proves payment by rendering
*   **And** requesting arrangements does not approve an accommodation
*   **And** a waiver registers without fictitious settlement while any required exact-money obligation stays separate
*   **And** the slip is issued and retrieved only for the current authorised registration and recipient

---

### US-87.8 — Eligibility, planning and accommodations are explicit, noticed and minimal

#### Scenario: Implicit debt bar or 75 percent threshold is denied; separately approved restrictions need notice and appeal (BP-BLUEPRINT-0570-AC-001 / BP-BLUEPRINT-0570-001)
*   **Given** an implicit debt bar or a 75 percent attendance threshold
*   **And** current prerequisite, attempt and accommodation decisions
*   **And** a separately approved service restriction
*   **When** exam registration eligibility is evaluated
*   **Then** the unsupported policy action is denied
*   **And** any separately approved restriction applies its least-impact lawful scope with explicit notice and appeal
*   **And** it cannot rewrite academic eligibility or infer a debt or attendance threshold

#### Scenario: Deterministic allocation proposal is not authority; plans publish only after human review (BP-BLUEPRINT-0571-AC-001 / BP-BLUEPRINT-0571-001)
*   **Given** a deterministic allocation proposal
*   **And** exact capacity, accessibility, safety, separation and conflict inputs
*   **And** concurrent conflicting publications
*   **When** the proposal is used to appoint an invigilator and plans are published
*   **Then** human review and publication are required and accommodation projections are operational-only
*   **And** one accepted plan or a typed conflict results and prior versions are retained
*   **And** the scheduler cannot invent an accommodation decision or override a safety limit

#### Scenario: Invigilator receives only operational accommodation fields (BP-BLUEPRINT-0575-AC-001 / BP-BLUEPRINT-0575-001)
*   **Given** an invigilator or scheduler requesting accommodations
*   **And** an ordinary exam-office role and a missing or stale accommodation decision
*   **When** accommodation data is requested
*   **Then** only operational extra time, room or scribe requirements are returned and never diagnosis or clinical evidence
*   **And** the ordinary exam-office role or a stale decision cannot read the sensitive basis or apply an adjustment
*   **And** other staff retain no implicit clinical access

---

### US-87.9 — Custody, identity and recovery are specified per assessment mode

#### Scenario: Paper custody is not proof of digital assessment; each mode needs its own evidence (BP-BLUEPRINT-0572-AC-001 / BP-BLUEPRINT-0572-001)
*   **Given** a paper script-custody test
*   **And** enabled practical, oral and competency modes
*   **When** admission is evaluated for a digital or take-home assessment and for each enabled mode
*   **Then** admission stays incomplete until each enabled mode has its own identity, timing and recovery evidence
*   **And** accessible participation, authorised submission and receipt, evidence custody, timing and interruption recovery are exercised under that mode's own policy
*   **And** missing mode-specific authority refuses that mode without borrowing paper or digital evidence or discarding retained learner work

#### Scenario: Integrity suspicion is not a finding and incident evidence stays out of ordinary results (BP-BLUEPRINT-0574-AC-001 / BP-BLUEPRINT-0574-001)
*   **Given** an integrity suspicion reported as proven misconduct
*   **And** an interrupted paper handover and digital-script transfer, a substituted seat, learner or exam version, and a false-positive integrity signal
*   **When** the suspicion, custody gap and challenge are processed
*   **Then** minimal separate custody and incident evidence and a correction and appeal path are retained
*   **And** the attributable custody gap is preserved for authorised reconciliation
*   **And** wrong identity or access is denied and suspicion stays separate from a finding
*   **And** accessible verification and proportionate appeal remain available

---

### US-87.10 — Results are moderated, immutable and separate from retake decisions

#### Scenario: Unmoderated mark does not publish and no retake is scheduled automatically (BP-BLUEPRINT-0573-AC-001 / BP-BLUEPRINT-0573-001)
*   **Given** an unmoderated mark
*   **And** authorised pseudonymous grading binding grader, rubric and examined version
*   **And** conflicted reviewers or missing board or separation approval
*   **When** results are published and a published correction is made
*   **Then** publication and the retake decision remain separately authorised and immutable
*   **And** conflicted reviewers or missing approvals cannot publish
*   **And** a published correction links the exact transcript and GPA source
*   **And** supplementary, retake and deferred decisions each retain reason, notice and appeal

---

### US-87.11 — Reports are exact, suppressed for small cohorts and never falsely complete

#### Scenario: Small-cohort grade distributions are suppressed consistently across report and export (BP-BLUEPRINT-0576-AC-001 / BP-BLUEPRINT-0576-001)
*   **Given** a grade distribution filtered to an identifiable small cohort
*   **And** registration, venue-utilisation and sitting-attendance reports built independently
*   **And** concurrent source correction or a wrong-school request
*   **When** reports and exports are produced
*   **Then** consistent suppression and exact denominators hold across report and export
*   **And** each report carries exact scope, source version, denominator and completeness
*   **And** no omitted-row or falsely current complete report or export results
*   **And** grade distributions bind the exact grading version

---

### US-87.12 — Connected versus cached exam boundaries are explicit

#### Scenario: Uncached first load offline and replay after revocation show explicit connected or denied paths (BP-BLUEPRINT-0577-AC-001 / BP-BLUEPRINT-0577-001)
*   **Given** an uncached exam first load offline
*   **And** a registration replayed after revocation
*   **And** a permitted cached view with version, expiry and custody boundary
*   **When** the views are opened and the replay is attempted; logout, switch, revocation or device loss follows
*   **Then** an explicit connected or denied path is shown without falsely claiming blanket offline support
*   **And** each cached view enforces its exact version, expiry and principal and school custody
*   **And** publication, authoritative custody and settlement remain connected ceremonies
*   **And** lock, purge, repair or reconciliation is explicit without false submission or recovered-byte claims

---

### US-87.13 — Adverse cases are verified independently before activation

#### Scenario: Concurrent adverse changes have exact expected refusals and recoveries (BP-BLUEPRINT-0578-AC-001 / BP-BLUEPRINT-0578-001)
*   **Given** concurrent changes to applicant identity, qualifications, venue seats, invigilator and published result
*   **And** duplicate or swapped identity, stale qualification evidence, conflicted reviewer, expired or corrected offer, cross-school enrolment replay, deferral and withdrawal race, award-rule and source-result correction, window boundary and seat race, accommodation disclosure, script custody interruption and result supersession
*   **When** the adverse suite is run
*   **Then** each case retains its exact expected refusal or recovery
*   **And** a wrong or stale decision or acceptance is refused without merging people or overwriting the original, and the authorised corrected offer or appeal path is provided
*   **And** cross-school or duplicate effective membership never commits and all prior history is preserved
*   **And** protected disclosure is denied and the custody gap and immutable prior result are preserved
*   **And** accessible learner and operator reconciliation and correction are available
*   **And** an exam card, admission number or rendered transcript is never acceptance proof

---

## Test Coverage Map

One row per `ac_map` entry of every graph task; machine-readable twin: `features/anchors/BPB-TERTIARY-EXAMINATION.json`. The graph write-path set is closed: D3 and D4 anchors are cases to be added to the nearest declared spec file, and a new source file outside the declared paths needs a graph amendment rather than an ad hoc file. State: `trace` = requirement-trace specification case; `new` = case to be authored in the declared file. No anchor reuses an existing test: a reused test must already prove its full AC at the right surface, and the nearby existing tests prove only adjacent behaviour, so they are listed below the table as regression guards, never as AC evidence.

| Scenario | Task | Requirement | AC | Executable anchor | State |
|----------|------|-------------|----|-------------------|-------|
| Written exam approved; oral, digital or practical sitting stays gated | D1 | `BP-BLUEPRINT-0558-001` | `BP-BLUEPRINT-0558-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Tenant-only foreign keys or created_at as a deadline are rejected in review | D1 | `BP-BLUEPRINT-0559-001` | `BP-BLUEPRINT-0559-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Registration at, before and after window boundaries follows the explicit policy | D1 | `BP-BLUEPRINT-0560-001` | `BP-BLUEPRINT-0560-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Payment flag or diagnosis cannot be attached to a registration | D1 | `BP-BLUEPRINT-0561-001` | `BP-BLUEPRINT-0561-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Repeated attempt request deduplicates the original while an authorised supplementary attempt is preserved | D1 | `BP-BLUEPRINT-0562-001` | `BP-BLUEPRINT-0562-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Mismatched offering scope or interval is rejected before publication; later reference changes revalidate | D1 | `BP-BLUEPRINT-0563-001` | `BP-BLUEPRINT-0563-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Two legitimate components publish; an accidental replay is deduplicated | D1 | `BP-BLUEPRINT-0564-001` | `BP-BLUEPRINT-0564-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Venue without current safety and accessibility approval is unschedulable | D1 | `BP-BLUEPRINT-0565-001` | `BP-BLUEPRINT-0565-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Racing seat allocation with matching counts cannot duplicate or over-seat | D1 | `BP-BLUEPRINT-0566-001` | `BP-BLUEPRINT-0566-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Invigilator replacement follows the lifecycle with expired authority refused | D1 | `BP-BLUEPRINT-0567-001` | `BP-BLUEPRINT-0567-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Rollback before commit leaves nothing visible; outage after commit never republishes | D1 | `BP-BLUEPRINT-0568-001` | `BP-BLUEPRINT-0568-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Fresh rollback-and-outage check on the immutable publication (second proof) | D1 | `BP-BLUEPRINT-0568-001` | `BP-BLUEPRINT-0568-FRESH019-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Exam card requires current approval; arrangements request is not approval; waiver registers without settlement | D1 | `BP-BLUEPRINT-0569-001` | `BP-BLUEPRINT-0569-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Implicit debt bar or 75 percent threshold is denied; separately approved restrictions need notice and appeal | D1 | `BP-BLUEPRINT-0570-001` | `BP-BLUEPRINT-0570-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Deterministic allocation proposal is not authority; plans publish only after human review | D1 | `BP-BLUEPRINT-0571-001` | `BP-BLUEPRINT-0571-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Paper custody is not proof of digital assessment; each mode needs its own evidence | D1 | `BP-BLUEPRINT-0572-001` | `BP-BLUEPRINT-0572-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Unmoderated mark does not publish and no retake is scheduled automatically | D1 | `BP-BLUEPRINT-0573-001` | `BP-BLUEPRINT-0573-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Integrity suspicion is not a finding and incident evidence stays out of ordinary results | D1 | `BP-BLUEPRINT-0574-001` | `BP-BLUEPRINT-0574-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Invigilator receives only operational accommodation fields | D1 | `BP-BLUEPRINT-0575-001` | `BP-BLUEPRINT-0575-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Small-cohort grade distributions are suppressed consistently across report and export | D1 | `BP-BLUEPRINT-0576-001` | `BP-BLUEPRINT-0576-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Uncached first load offline and replay after revocation show explicit connected or denied paths | D1 | `BP-BLUEPRINT-0577-001` | `BP-BLUEPRINT-0577-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Concurrent adverse changes have exact expected refusals and recoveries | D1 | `BP-BLUEPRINT-0578-001` | `BP-BLUEPRINT-0578-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Written exam approved; oral, digital or practical sitting stays gated | D2 | `BP-BLUEPRINT-0558-001` | `BP-BLUEPRINT-0558-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-examination-policy-helper.spec.ts::BPB-TERTIARY-EXAMINATION policy BP-BLUEPRINT-0558-AC-001 Written exam approved; oral, digital or practical sitting stays gated` | new |
| Tenant-only foreign keys or created_at as a deadline are rejected in review | D2 | `BP-BLUEPRINT-0559-001` | `BP-BLUEPRINT-0559-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-examination-policy-helper.spec.ts::BPB-TERTIARY-EXAMINATION policy BP-BLUEPRINT-0559-AC-001 Tenant-only foreign keys or created_at as a deadline are rejected in review` | new |
| Registration at, before and after window boundaries follows the explicit policy | D2 | `BP-BLUEPRINT-0560-001` | `BP-BLUEPRINT-0560-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-examination-policy-helper.spec.ts::BPB-TERTIARY-EXAMINATION policy BP-BLUEPRINT-0560-AC-001 Registration at, before and after window boundaries follows the explicit policy` | new |
| Payment flag or diagnosis cannot be attached to a registration | D2 | `BP-BLUEPRINT-0561-001` | `BP-BLUEPRINT-0561-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-examination-policy-helper.spec.ts::BPB-TERTIARY-EXAMINATION policy BP-BLUEPRINT-0561-AC-001 Payment flag or diagnosis cannot be attached to a registration` | new |
| Repeated attempt request deduplicates the original while an authorised supplementary attempt is preserved | D2 | `BP-BLUEPRINT-0562-001` | `BP-BLUEPRINT-0562-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-examination-policy-helper.spec.ts::BPB-TERTIARY-EXAMINATION policy BP-BLUEPRINT-0562-AC-001 Repeated attempt request deduplicates the original while an authorised supplementary attempt is preserved` | new |
| Mismatched offering scope or interval is rejected before publication; later reference changes revalidate | D2 | `BP-BLUEPRINT-0563-001` | `BP-BLUEPRINT-0563-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-examination-policy-helper.spec.ts::BPB-TERTIARY-EXAMINATION policy BP-BLUEPRINT-0563-AC-001 Mismatched offering scope or interval is rejected before publication; later reference changes revalidate` | new |
| Two legitimate components publish; an accidental replay is deduplicated | D2 | `BP-BLUEPRINT-0564-001` | `BP-BLUEPRINT-0564-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-examination-policy-helper.spec.ts::BPB-TERTIARY-EXAMINATION policy BP-BLUEPRINT-0564-AC-001 Two legitimate components publish; an accidental replay is deduplicated` | new |
| Venue without current safety and accessibility approval is unschedulable | D2 | `BP-BLUEPRINT-0565-001` | `BP-BLUEPRINT-0565-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-examination-policy-helper.spec.ts::BPB-TERTIARY-EXAMINATION policy BP-BLUEPRINT-0565-AC-001 Venue without current safety and accessibility approval is unschedulable` | new |
| Racing seat allocation with matching counts cannot duplicate or over-seat | D2 | `BP-BLUEPRINT-0566-001` | `BP-BLUEPRINT-0566-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-examination-policy-helper.spec.ts::BPB-TERTIARY-EXAMINATION policy BP-BLUEPRINT-0566-AC-001 Racing seat allocation with matching counts cannot duplicate or over-seat` | new |
| Invigilator replacement follows the lifecycle with expired authority refused | D2 | `BP-BLUEPRINT-0567-001` | `BP-BLUEPRINT-0567-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-examination-policy-helper.spec.ts::BPB-TERTIARY-EXAMINATION policy BP-BLUEPRINT-0567-AC-001 Invigilator replacement follows the lifecycle with expired authority refused` | new |
| Rollback before commit leaves nothing visible; outage after commit never republishes | D2 | `BP-BLUEPRINT-0568-001` | `BP-BLUEPRINT-0568-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-examination-policy-helper.spec.ts::BPB-TERTIARY-EXAMINATION policy BP-BLUEPRINT-0568-AC-001 Rollback before commit leaves nothing visible; outage after commit never republishes` | new |
| Fresh rollback-and-outage check on the immutable publication (second proof) | D2 | `BP-BLUEPRINT-0568-001` | `BP-BLUEPRINT-0568-FRESH019-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-examination-policy-helper.spec.ts::BPB-TERTIARY-EXAMINATION policy BP-BLUEPRINT-0568-FRESH019-AC-001 Fresh rollback-and-outage check on the immutable publication (second proof)` | new |
| Exam card requires current approval; arrangements request is not approval; waiver registers without settlement | D2 | `BP-BLUEPRINT-0569-001` | `BP-BLUEPRINT-0569-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-examination-policy-helper.spec.ts::BPB-TERTIARY-EXAMINATION policy BP-BLUEPRINT-0569-AC-001 Exam card requires current approval; arrangements request is not approval; waiver registers without settlement` | new |
| Implicit debt bar or 75 percent threshold is denied; separately approved restrictions need notice and appeal | D2 | `BP-BLUEPRINT-0570-001` | `BP-BLUEPRINT-0570-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-examination-policy-helper.spec.ts::BPB-TERTIARY-EXAMINATION policy BP-BLUEPRINT-0570-AC-001 Implicit debt bar or 75 percent threshold is denied; separately approved restrictions need notice and appeal` | new |
| Deterministic allocation proposal is not authority; plans publish only after human review | D2 | `BP-BLUEPRINT-0571-001` | `BP-BLUEPRINT-0571-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-examination-policy-helper.spec.ts::BPB-TERTIARY-EXAMINATION policy BP-BLUEPRINT-0571-AC-001 Deterministic allocation proposal is not authority; plans publish only after human review` | new |
| Paper custody is not proof of digital assessment; each mode needs its own evidence | D2 | `BP-BLUEPRINT-0572-001` | `BP-BLUEPRINT-0572-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-examination-policy-helper.spec.ts::BPB-TERTIARY-EXAMINATION policy BP-BLUEPRINT-0572-AC-001 Paper custody is not proof of digital assessment; each mode needs its own evidence` | new |
| Unmoderated mark does not publish and no retake is scheduled automatically | D2 | `BP-BLUEPRINT-0573-001` | `BP-BLUEPRINT-0573-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-examination-policy-helper.spec.ts::BPB-TERTIARY-EXAMINATION policy BP-BLUEPRINT-0573-AC-001 Unmoderated mark does not publish and no retake is scheduled automatically` | new |
| Integrity suspicion is not a finding and incident evidence stays out of ordinary results | D2 | `BP-BLUEPRINT-0574-001` | `BP-BLUEPRINT-0574-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-examination-policy-helper.spec.ts::BPB-TERTIARY-EXAMINATION policy BP-BLUEPRINT-0574-AC-001 Integrity suspicion is not a finding and incident evidence stays out of ordinary results` | new |
| Invigilator receives only operational accommodation fields | D2 | `BP-BLUEPRINT-0575-001` | `BP-BLUEPRINT-0575-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-examination-policy-helper.spec.ts::BPB-TERTIARY-EXAMINATION policy BP-BLUEPRINT-0575-AC-001 Invigilator receives only operational accommodation fields` | new |
| Small-cohort grade distributions are suppressed consistently across report and export | D2 | `BP-BLUEPRINT-0576-001` | `BP-BLUEPRINT-0576-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-examination-policy-helper.spec.ts::BPB-TERTIARY-EXAMINATION policy BP-BLUEPRINT-0576-AC-001 Small-cohort grade distributions are suppressed consistently across report and export` | new |
| Uncached first load offline and replay after revocation show explicit connected or denied paths | D2 | `BP-BLUEPRINT-0577-001` | `BP-BLUEPRINT-0577-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-examination-policy-helper.spec.ts::BPB-TERTIARY-EXAMINATION policy BP-BLUEPRINT-0577-AC-001 Uncached first load offline and replay after revocation show explicit connected or denied paths` | new |
| Concurrent adverse changes have exact expected refusals and recoveries | D2 | `BP-BLUEPRINT-0578-001` | `BP-BLUEPRINT-0578-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-examination-policy-helper.spec.ts::BPB-TERTIARY-EXAMINATION policy BP-BLUEPRINT-0578-AC-001 Concurrent adverse changes have exact expected refusals and recoveries` | new |
| Written exam approved; oral, digital or practical sitting stays gated | D3 | `BP-BLUEPRINT-0558-001` | `BP-BLUEPRINT-0558-AC-001` | `JEST-CASE backend/src/university/university-exams.service.spec.ts::BPB-TERTIARY-EXAMINATION domain BP-BLUEPRINT-0558-AC-001 Written exam approved; oral, digital or practical sitting stays gated` | new |
| Tenant-only foreign keys or created_at as a deadline are rejected in review | D3 | `BP-BLUEPRINT-0559-001` | `BP-BLUEPRINT-0559-AC-001` | `JEST-CASE backend/src/university/university-exams.service.spec.ts::BPB-TERTIARY-EXAMINATION domain BP-BLUEPRINT-0559-AC-001 Tenant-only foreign keys or created_at as a deadline are rejected in review` | new |
| Registration at, before and after window boundaries follows the explicit policy | D3 | `BP-BLUEPRINT-0560-001` | `BP-BLUEPRINT-0560-AC-001` | `JEST-CASE backend/src/university/university-exams.service.spec.ts::BPB-TERTIARY-EXAMINATION domain BP-BLUEPRINT-0560-AC-001 Registration at, before and after window boundaries follows the explicit policy` | new |
| Payment flag or diagnosis cannot be attached to a registration | D3 | `BP-BLUEPRINT-0561-001` | `BP-BLUEPRINT-0561-AC-001` | `JEST-CASE backend/src/university/university-exams.service.spec.ts::BPB-TERTIARY-EXAMINATION domain BP-BLUEPRINT-0561-AC-001 Payment flag or diagnosis cannot be attached to a registration` | new |
| Repeated attempt request deduplicates the original while an authorised supplementary attempt is preserved | D3 | `BP-BLUEPRINT-0562-001` | `BP-BLUEPRINT-0562-AC-001` | `JEST-CASE backend/src/university/university-exams.service.spec.ts::BPB-TERTIARY-EXAMINATION domain BP-BLUEPRINT-0562-AC-001 Repeated attempt request deduplicates the original while an authorised supplementary attempt is preserved` | new |
| Mismatched offering scope or interval is rejected before publication; later reference changes revalidate | D3 | `BP-BLUEPRINT-0563-001` | `BP-BLUEPRINT-0563-AC-001` | `JEST-CASE backend/src/university/university-exams.service.spec.ts::BPB-TERTIARY-EXAMINATION domain BP-BLUEPRINT-0563-AC-001 Mismatched offering scope or interval is rejected before publication; later reference changes revalidate` | new |
| Two legitimate components publish; an accidental replay is deduplicated | D3 | `BP-BLUEPRINT-0564-001` | `BP-BLUEPRINT-0564-AC-001` | `JEST-CASE backend/src/university/university-exams.service.spec.ts::BPB-TERTIARY-EXAMINATION domain BP-BLUEPRINT-0564-AC-001 Two legitimate components publish; an accidental replay is deduplicated` | new |
| Venue without current safety and accessibility approval is unschedulable | D3 | `BP-BLUEPRINT-0565-001` | `BP-BLUEPRINT-0565-AC-001` | `JEST-CASE backend/src/university/university-exam-venues.service.spec.ts::BPB-TERTIARY-EXAMINATION domain BP-BLUEPRINT-0565-AC-001 Venue without current safety and accessibility approval is unschedulable` | new |
| Racing seat allocation with matching counts cannot duplicate or over-seat | D3 | `BP-BLUEPRINT-0566-001` | `BP-BLUEPRINT-0566-AC-001` | `JEST-CASE backend/src/exams/exams.service.spec.ts::BPB-TERTIARY-EXAMINATION domain BP-BLUEPRINT-0566-AC-001 Racing seat allocation with matching counts cannot duplicate or over-seat` | new |
| Invigilator replacement follows the lifecycle with expired authority refused | D3 | `BP-BLUEPRINT-0567-001` | `BP-BLUEPRINT-0567-AC-001` | `JEST-CASE backend/src/university/university-exam-venues.service.spec.ts::BPB-TERTIARY-EXAMINATION domain BP-BLUEPRINT-0567-AC-001 Invigilator replacement follows the lifecycle with expired authority refused` | new |
| Rollback before commit leaves nothing visible; outage after commit never republishes | D3 | `BP-BLUEPRINT-0568-001` | `BP-BLUEPRINT-0568-AC-001` | `JEST-CASE backend/src/exams/exam-timetable-slots.service.spec.ts::BPB-TERTIARY-EXAMINATION domain BP-BLUEPRINT-0568-AC-001 Rollback before commit leaves nothing visible; outage after commit never republishes` | new |
| Fresh rollback-and-outage check on the immutable publication (second proof) | D3 | `BP-BLUEPRINT-0568-001` | `BP-BLUEPRINT-0568-FRESH019-AC-001` | `JEST-CASE backend/src/exams/exam-timetable-slots.service.spec.ts::BPB-TERTIARY-EXAMINATION domain BP-BLUEPRINT-0568-FRESH019-AC-001 Fresh rollback-and-outage check on the immutable publication (second proof)` | new |
| Exam card requires current approval; arrangements request is not approval; waiver registers without settlement | D3 | `BP-BLUEPRINT-0569-001` | `BP-BLUEPRINT-0569-AC-001` | `JEST-CASE backend/src/exams/exams-pdf.service.spec.ts::BPB-TERTIARY-EXAMINATION domain BP-BLUEPRINT-0569-AC-001 Exam card requires current approval; arrangements request is not approval; waiver registers without settlement` | new |
| Implicit debt bar or 75 percent threshold is denied; separately approved restrictions need notice and appeal | D3 | `BP-BLUEPRINT-0570-001` | `BP-BLUEPRINT-0570-AC-001` | `JEST-CASE backend/src/university/university-exams.service.spec.ts::BPB-TERTIARY-EXAMINATION domain BP-BLUEPRINT-0570-AC-001 Implicit debt bar or 75 percent threshold is denied; separately approved restrictions need notice and appeal` | new |
| Deterministic allocation proposal is not authority; plans publish only after human review | D3 | `BP-BLUEPRINT-0571-001` | `BP-BLUEPRINT-0571-AC-001` | `JEST-CASE backend/src/exams/exams-seating-plan.helper.spec.ts::BPB-TERTIARY-EXAMINATION domain BP-BLUEPRINT-0571-AC-001 Deterministic allocation proposal is not authority; plans publish only after human review` | new |
| Paper custody is not proof of digital assessment; each mode needs its own evidence | D3 | `BP-BLUEPRINT-0572-001` | `BP-BLUEPRINT-0572-AC-001` | `JEST-CASE backend/src/exams/exams.service.spec.ts::BPB-TERTIARY-EXAMINATION domain BP-BLUEPRINT-0572-AC-001 Paper custody is not proof of digital assessment; each mode needs its own evidence` | new |
| Unmoderated mark does not publish and no retake is scheduled automatically | D3 | `BP-BLUEPRINT-0573-001` | `BP-BLUEPRINT-0573-AC-001` | `JEST-CASE backend/src/exams/exams-completeness.service.spec.ts::BPB-TERTIARY-EXAMINATION domain BP-BLUEPRINT-0573-AC-001 Unmoderated mark does not publish and no retake is scheduled automatically` | new |
| Integrity suspicion is not a finding and incident evidence stays out of ordinary results | D3 | `BP-BLUEPRINT-0574-001` | `BP-BLUEPRINT-0574-AC-001` | `JEST-CASE backend/src/exams/exams.service.spec.ts::BPB-TERTIARY-EXAMINATION domain BP-BLUEPRINT-0574-AC-001 Integrity suspicion is not a finding and incident evidence stays out of ordinary results` | new |
| Invigilator receives only operational accommodation fields | D3 | `BP-BLUEPRINT-0575-001` | `BP-BLUEPRINT-0575-AC-001` | `JEST-CASE backend/src/university/university-exam-invigilators-read.service.spec.ts::BPB-TERTIARY-EXAMINATION domain BP-BLUEPRINT-0575-AC-001 Invigilator receives only operational accommodation fields` | new |
| Small-cohort grade distributions are suppressed consistently across report and export | D3 | `BP-BLUEPRINT-0576-001` | `BP-BLUEPRINT-0576-AC-001` | `JEST-CASE backend/src/exams/exams-reports.service.spec.ts::BPB-TERTIARY-EXAMINATION domain BP-BLUEPRINT-0576-AC-001 Small-cohort grade distributions are suppressed consistently across report and export` | new |
| Uncached first load offline and replay after revocation show explicit connected or denied paths | D3 | `BP-BLUEPRINT-0577-001` | `BP-BLUEPRINT-0577-AC-001` | `JEST-CASE backend/src/university/university-role-reachability.spec.ts::BPB-TERTIARY-EXAMINATION domain BP-BLUEPRINT-0577-AC-001 Uncached first load offline and replay after revocation show explicit connected or denied paths` | new |
| Concurrent adverse changes have exact expected refusals and recoveries | D3 | `BP-BLUEPRINT-0578-001` | `BP-BLUEPRINT-0578-AC-001` | `JEST-CASE backend/src/university/university-coverage-gaps.spec.ts::BPB-TERTIARY-EXAMINATION domain BP-BLUEPRINT-0578-AC-001 Concurrent adverse changes have exact expected refusals and recoveries` | new |
| Written exam approved; oral, digital or practical sitting stays gated | D4 | `BP-BLUEPRINT-0558-001` | `BP-BLUEPRINT-0558-AC-001` | `JEST-CASE backend/src/university/university-exams.controller.spec.ts::BPB-TERTIARY-EXAMINATION surface BP-BLUEPRINT-0558-AC-001 Written exam approved; oral, digital or practical sitting stays gated` | new |
| Tenant-only foreign keys or created_at as a deadline are rejected in review | D4 | `BP-BLUEPRINT-0559-001` | `BP-BLUEPRINT-0559-AC-001` | `JEST-CASE backend/src/university/university-exams.controller.spec.ts::BPB-TERTIARY-EXAMINATION surface BP-BLUEPRINT-0559-AC-001 Tenant-only foreign keys or created_at as a deadline are rejected in review` | new |
| Registration at, before and after window boundaries follows the explicit policy | D4 | `BP-BLUEPRINT-0560-001` | `BP-BLUEPRINT-0560-AC-001` | `JEST-CASE backend/src/university/university-exams.controller.spec.ts::BPB-TERTIARY-EXAMINATION surface BP-BLUEPRINT-0560-AC-001 Registration at, before and after window boundaries follows the explicit policy` | new |
| Payment flag or diagnosis cannot be attached to a registration | D4 | `BP-BLUEPRINT-0561-001` | `BP-BLUEPRINT-0561-AC-001` | `JEST-CASE backend/src/university/university-exams.controller.spec.ts::BPB-TERTIARY-EXAMINATION surface BP-BLUEPRINT-0561-AC-001 Payment flag or diagnosis cannot be attached to a registration` | new |
| Repeated attempt request deduplicates the original while an authorised supplementary attempt is preserved | D4 | `BP-BLUEPRINT-0562-001` | `BP-BLUEPRINT-0562-AC-001` | `JEST-CASE backend/src/university/university-exams.controller.spec.ts::BPB-TERTIARY-EXAMINATION surface BP-BLUEPRINT-0562-AC-001 Repeated attempt request deduplicates the original while an authorised supplementary attempt is preserved` | new |
| Mismatched offering scope or interval is rejected before publication; later reference changes revalidate | D4 | `BP-BLUEPRINT-0563-001` | `BP-BLUEPRINT-0563-AC-001` | `JEST-CASE backend/src/exams/dto/exams.dto.spec.ts::BPB-TERTIARY-EXAMINATION surface BP-BLUEPRINT-0563-AC-001 Mismatched offering scope or interval is rejected before publication; later reference changes revalidate` | new |
| Two legitimate components publish; an accidental replay is deduplicated | D4 | `BP-BLUEPRINT-0564-001` | `BP-BLUEPRINT-0564-AC-001` | `JEST-CASE backend/src/university/university-exams.service.spec.ts::BPB-TERTIARY-EXAMINATION surface BP-BLUEPRINT-0564-AC-001 Two legitimate components publish; an accidental replay is deduplicated` | new |
| Venue without current safety and accessibility approval is unschedulable | D4 | `BP-BLUEPRINT-0565-001` | `BP-BLUEPRINT-0565-AC-001` | `JEST-CASE backend/src/university/university-exams.controller.spec.ts::BPB-TERTIARY-EXAMINATION surface BP-BLUEPRINT-0565-AC-001 Venue without current safety and accessibility approval is unschedulable` | new |
| Racing seat allocation with matching counts cannot duplicate or over-seat | D4 | `BP-BLUEPRINT-0566-001` | `BP-BLUEPRINT-0566-AC-001` | `JEST-CASE backend/src/exams/exams.service.spec.ts::BPB-TERTIARY-EXAMINATION surface BP-BLUEPRINT-0566-AC-001 Racing seat allocation with matching counts cannot duplicate or over-seat` | new |
| Invigilator replacement follows the lifecycle with expired authority refused | D4 | `BP-BLUEPRINT-0567-001` | `BP-BLUEPRINT-0567-AC-001` | `JEST-CASE backend/src/university/university-exam-venues.service.spec.ts::BPB-TERTIARY-EXAMINATION surface BP-BLUEPRINT-0567-AC-001 Invigilator replacement follows the lifecycle with expired authority refused` | new |
| Rollback before commit leaves nothing visible; outage after commit never republishes | D4 | `BP-BLUEPRINT-0568-001` | `BP-BLUEPRINT-0568-AC-001` | `JEST-CASE backend/src/exams/exam-timetable-slots.controller.spec.ts::BPB-TERTIARY-EXAMINATION surface BP-BLUEPRINT-0568-AC-001 Rollback before commit leaves nothing visible; outage after commit never republishes` | new |
| Fresh rollback-and-outage check on the immutable publication (second proof) | D4 | `BP-BLUEPRINT-0568-001` | `BP-BLUEPRINT-0568-FRESH019-AC-001` | `JEST-CASE backend/src/exams/exam-timetable-slots.controller.spec.ts::BPB-TERTIARY-EXAMINATION surface BP-BLUEPRINT-0568-FRESH019-AC-001 Fresh rollback-and-outage check on the immutable publication (second proof)` | new |
| Exam card requires current approval; arrangements request is not approval; waiver registers without settlement | D4 | `BP-BLUEPRINT-0569-001` | `BP-BLUEPRINT-0569-AC-001` | `JEST-CASE backend/src/exams/exams.controller.spec.ts::BPB-TERTIARY-EXAMINATION surface BP-BLUEPRINT-0569-AC-001 Exam card requires current approval; arrangements request is not approval; waiver registers without settlement` | new |
| Implicit debt bar or 75 percent threshold is denied; separately approved restrictions need notice and appeal | D4 | `BP-BLUEPRINT-0570-001` | `BP-BLUEPRINT-0570-AC-001` | `JEST-CASE backend/src/university/university-exams.controller.spec.ts::BPB-TERTIARY-EXAMINATION surface BP-BLUEPRINT-0570-AC-001 Implicit debt bar or 75 percent threshold is denied; separately approved restrictions need notice and appeal` | new |
| Deterministic allocation proposal is not authority; plans publish only after human review | D4 | `BP-BLUEPRINT-0571-001` | `BP-BLUEPRINT-0571-AC-001` | `JEST-CASE backend/src/exams/exams.controller.spec.ts::BPB-TERTIARY-EXAMINATION surface BP-BLUEPRINT-0571-AC-001 Deterministic allocation proposal is not authority; plans publish only after human review` | new |
| Paper custody is not proof of digital assessment; each mode needs its own evidence | D4 | `BP-BLUEPRINT-0572-001` | `BP-BLUEPRINT-0572-AC-001` | `JEST-CASE backend/src/exams/exams.controller.spec.ts::BPB-TERTIARY-EXAMINATION surface BP-BLUEPRINT-0572-AC-001 Paper custody is not proof of digital assessment; each mode needs its own evidence` | new |
| Unmoderated mark does not publish and no retake is scheduled automatically | D4 | `BP-BLUEPRINT-0573-001` | `BP-BLUEPRINT-0573-AC-001` | `JEST-CASE backend/src/exams/exams.controller.spec.ts::BPB-TERTIARY-EXAMINATION surface BP-BLUEPRINT-0573-AC-001 Unmoderated mark does not publish and no retake is scheduled automatically` | new |
| Integrity suspicion is not a finding and incident evidence stays out of ordinary results | D4 | `BP-BLUEPRINT-0574-001` | `BP-BLUEPRINT-0574-AC-001` | `JEST-CASE backend/src/exams/exams.controller.spec.ts::BPB-TERTIARY-EXAMINATION surface BP-BLUEPRINT-0574-AC-001 Integrity suspicion is not a finding and incident evidence stays out of ordinary results` | new |
| Invigilator receives only operational accommodation fields | D4 | `BP-BLUEPRINT-0575-001` | `BP-BLUEPRINT-0575-AC-001` | `JEST-CASE backend/src/university/university-exam-invigilators-read.controller.spec.ts::BPB-TERTIARY-EXAMINATION surface BP-BLUEPRINT-0575-AC-001 Invigilator receives only operational accommodation fields` | new |
| Small-cohort grade distributions are suppressed consistently across report and export | D4 | `BP-BLUEPRINT-0576-001` | `BP-BLUEPRINT-0576-AC-001` | `JEST-CASE backend/src/exams/exams.controller.spec.ts::BPB-TERTIARY-EXAMINATION surface BP-BLUEPRINT-0576-AC-001 Small-cohort grade distributions are suppressed consistently across report and export` | new |
| Uncached first load offline and replay after revocation show explicit connected or denied paths | D4 | `BP-BLUEPRINT-0577-001` | `BP-BLUEPRINT-0577-AC-001` | `JEST-CASE backend/src/university/university.controller.spec.ts::BPB-TERTIARY-EXAMINATION surface BP-BLUEPRINT-0577-AC-001 Uncached first load offline and replay after revocation show explicit connected or denied paths` | new |
| Concurrent adverse changes have exact expected refusals and recoveries | D4 | `BP-BLUEPRINT-0578-001` | `BP-BLUEPRINT-0578-AC-001` | `JEST-CASE backend/src/university/university-authorization-context.helper.spec.ts::BPB-TERTIARY-EXAMINATION surface BP-BLUEPRINT-0578-AC-001 Concurrent adverse changes have exact expected refusals and recoveries` | new |
| Written exam approved; oral, digital or practical sitting stays gated | D5 | `BP-BLUEPRINT-0558-001` | `BP-BLUEPRINT-0558-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-examination-acceptance.spec.ts::BPB-TERTIARY-EXAMINATION acceptance BP-BLUEPRINT-0558-AC-001 Written exam approved; oral, digital or practical sitting stays gated` | new |
| Tenant-only foreign keys or created_at as a deadline are rejected in review | D5 | `BP-BLUEPRINT-0559-001` | `BP-BLUEPRINT-0559-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-examination-acceptance.spec.ts::BPB-TERTIARY-EXAMINATION acceptance BP-BLUEPRINT-0559-AC-001 Tenant-only foreign keys or created_at as a deadline are rejected in review` | new |
| Registration at, before and after window boundaries follows the explicit policy | D5 | `BP-BLUEPRINT-0560-001` | `BP-BLUEPRINT-0560-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-examination-acceptance.spec.ts::BPB-TERTIARY-EXAMINATION acceptance BP-BLUEPRINT-0560-AC-001 Registration at, before and after window boundaries follows the explicit policy` | new |
| Payment flag or diagnosis cannot be attached to a registration | D5 | `BP-BLUEPRINT-0561-001` | `BP-BLUEPRINT-0561-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-examination-acceptance.spec.ts::BPB-TERTIARY-EXAMINATION acceptance BP-BLUEPRINT-0561-AC-001 Payment flag or diagnosis cannot be attached to a registration` | new |
| Repeated attempt request deduplicates the original while an authorised supplementary attempt is preserved | D5 | `BP-BLUEPRINT-0562-001` | `BP-BLUEPRINT-0562-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-examination-acceptance.spec.ts::BPB-TERTIARY-EXAMINATION acceptance BP-BLUEPRINT-0562-AC-001 Repeated attempt request deduplicates the original while an authorised supplementary attempt is preserved` | new |
| Mismatched offering scope or interval is rejected before publication; later reference changes revalidate | D5 | `BP-BLUEPRINT-0563-001` | `BP-BLUEPRINT-0563-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-examination-acceptance.spec.ts::BPB-TERTIARY-EXAMINATION acceptance BP-BLUEPRINT-0563-AC-001 Mismatched offering scope or interval is rejected before publication; later reference changes revalidate` | new |
| Two legitimate components publish; an accidental replay is deduplicated | D5 | `BP-BLUEPRINT-0564-001` | `BP-BLUEPRINT-0564-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-examination-acceptance.spec.ts::BPB-TERTIARY-EXAMINATION acceptance BP-BLUEPRINT-0564-AC-001 Two legitimate components publish; an accidental replay is deduplicated` | new |
| Venue without current safety and accessibility approval is unschedulable | D5 | `BP-BLUEPRINT-0565-001` | `BP-BLUEPRINT-0565-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-examination-acceptance.spec.ts::BPB-TERTIARY-EXAMINATION acceptance BP-BLUEPRINT-0565-AC-001 Venue without current safety and accessibility approval is unschedulable` | new |
| Racing seat allocation with matching counts cannot duplicate or over-seat | D5 | `BP-BLUEPRINT-0566-001` | `BP-BLUEPRINT-0566-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-examination-acceptance.spec.ts::BPB-TERTIARY-EXAMINATION acceptance BP-BLUEPRINT-0566-AC-001 Racing seat allocation with matching counts cannot duplicate or over-seat` | new |
| Invigilator replacement follows the lifecycle with expired authority refused | D5 | `BP-BLUEPRINT-0567-001` | `BP-BLUEPRINT-0567-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-examination-acceptance.spec.ts::BPB-TERTIARY-EXAMINATION acceptance BP-BLUEPRINT-0567-AC-001 Invigilator replacement follows the lifecycle with expired authority refused` | new |
| Rollback before commit leaves nothing visible; outage after commit never republishes | D5 | `BP-BLUEPRINT-0568-001` | `BP-BLUEPRINT-0568-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-examination-acceptance.spec.ts::BPB-TERTIARY-EXAMINATION acceptance BP-BLUEPRINT-0568-AC-001 Rollback before commit leaves nothing visible; outage after commit never republishes` | new |
| Fresh rollback-and-outage check on the immutable publication (second proof) | D5 | `BP-BLUEPRINT-0568-001` | `BP-BLUEPRINT-0568-FRESH019-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-examination-acceptance.spec.ts::BPB-TERTIARY-EXAMINATION acceptance BP-BLUEPRINT-0568-FRESH019-AC-001 Fresh rollback-and-outage check on the immutable publication (second proof)` | new |
| Exam card requires current approval; arrangements request is not approval; waiver registers without settlement | D5 | `BP-BLUEPRINT-0569-001` | `BP-BLUEPRINT-0569-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-examination-acceptance.spec.ts::BPB-TERTIARY-EXAMINATION acceptance BP-BLUEPRINT-0569-AC-001 Exam card requires current approval; arrangements request is not approval; waiver registers without settlement` | new |
| Implicit debt bar or 75 percent threshold is denied; separately approved restrictions need notice and appeal | D5 | `BP-BLUEPRINT-0570-001` | `BP-BLUEPRINT-0570-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-examination-acceptance.spec.ts::BPB-TERTIARY-EXAMINATION acceptance BP-BLUEPRINT-0570-AC-001 Implicit debt bar or 75 percent threshold is denied; separately approved restrictions need notice and appeal` | new |
| Deterministic allocation proposal is not authority; plans publish only after human review | D5 | `BP-BLUEPRINT-0571-001` | `BP-BLUEPRINT-0571-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-examination-acceptance.spec.ts::BPB-TERTIARY-EXAMINATION acceptance BP-BLUEPRINT-0571-AC-001 Deterministic allocation proposal is not authority; plans publish only after human review` | new |
| Paper custody is not proof of digital assessment; each mode needs its own evidence | D5 | `BP-BLUEPRINT-0572-001` | `BP-BLUEPRINT-0572-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-examination-acceptance.spec.ts::BPB-TERTIARY-EXAMINATION acceptance BP-BLUEPRINT-0572-AC-001 Paper custody is not proof of digital assessment; each mode needs its own evidence` | new |
| Unmoderated mark does not publish and no retake is scheduled automatically | D5 | `BP-BLUEPRINT-0573-001` | `BP-BLUEPRINT-0573-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-examination-acceptance.spec.ts::BPB-TERTIARY-EXAMINATION acceptance BP-BLUEPRINT-0573-AC-001 Unmoderated mark does not publish and no retake is scheduled automatically` | new |
| Integrity suspicion is not a finding and incident evidence stays out of ordinary results | D5 | `BP-BLUEPRINT-0574-001` | `BP-BLUEPRINT-0574-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-examination-acceptance.spec.ts::BPB-TERTIARY-EXAMINATION acceptance BP-BLUEPRINT-0574-AC-001 Integrity suspicion is not a finding and incident evidence stays out of ordinary results` | new |
| Invigilator receives only operational accommodation fields | D5 | `BP-BLUEPRINT-0575-001` | `BP-BLUEPRINT-0575-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-examination-acceptance.spec.ts::BPB-TERTIARY-EXAMINATION acceptance BP-BLUEPRINT-0575-AC-001 Invigilator receives only operational accommodation fields` | new |
| Small-cohort grade distributions are suppressed consistently across report and export | D5 | `BP-BLUEPRINT-0576-001` | `BP-BLUEPRINT-0576-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-examination-acceptance.spec.ts::BPB-TERTIARY-EXAMINATION acceptance BP-BLUEPRINT-0576-AC-001 Small-cohort grade distributions are suppressed consistently across report and export` | new |
| Uncached first load offline and replay after revocation show explicit connected or denied paths | D5 | `BP-BLUEPRINT-0577-001` | `BP-BLUEPRINT-0577-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-examination-acceptance.spec.ts::BPB-TERTIARY-EXAMINATION acceptance BP-BLUEPRINT-0577-AC-001 Uncached first load offline and replay after revocation show explicit connected or denied paths` | new |
| Concurrent adverse changes have exact expected refusals and recoveries | D5 | `BP-BLUEPRINT-0578-001` | `BP-BLUEPRINT-0578-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-examination-acceptance.spec.ts::BPB-TERTIARY-EXAMINATION acceptance BP-BLUEPRINT-0578-AC-001 Concurrent adverse changes have exact expected refusals and recoveries` | new |

**Adjacent existing tests (regression guards that must stay green; not anchors, because none proves its full AC):**

- D3 `BP-BLUEPRINT-0560-AC-001`: `JEST-CASE backend/src/university/university-exams.service.spec.ts::UniversityExamsService createPeriod R86: throws BadRequest when end_date is before start_date (no create)`
- D3 `BP-BLUEPRINT-0562-AC-001`: `JEST-CASE backend/src/university/university-exams.service.spec.ts::UniversityExamsService createRegistration rejects a duplicate registration`
- D3 `BP-BLUEPRINT-0563-AC-001`: `JEST-CASE backend/src/university/university-exams.service.spec.ts::UniversityExamsService createTimetableEntry R86: throws BadRequest when end_time is not after start_time (no create)`
- D3 `BP-BLUEPRINT-0564-AC-001`: `JEST-CASE backend/src/university/university-exams.service.spec.ts::UniversityExamsService createTimetableEntry R122: returns the database winner after a natural-key race`
- D3 `BP-BLUEPRINT-0566-AC-001`: `JEST-CASE backend/src/exams/exams.service.spec.ts::ExamsService exam FK-on-create tenant guard (R12) generateSeating R64: rejects when the seating grid is smaller than the cohort`
- D3 `BP-BLUEPRINT-0567-AC-001`: `JEST-CASE backend/src/university/university-exam-venues.service.spec.ts::UniversityExamVenuesService assignInvigilator rejects a duplicate assignment`
- D4 `BP-BLUEPRINT-0563-AC-001`: `JEST-CASE backend/src/exams/dto/exams.dto.spec.ts::CreateExamTimetableEntryDto — time bounds rejects an out-of-range start_time (25:99)`
- D4 `BP-BLUEPRINT-0564-AC-001`: `JEST-CASE backend/src/university/university-exams.service.spec.ts::UniversityExamsService createTimetableEntry does not disguise a unique error when the winning row is unavailable`
- D4 `BP-BLUEPRINT-0566-AC-001`: `JEST-CASE backend/src/exams/exams.service.spec.ts::ExamsService exam FK-on-create tenant guard (R12) generateSeating rejects when declared room capacity is smaller than its grid`
- D4 `BP-BLUEPRINT-0567-AC-001`: `JEST-CASE backend/src/university/university-exam-venues.service.spec.ts::UniversityExamVenuesService assignInvigilator maps a P2002 race on create to the same Conflict (owner-gated index)`

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement Feature 87 (BPB-TERTIARY-EXAMINATION) from @features/feature-87-tertiary-examination.md on branch `feature/87-tertiary-examination` (start from current `dev`; short-lived feature branch; PR to `dev` only).

Read first: CLAUDE.md, docs/architecture/MASTERPIECE_WORKFLOW.md, docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md (clauses cited above), docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md and this file's Release Status section.

Layer order (graph packages): D1 specification trace -> D2 pure policy helper + its spec -> D3 backend operations, DTOs (class-validator), Swagger, migrations, generated-contract refresh -> D4 portal / native surfaces and controller contract tests -> D5 acceptance spec that exercises every scenario end to end.
Map every Gherkin scenario to its anchors in the Test Coverage Map and the machine-readable twin features/anchors/BPB-TERTIARY-EXAMINATION.json; every anchor must exist under exactly that file and full name. Write each test first, watch it fail, then implement.
Edit only the files declared in the task write_paths. Never hand-edit generated files or supabase/config.toml. Route all business data through NestJS; predicate tenant, school and resource scope explicitly on every Prisma query (service_role bypasses RLS). Keep god-file caps (services 200 lines, controllers 150).
Verification: check `docker info`, then `node scripts/canonical-backend-verification.mjs run` followed immediately by `check`; run `bash scripts/ci-local-gates.sh`; prove each new guard with a mutation (revert, fail, restore, pass).
If routes, payloads, schema or product rules change, update the OpenAPI export, docs/architecture references and the living reference in the same PR.
Complete the Definition of Done. Do not implement behaviour that is not in this spec; where this spec says OPEN, stop at the decision id and ask the owner.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-TERTIARY-EXAMINATION.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPB-TERTIARY-EXAMINATION`: `backend/src/university/tertiary-examination.controller.ts`, `backend/src/university/tertiary-examination.helper.ts`, `backend/src/university/dto/tertiary-examination.dto.ts`

---

## Definition of Done

- [ ] every anchor in the Test Coverage Map implemented and passing in its canonical check (`CANONICAL-SPECIFICATION-V1` for D1, `CANONICAL-BACKEND-V1` for D2/D4/D5, `CANONICAL-MULTISURFACE-V1` for D3)
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated through the pinned scripts (`cd backend && npm run swagger:export`), whole diff reviewed
- [ ] isolation / authorization negative tests pass (wrong tenant, wrong school leaf, wrong resource, stale role rank, revoked grant)
- [ ] UX states + accessibility verified (loading, empty, error, denied, conflict, offline/online-only); docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated; no claim beyond the Release Status section
- [ ] every new exam table carries `tenant_id` and the ADR-006 leaf `organization_id` with composite same-leaf keys (no `school_id`-only or tenant-only table)
- [ ] write-path reconciliation recorded in the task catalogue before D3 starts

---

## Out of Scope

- Course registration, add/drop/swap, capacity and timetable for teaching (feature 88).
- Attendance capture and attendance eligibility decisions (features 85 and 86); this feature only consumes the explicit eligibility decision.
- Admission, progression, award, graduation and certificates (feature 84).
- Transcript and GPA computation and issuance (transcript and academic-record lanes).
- Fee invoicing, payment settlement and clearance decisions (finance lanes).
- School-level (primary or secondary) exams, report cards and the existing `exams` seating generator behaviour (school exam lanes).
- Remote proctoring tools, digital exam delivery platforms and lockdown browsers (separate future provider decisions).
- Telemetry and analytics beyond the disclosure rule (feature 83).

---

## Release Status

| Item | Status in FIRST_SCHOOL_PORTAL_V1 |
|------|----------------------------------|
| All 22 ac_map entries (21 requirements) | `FULL_SCOPE_PROPOSAL_UNAPPROVED`; **disabled**: the profile excludes tertiary institutions (LB-04 Option A) and enables no examination row. |
| School neighbours | `BP-ASSESSMENT-*`, `BP-GRADE-*` (list A/B for the school); grade moderation only if the school's policy names an exam officer (list B). The school `exams` module is not part of this feature. |
| Legacy routes | `university/exams/*` stay unreachable until superseded; knowing a URL does not bypass (`BP-RELEASE-AC-001`). |
| Waiting on owners | Tertiary institution-type decision (LB-04 reversal), grading and moderation policy, accommodation and integrity legal matrix, exam-mode priorities. |
| Post-launch | Entire lane. |

Allowed claim: none.

**Activation blockers from the register (generated).** 21 of the 21 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

**Guiding question:** if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? The answer below is conditional on the owner actions named in Release Status; nothing here may be called FIXED-NOT-LIVE without a named owner action.

### 1. Specification integrity

**Objective evidence that this spec is the correct, current, complete-enough expression of the intended outcome:**
- The 22 ac_map entries (21 requirements) were read verbatim from `PRODUCT_SPEC.md`; BLUEPRINT.md spans 4940 to 5249 are `ACCEPTED`; PLAN criteria SOURCE-BP-CAND-0558 to -0578 supply signals and recovery.
- The live `university_exam_*` schema and routes and the school `exams` module were read to record concrete gaps (tenant-only keys, date/time columns, registration default status, no seat reservations or evidence, replace-on-regenerate seating).
- Honest limit: no approved tertiary profile, grading policy or accommodation matrix exists; no independent review has occurred.

**Falsifiers - evidence that would prove this specification wrong:**
- A pilot institution demands automatic bars from attendance or debt: it must arrive as an approved policy with notice and appeal, or the FR set conflicts with the regulation.
- Peak registration load exceeds the queueing design on the target hosting: availability budget or architecture needs revision.
- Pseudonymous marking is impractical for oral or practical modes: the mode policy must define an alternative identity-protection control.
- Cached exam views are required for connectivity reasons beyond the stated windows: the offline boundary and its typed operations need an independent proof.
- A regulator requires accommodation basis visibility to a wider group: the operational-only partition needs a reviewed exception.

### 2. Implementation conformance

Traceability chain (requirement -> AC -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control):

| Requirement and AC | Decision | Implementation boundary | Independent evidence | Production signal | Recovery control |
|---|---|---|---|---|---|
| `0558-001`, `0559-001`, `0560-001` | LB-04 (disabled); reconciliation decision (open) | D2 scope and window functions; university exam services | schema-gate and window-matrix cases | `exam_registration_conflict` | Disable only operations lacking the policy |
| `0561-001`, `0562-001`, `0569-001`, `0570-001` | LB-07 pattern; finance clearance | registration service, slip service | state-machine and slip cases | `exam_registrations_total{state}` | Linked correction; supersede |
| `0563-001`, `0564-001`, `0565-001`, `0568-001` | timetable lane | timetable and venue services; atomic publication | scheduling and rollback cases | `exam_publication_rollbacks_total` | Republish after rollback |
| `0566-001`, `0567-001`, `0571-001` | seat policy (to be supplied) | seat reservation and invigilation services | 200-way concurrency cases | `seat_capacity_failure` | Replace; re-reserve |
| `0572-001`, `0573-001`, `0574-001`, `0575-001` | grading/moderation/legal policies (to be supplied) | custody, results and accommodation projection | custody-gap and field-allowlist cases | `script_custody_gap`, `accommodation_disclosure_denied` | Reconcile; supersede result |
| `0576-001`, `0577-001`, `0578-001` | disclosure rule (feature 83); offline boundary | reports; cached view manifest; adverse suite | suppression and revocation cases | `report_suppressions_total` | Refresh, purge, reconcile |

**Detect:** the plan signals exam_registration_conflict, seat_capacity_failure, script_custody_gap and accommodation_disclosure_denied plus the metrics above.

**Contain:** per-mode and per-operation manifest rows, publication kill switch, emergency-disable key; stop publication or sitting operations with unsafe resources.

**Reverse:** Vercel rollback; republish via a new immutable version; issue authorised replacement, deferral or corrected-result decisions; retain existing registrations and custody.

A disabled profile row, release guard or kill switch contains current risk but is not conformance evidence for the code behind it: dormant admitted code stays in audit scope until independently verified, removed from the artifact or placed out of scope by an authorised disposition (current-impact versus activation reachability).

### 3. Completion path

| State | What makes it true for this feature |
|---|---|
| IMPLEMENTED | All 110 anchors exist in declared files; migrations and D2 helper in code. |
| VERIFIED | Canonical backend battery green with mutation proofs; concurrency tests on real PostgreSQL. |
| CODE-CONVERGED | Zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H across the exam paths. |
| RELEASE-READY | Only if a tertiary profile exists: approved grading and moderation policy, accommodation and integrity matrix, load and device measurements, exam-day runbook rehearsal. |
| PRODUCTION-COMPLETE | Not applicable until enabled and observed through at least one exam period; nothing in FIRST_SCHOOL_PORTAL_V1 depends on it. |

**Owned follow-ups:**
- Engineering: aggregate reconciliation decision before migrations; supersede tenant-only university exam tables.
- Owner and institution: grading, moderation, accommodation and integrity policies; exam-mode priorities.
- Counsel: legal matrix for accommodation and integrity data.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
