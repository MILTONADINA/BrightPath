# Feature: Tertiary Attendance Decisions, Eligibility, Notices and Exceptions

**Feature ID:** 86
**BrightPath feature:** BPB-TERTIARY-ATTENDANCE-DECISIONS
**Branch pattern:** `feature/86-tertiary-attendance-decisions`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Turn committed tertiary attendance into decisions only through approved, versioned, noticed and appealable policy: no percentage automatically bars, warns or ranks anyone; advisory notices follow current audience and disclosure authority; absence evidence stays partitioned from health data; late arrival, exceptions, SMS/USSD check-in and any capture method are separately configured and evidenced; and every boundary failure is verified before each operation is enabled.
**Graph tasks:** PRODUCT-D1-BPB-TERTIARY-ATTENDANCE-DECISIONS (spec) · PRODUCT-D2..D5-BPB-TERTIARY-ATTENDANCE-DECISIONS (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-31](feature-31-record-boundaries.md) `PRODUCT-D3-BPA-RECORD-BOUNDARIES` (before this feature's D4/D5); [feature-52](feature-52-api-cohort-export.md) `PRODUCT-D3-BPB-API-COHORT-EXPORT` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): Feature 85 (attendance capture) supplies committed attendance and denominators; feature 88 (registration) and feature 87 (examination) supply the exam and programme rules consumed by eligibility; feature 83 (telemetry) supplies the analytics and disclosure rules. Graph prerequisites below cover record boundaries and cohort export. Graph prerequisites (other feature lanes): `PRODUCT-D3-BPA-RECORD-BOUNDARIES`, `PRODUCT-D3-BPB-API-COHORT-EXPORT`.
**Related:** PRODUCT_SPEC `BP-BLUEPRINT-0530-001`, `0531-001`, `0532-001`, `0533-001`, `0538-001`, `0539-001`, `0540-001`, `0541-001`, `0542-001`, `0543-001`; BLUEPRINT.md section 19.5 (Attendance Percentage Calculation, Warnings and Enforcement, Special Considerations, Candidate Attendance Projections, Integration with Exam Registration, African Context, Acceptance and recovery boundary); INV-TRUTH-008, INV-TRUTH-013, INV-AUTHZ-021, INV-AUTHZ-023, INV-AUTHZ-025, INV-CONC-002, INV-TIME-006; owner decisions LB-04, LB-07-ATTENDANCE, LB-08; release profile FIRST_SCHOOL_PORTAL_V1 sections 2 and 3

---

## User Stories

### US-86.1: A percentage creates no eligibility, warning or bar by itself
**As a** academic administrator  
**I want to** eligibility and warnings to be distinct policy-driven decisions over the versioned attendance projection with notice, evidence, override and appeal  
**So that** a low percentage never silently blocks a learner

**Priority:** P1  
**Independent test:** Compute a low percentage with no decision contract: nothing is created. With an approved rule and complete evidence an authorised actor records one reasoned decision with notice and appeal; an override or correction creates a linked version  
**Acceptance scenarios:** see ### US-86.1 under Acceptance Criteria

### US-86.2: Advisory notices follow current audience, channel and disclosure authority
**As a** registrar issuing warnings  
**I want to** each enabled channel to enforce its threshold, localised wording, quiet-hours or emergency basis and recipient purpose  
**So that** a revoked guardian relationship, a missing channel authority or an unauthenticated message never leaks a sensitive percentage

**Priority:** P2  
**Independent test:** Queue a warning then revoke the guardian relationship; delivery denies and the undelivered notice never becomes an academic decision; a sensitive percentage in an unauthenticated message is refused  
**Acceptance scenarios:** see ### US-86.2 under Acceptance Criteria

### US-86.3: Absence excuses keep protected health evidence partitioned
**As a** lecturer  
**I want to** to see only the operational attendance decision for an approved absence  
**So that** clinical evidence stays with its authorised reviewer and corrections keep lineage

**Priority:** P2  
**Independent test:** Ask as an ordinary lecturer for an approved absence's medical attachment: only the operational outcome is returned; wrong-purpose access or a merely quarantined upload grants nothing  
**Acceptance scenarios:** see ### US-86.3 under Acceptance Criteria

### US-86.4: Late-arrival semantics come from the approved policy
**As a** academic administrator  
**I want to** grace interval, late state and any aggregate consequence defined only by the approved session policy  
**So that** no fifteen-minute default or three-lates-equals-absence rule ships

**Priority:** P2  
**Independent test:** Remove the grace and late policy from a profile: no default grace and no late-to-absence conversion appear anywhere  
**Acceptance scenarios:** see ### US-86.4 under Acceptance Criteria

### US-86.5: Engagement inference is separate, approved and contestable
**As a** learner support officer  
**I want to** any engagement risk indicator to rest on an approved analytics model, purpose and minimum cohort  
**So that** an indicator can prompt human review but never decide an academic consequence

**Priority:** P3  
**Independent test:** Derive engagement risk from attendance without an approved model: nothing is published. Under an approved explainable model only the minimum-cohort output appears; missing or bias-invalid evidence suppresses it  
**Acceptance scenarios:** see ### US-86.5 under Acceptance Criteria

PROVISIONAL — J147–J149, outside release scope:

- AC1: A school-named grant approver proposes a time-limited attendance grant for another school member and one section. A different named approver, not the recipient, approves; revocation ends capture immediately. School-named rule approvers draft and independently publish programme attendance rules (minimum share, counted statuses and excused treatment) and engagement definitions. Only the latest reviewed version may be published. Evaluations retain the applied version. The tertiary menu leads to each workflow; engagement shows only school aggregates, never learner rankings, and distinguishes missing measurements from zero.
- AC2: For each act and replay, check the acting school, live nomination and session assurance after the school grant lock at database time. Bind the intent to school, actor, act and content in that transaction. Refuse changed content, withdrawn authority and self-approval. Release a key only for a known no-effect refusal.

### US-86.6: Exam registration eligibility is a versioned reasoned decision
**As a** learner registering for an exam  
**I want to** my attendance-based eligibility to be an explicit state (eligible, ineligible, pending, under review, appealed, overridden) under the exact exam, programme and evidence version  
**So that** a raw percentage or stale client calculation never commits or blocks my registration

**Priority:** P1  
**Independent test:** Request exam registration with pending attendance evidence or an appeal; the matching decision state is retained. A programme that does not require attendance stays eligible on that dimension  
**Acceptance scenarios:** see ### US-86.6 under Acceptance Criteria

### US-86.7: Academic exceptions are bounded, reasoned, expiring and appealable
**As a** authorised exception approver  
**I want to** an exception to cover only an exact learner, exam and policy version with separation of duties  
**So that** an administrator title alone creates no authority and an expired or wrong-scope exception denies

**Priority:** P1  
**Independent test:** Use an admin title without the exception capability (denied); a valid override enforces reason, evidence, expiry and separation of duties; wrong scope, expiry or stale base denies  
**Acceptance scenarios:** see ### US-86.7 under Acceptance Criteria

### US-86.8: SMS and USSD check-in are distinct from native roster capture
**As a** feature-phone learner or lecturer  
**I want to** SMS, USSD and native capture to be separate operations with their own identity, replay, disclosure, provider and cost authority  
**So that** possession of a phone, SIM or code never equals presence

**Priority:** P3  
**Independent test:** Send a valid SMS code under a swapped SIM or account: provider or phone possession creates no presence and borrows no native roster authority  
**Acceptance scenarios:** see ### US-86.8 under Acceptance Criteria

### US-86.9: Capture-method harm is measured before activation
**As a** privacy and operations owner  
**I want to** biometric or other methods to be activated only with measured error, bias, coercion, accessible fallback, support, lifecycle, offline-trust, breach-recovery and cost evidence  
**So that** marketing claims and device presence never stand in for proof and the accessible non-biometric path always remains

**Priority:** P3  
**Independent test:** Attempt activation with missing or stale evidence: only that dependent method stays unavailable, the exact missing evidence is recorded and the accessible path is preserved  
**Acceptance scenarios:** see ### US-86.9 under Acceptance Criteria

### US-86.10: Registration, capacity, timetable and attendance boundary failures are verified before activation
**As a** release steward  
**I want to** stale-prerequisite, waitlist and capacity race, zero-denominator, duplicate offline roster and device-loss cases to pass before each operation is enabled  
**So that** no operation is enabled on a green rendering of a timetable, percentage or notification

**Priority:** P1  
**Independent test:** Run the named boundary cases; activation requires the expected authoritative result, safe signal, containment and recovery for each enabled operation  
**Acceptance scenarios:** see ### US-86.10 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (`BP-BLUEPRINT-0530-001`; atomic requirement; full-scope proposal, outside the pilot subset): No attendance percentage MAY automatically create exam eligibility, a warning or a bar. Eligibility and warnings are separate policy-driven decisions over the versioned attendance projection with notice, evidence, authorised override or correction and appeal. Given an approved rule and complete evidence, an authorised actor records one reasoned decision; an override or correction creates a linked version; stale authority or evidence denies and the previous decision stays attributable.
- **FR-002** (`BP-BLUEPRINT-0531-001`; control prerequisite; full-scope proposal, outside the pilot subset): An advisory attendance notice MAY be issued only from the versioned projection under an approved policy that defines threshold, audience, wording, localisation, channels, quiet-hours or emergency semantics and correction and appeal. In-app, email, SMS and guardian delivery are separate capabilities; tertiary enrolment MUST NOT imply a guardian relationship; a sensitive percentage MUST NOT appear in an unauthenticated message by default; missing delivery MUST NOT become an academic decision.
- **FR-003** (`BP-BLUEPRINT-0531-001`; control prerequisite; full-scope proposal, outside the pilot subset): Revoking a guardian relationship or preference after a warning is queued MUST deny delivery; missing channel or policy authority MUST deny dispatch; corrected attendance MUST produce an attributable corrected warning or withdrawal under the notice and appeal path without issuing another academic decision. The existing school behaviour of notifying every linked guardian on an absent mark is NOT inherited by tertiary.
- **FR-004** (`BP-BLUEPRINT-0532-001`; atomic requirement; full-scope proposal, outside the pilot subset): Minimum absence decisions MUST be separate from protected health evidence: reason categories, minimum evidence, sensitive-data partition, decision authority, accommodation, denominator effect and appeal are effective-dated policy; ordinary lecturers receive only the operational outcome; a merely quarantined upload grants neither clinical nor attendance authority; approval and correction retain lineage and never rewrite the original session event.
- **FR-005** (`BP-BLUEPRINT-0533-001`; control prerequisite; full-scope proposal, outside the pilot subset): Grace interval, late state and any aggregate consequence MUST come only from the approved session and policy version. Removing the policy MUST remove any grace and late conversion; no fifteen-minute default or three-lates-equals-absence transformation may exist in code or configuration.
- **FR-006** (`BP-BLUEPRINT-0538-001`; control prerequisite; full-scope proposal, outside the pilot subset): Engagement inference is a separate product-analytics or model candidate, not an attendance report. It requires an approved event inventory, purpose, completeness limits, contestability and minimum-cohort controls; without approval no inference or high-impact label is published; under approval only the authorised minimum-cohort output with source completeness and contestable interpretation appears; missing, bias-invalid evidence or a withdrawn purpose suppresses the output and routes human review; the indicator MUST NOT decide an academic consequence.
- **FR-007** (`BP-BLUEPRINT-0539-001`; atomic requirement; full-scope proposal, outside the pilot subset): Exam registration eligibility MUST be a versioned reasoned academic decision evaluated only if the approved policy makes attendance a prerequisite. States eligible, ineligible, pending, under review, appealed and overridden MUST be explicit under the exact exam, programme and evidence version; a programme that does not require attendance stays eligible on that dimension; an unresolved appeal or missing rule MUST NOT silently become ineligible; a raw percentage or stale client calculation MUST NOT commit or block registration.
- **FR-008** (`BP-BLUEPRINT-0540-001`; control prerequisite; full-scope proposal, outside the pilot subset): Only a separately configured capability MAY issue a bounded, reasoned, versioned academic exception for an exact learner, exam and policy version and effective scope; a title alone creates no authority; separation of duties, minimum evidence, expiry, notice and appeal and immutable audit are defined by the academic policy; wrong scope, expired authority or a stale base denies; correction or supersession retains lineage.
- **FR-009** (`BP-BLUEPRINT-0541-001`; atomic requirement; full-scope proposal, outside the pilot subset): SMS attendance, USSD attendance and native roster capture MUST be distinct operations. Native offline roster capture uses the typed bounded sync contract with current assignment and roster revalidation; SMS and USSD have separate identity, replay, disclosure, SIM-swap, provider, account and cost authority; possession of a code or phone is not presence; wrong identity, replay, revoked disclosure or missing provider or cost authority denies the feature-phone effect.
- **FR-010** (`BP-BLUEPRINT-0542-001`; control prerequisite; full-scope proposal, outside the pilot subset): Activation of a capture method (including biometric) MUST be preceded by dated selected-cohort prevalence and coercion evidence, measured false accept and reject, demographic bias, an accessible fallback, hardware lifecycle and support, offline trust, breach recovery and total cost; provider marketing and device presence are not proof; missing or stale evidence keeps only that dependent method unavailable, records the exact missing evidence and preserves the approved accessible non-biometric path; no necessity or proxy-reduction claim is made without measurement.
- **FR-011** (`BP-BLUEPRINT-0543-001`; control prerequisite; full-scope proposal, outside the pilot subset): Before any tertiary registration, capacity, timetable or attendance operation is enabled, independent evidence MUST cover wrong tenant, school, learner or offering; stale catalogue or policy; invalid prerequisite waiver or appeal authority; same key with different payload; last-seat and waitlist races; add, drop and swap interruption; room, staff and cohort reservation races; cancelled or corrected sessions during projection; zero or incomplete denominators; offline queue exhaustion, schema or key interruption and device loss; duplicate or conflicting roster replay; and provider or evidence outage. Each states the expected authoritative result or denial, safe signal, containment and recovery; a rendered timetable, percentage or notification is never conformance proof.

### Global acceptance contract (register cells, `BP-GLOBAL-AC-001`..`013`)

PRODUCT_SPEC section 6 makes each `BP-GLOBAL-AC-0NN` cell of `PRODUCT_REQUIREMENT_REGISTER.csv` binding per requirement: `APPLIES` (A) creates an evidence obligation that this feature MUST discharge for that requirement, and `PENDING` (P) blocks approval and activation of the named profile until a competent decision settles applicability. This file asserts no `N/A`; a bare "where applicable" is not traceability (`BP-GLOBAL-AC-013`). Cells are copied from the register and MUST be re-copied if the register changes through a governed rebind.

| Requirement | Kind | Profile | 001 | 002 | 003 | 004 | 005 | 006 | 007 | 008 | 009 | 010 | 011 | 012 | 013 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `BP-BLUEPRINT-0530-001` | atomic | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-BLUEPRINT-0531-001` | control | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-BLUEPRINT-0532-001` | atomic | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-BLUEPRINT-0533-001` | control | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-BLUEPRINT-0538-001` | control | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-BLUEPRINT-0539-001` | atomic | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-BLUEPRINT-0540-001` | control | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-BLUEPRINT-0541-001` | atomic | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-BLUEPRINT-0542-001` | control | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-BLUEPRINT-0543-001` | control | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |

Where each criterion is discharged in this file (the evidence for every A cell is the named section plus its Test Coverage Map anchors; a requirement is not VERIFIED while any of its A cells lacks evidence):

| Criterion | Discharged in |
|---|---|
| `BP-GLOBAL-AC-001` | API Requirements; Acceptance Criteria |
| `BP-GLOBAL-AC-002` | API Requirements (DTO validation, bounds); Security, Privacy & Offline |
| `BP-GLOBAL-AC-003` | Data Ownership & Isolation; Testing Strategy (security row) |
| `BP-GLOBAL-AC-004` | API Requirements (idempotency); Failure Modes & Recovery |
| `BP-GLOBAL-AC-005` | Security, Privacy & Offline (offline boundary); Screen Requirements |
| `BP-GLOBAL-AC-006` | Non-Functional Requirements (localisation); Data Model Requirements |
| `BP-GLOBAL-AC-007` | Security, Privacy & Offline; Compliance & Data Governance |
| `BP-GLOBAL-AC-008` | UX Content, Design System & Accessibility |
| `BP-GLOBAL-AC-009` | UX Content, Design System & Accessibility (localisation); Non-Functional Requirements |
| `BP-GLOBAL-AC-010` | Rollout, Migration & Feature Flags |
| `BP-GLOBAL-AC-011` | Observability & Operations |
| `BP-GLOBAL-AC-012` | Testing Strategy & Quality Gates (mutation proof) |
| `BP-GLOBAL-AC-013` | this table |

PENDING cells (`BP-GLOBAL-AC-001`, `BP-GLOBAL-AC-002`, `BP-GLOBAL-AC-003`, `BP-GLOBAL-AC-004`, `BP-GLOBAL-AC-005`, `BP-GLOBAL-AC-006`, `BP-GLOBAL-AC-007`, `BP-GLOBAL-AC-008`, `BP-GLOBAL-AC-009`, `BP-GLOBAL-AC-010`, `BP-GLOBAL-AC-011`, `BP-GLOBAL-AC-012`) are recorded as an OPEN item in Dependencies, Risks & Open Questions; no profile may activate an atomic requirement of this feature while one of its cells is PENDING, and a control prerequisite with a PENDING cell cannot be cited as satisfied by any dependent row being activated. PENDING never relaxes implementation: every section named above is still built and tested to its strictest reading, so the evidence exists when the cell is settled.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0530-001`, `BP-BLUEPRINT-0532-001`, `BP-BLUEPRINT-0539-001`, `BP-BLUEPRINT-0541-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-BLUEPRINT-0531-001`, `BP-BLUEPRINT-0533-001`, `BP-BLUEPRINT-0538-001`, `BP-BLUEPRINT-0540-001`, `BP-BLUEPRINT-0542-001`, `BP-BLUEPRINT-0543-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- Tertiary attendance decisions are outside FIRST_SCHOOL_PORTAL_V1 (LB-04 Option A). All ten requirements are `FULL_SCOPE_PROPOSAL_UNAPPROVED`; no availability claim is made.
- No guardian, learner or applicant logins exist in the first release; all warning, notice and appeal channels in this spec are specified for a later profile and stay disabled.
- An attendance threshold, grace interval, late conversion, exception rule or warning wording exists only if an approved academic policy supplies it; this spec never supplies one.
- The existing `attendance` and `analytics` modules are school code: they store `attendance_percentage` on the enrolment, notify linked guardians on an absent mark, and compute an at-risk indicator from grades and attendance for every active student. None of that is inherited by tertiary decisions; each is recorded as a gap.
- Committed attendance (feature 85) is the only input; signals and rendered percentages are never inputs.
- All decisions, notices and exceptions are online ceremonies; SMS/USSD are provider-mediated and disabled until each has a provider, account and cost decision.

## Edge Cases

- Attendance below an assumed threshold but no policy: no decision and no warning; a "policy missing" signal only.
- Percentage recomputed after a session correction: the earlier decision stays attributable; a corrected projection may prompt a linked correction.
- Denominator zero or incomplete: eligibility is undefined/pending, never fabricated as eligible or ineligible.
- Programme that does not require attendance: attendance dimension is eligible by definition and no evidence is evaluated.
- Appeal open when exam registration opens: the state is `appealed`; registration neither completes nor is denied until resolved by policy.
- Warning queued, learner later granted an excuse: the notice is withdrawn or corrected under the notice path.
- Guardian relationship exists in the school but not for the tertiary learner: no disclosure.
- Excuse requested with a medical attachment that fails the scan: the attachment is quarantined; no clinical authority; the operational decision follows the approved minimum evidence rule.
- Exception approver is also the requesting lecturer: separation of duties denies.
- Exception expires between two exam registrations: the later one is evaluated without it.
- SMS code arrives from a swapped SIM: the identity/account binding fails; no presence.
- Provider outage while sending a warning: the notice stays pending; the academic state is unchanged.
- Offline roster replay with a different payload under the same key: typed conflict; prior valid state retained.
- Engagement model withdrawn mid-term: outputs suppressed; human review route stays.

## Success Criteria

- **SC-001**: Every one of the 10 ac_map entries has a D1 requirement-trace case and a distinct case in each of D2, D3, D4 and D5 named in the Test Coverage Map.
- **SC-002**: No eligibility, warning or bar exists without a decision receipt in the mutation suite (percentage-only inputs create zero decisions).
- **SC-003**: No literal grace, late-conversion or attendance-threshold constant exists in code (static guard) and removing the policy removes behaviour in 100 percent of seeded cases.
- **SC-004**: No sensitive percentage appears in an unauthenticated message; a seeded canary percentage never leaves the authenticated channel.
- **SC-005**: Clinical evidence fields are absent from every lecturer-facing response in the field-allowlist test.
- **SC-006**: An exception without the exact capability, expiry, reason, evidence or separation of duties is refused in 100 percent of seeded cases.
- **SC-007**: Every boundary case named in FR-011 has a recorded authoritative result, safe signal, containment and recovery before its operation is enabled.
- **SC-008**: Engagement indicators never appear below the minimum cohort or without an approved model in the mutation suite.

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
| Decision authors | Only the capability holder for that exact learner, exam, programme and policy version; a department title is not enough. |
| Exception approvers | A separately configured capability; the requester can never approve their own request; scope, expiry and base version bind the approval. |
| Warning recipients | The learner, and any guardian only through an independent current guardian relationship and communication preference; never inferred from enrolment (INV-AUTHZ-021). |
| Health evidence | A separate sensitive partition with its own reviewer capability; lecturers never receive it. |
| Analytics | Engagement outputs honour minimum cohorts and one documented cohort per result (INV-TRUTH-008). |

---

## Key Entities

- **AttendanceProjection**: learner, offering/unit, numerator, denominator, source session versions, policy version, completeness flag, computed-at.
- **EligibilityDecision**: learner, exam/programme version, projection version, rule version, state (`ELIGIBLE`, `INELIGIBLE`, `PENDING`, `UNDER_REVIEW`, `APPEALED`, `OVERRIDDEN`), reason, decision-maker, notice reference, appeal window, supersedes.
- **AdvisoryNotice**: learner, projection version, channel, audience, wording key and locale, delivery state (`PENDING`, `DELIVERED`, `DENIED`, `WITHDRAWN`), correction link; never an academic decision.
- **AbsenceExcuse**: session, reason category, minimum evidence reference, decision (operational), health-evidence reference (restricted), denominator effect, lineage.
- **LatePolicy**: session policy version, grace interval, late state meaning, aggregate consequence; absent by default.
- **EngagementIndicator**: model version, purpose, inputs inventory, cohort size, completeness, contestation state.
- **AcademicException**: learner, exam, policy version, reason, evidence, approver, requester, expiry, notice, appeal, supersedes.
- **FeaturePhoneCheckIn**: channel (`SMS`, `USSD`), provider/account binding, identity binding, replay key; evidence only.
- **CaptureMethodActivationEvidence**: method, cohort evidence, error and bias measures, fallback, lifecycle, cost, expiry, status.
- **BoundaryCaseRecord**: operation, case name, expected authoritative result, safe signal, containment, recovery, evidence reference.

---

## API Requirements

Proposed operations, none in the FIRST_SCHOOL_PORTAL_V1 manifest.

| Operation | Method and path | Authorization predicate |
|-----------|-----------------|-------------------------|
| Read attendance projection | `GET /tertiary/attendance/projections` | Learner (self) or lecturer/registrar relationship; returns numerator, denominator, completeness and policy version, never an eligibility verdict; paginated (`limit <= 100`) |
| Record eligibility decision / override / correction | `POST /tertiary/attendance/eligibility-decisions` | Eligibility capability, approved rule version, `baseVersion`, reason, notice fields; links supersedes |
| Issue / withdraw advisory notice | `POST /tertiary/attendance/notices`, `/:id/withdrawal` | Notice capability + current audience + channel authority; delivery separate; sensitive content only on authenticated channels |
| Request / decide absence excuse | `POST /tertiary/attendance/excuses`, `/:id/decision` | Learner or representative request; decider capability; health evidence behind a separate capability |
| Configure late policy | `PUT /tertiary/attendance/policies/:sessionPolicyId/late` | Policy authority; versioned; absent means no late semantics |
| Read engagement indicator | `GET /tertiary/analytics/engagement` | Approved purpose and model; minimum cohort; contestable fields |
| Exam-registration eligibility check | consumed inside feature 87/88 registration, `GET /tertiary/exams/:id/eligibility` | Evaluates only a committed decision; `409` stale; never a percentage |
| Request / decide academic exception | `POST /tertiary/attendance/exceptions`, `/:id/decision` | Requester and approver distinct; exception capability; expiry required |
| SMS/USSD check-in | provider webhooks `POST /integrations/{provider}/attendance` | Provider authentication, account and cost authority, identity binding, replay key; evidence only |
| Method activation evidence | admin-only, release process | Evidence completeness check before the manifest row can be created |
| File / decide appeal | `POST /tertiary/attendance/appeals` (target: eligibility decision, excuse decision, exception decision or notice) and `POST /tertiary/attendance/appeals/:id/decision` | Learner or recorded representative files; the appeal reviewer holds the appeal capability and is neither the original decider nor conflicted; `intent_id`, `baseVersion`; an open appeal keeps the dependent exam-eligibility state `APPEALED`, never silently `INELIGIBLE` |
| Decision history | `GET /tertiary/attendance/eligibility-decisions/:id/history` | Decision-maker, appeal reviewer, learner (own) or audit capability; append-only chain with supersedes links; `limit <= 100` |
| Notice deliveries | `GET /tertiary/attendance/notices/:id/deliveries` | Notice capability; per-channel delivery state and denial reason code; no message body beyond the wording key |
| Restricted excuse evidence | `GET /tertiary/attendance/excuses/:id/evidence` | Health-evidence reviewer capability only; every read audited; any other caller gets `404` |

Errors: `POLICY_MISSING`, `PENDING_EVIDENCE`, `STATE_CONFLICT`, `IDEMPOTENCY_CONFLICT`, `NOT_AUTHORISED` (404/403 opacity), `EXCEPTION_EXPIRED`, `RELEASE.OPERATION.DISABLED`. All mutations are idempotent; lists paginate (`limit <= 100`); provider webhooks are throttled and authenticated; DTOs are validated.

**Policy functions (D2 helper, pure):** `percentageCreatesNothing(projection)`, `noticeAdmitted(notice, audience, channel)`, `excuseOutcomeVisibility(viewer, excuse)`, `lateStateFor(policy, arrival)`, `engagementPublishable(model, cohort)`, `examEligibilityState(decision, rule)`, `exceptionAdmissible(exception, approver, now)`, `featurePhonePresence(checkIn)`, `methodActivationBlockers(evidence)`, `boundaryCasesComplete(operation, cases)`.

**Rate-limit contract (SECURITY_SPEC 1.2; applies to every operation above).** Limits are keyed by the verified principal, `tenant_id` and `catalogue_operation_id` (anonymous or pre-principal routes by normalized trusted-proxy IP plus route), never by the caller-controlled `X-BrightPath-Surface` header. Counters are atomic and shared across Vercel instances; a counter-store failure fails closed with `503` and never resets a caller to zero. An exceeded limit answers `429` with `Retry-After` and the shared error envelope, and its body never reveals whether an account, case or resource exists. Numeric values stated in this file are provisional planning values; the enforced numbers are the ones LB-34 calibrates for a school behind one shared NAT and records in the release profile, and a load/abuse test MUST show legitimate catch-up succeeds while one actor cannot exhaust another actor's budget. Each `429` increments a per-operation counter (no identifiers in labels).

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI v7) staff screens under `/portal/tertiary/attendance/decisions` and native (Material 3) learner/lecturer views in a later profile. Release 1 enables neither.

| View | States and requirements |
|------|--------------------------|
| Attendance summary | Shows numerator and denominator with completeness ("12 of 14 sessions recorded"), never a bare percentage; zero denominator reads "Not yet measurable". |
| Decision form | Rule version, evidence list, reason (required), notice preview, appeal window; override requires a linked reason and expiry. |
| Notices | Per-channel preview with localised wording; delivery state separate from decision state; denied delivery shown with reason code and recovery. |
| Excuses | Learner request form with minimum reason; lecturer sees outcome only; reviewer sees restricted evidence. |
| Exception queue | Requester and approver shown separately; expiry countdown; separation-of-duties denial message in plain words. |
| Engagement | Hidden unless approved; shows source completeness and a "contest this" action. |
| Loading / empty / error / denied / offline | Skeleton, "No decisions yet", typed error with correlation id, non-disclosing denied page, online-only with a clear message. |
| Accessibility | WCAG 2.2 AA; status by text plus icon; plain-language notices at about grade 8; screen-reader friendly tables; large touch targets on native. |
| Low data | Summaries are small, paginated; no auto-refresh faster than 60 s. |

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Release 1 adds no table. Enabling the lane requires migrations in `supabase/migrations/` (reversible, RLS enabled, `tenant_id` AND `organization_id`, composite same-leaf keys):

| Table | Key rules |
|-------|-----------|
| `attendance_projections` | materialised or computed view with `numerator`, `denominator`, `is_complete`, `policy_version`; no stored eligibility |
| `attendance_eligibility_decisions` | append-only; `supersedes_id`; unique `(learner, exam_version, rule_version, base_version)` |
| `attendance_notices`, `attendance_notice_deliveries` | delivery state separate from notice; `withdrawn_at` |
| `attendance_excuses`, `attendance_excuse_evidence` | evidence table restricted by role; operational outcome in the main row |
| `attendance_late_policies` | absent row means no late semantics |
| `engagement_indicators` | model version, purpose, cohort size, contestation |
| `academic_exceptions` | `requested_by`, `approved_by` check `<>`; `expires_at NOT NULL`; `supersedes_id` |
| `attendance_decision_appeals` | `target_kind`, `target_id`, `filed_by`, `reviewer_id`, `outcome`, `reasons`, `base_version`; CHECK `reviewer_id` differs from the target's decider; append-only outcome versions |
| `feature_phone_checkins` | provider, account binding, replay key unique; evidence only |
| `capture_method_activation_evidence`, `boundary_case_records` | evidence references and expiry |

Constraints: no `attendance_percentage` column is a source of truth (the existing `course_enrollments.attendance_percentage` is deprecated and never read for decisions); `Decimal` serialises to a string; dates `timestamptz` for instants; separation-of-duties checks enforced in the database as well as the service.

---

## Security, Privacy & Offline

**Threats:** automatic sanction from a percentage; wrongful bar from stale or incomplete data; disclosure of sensitive attendance to unauthenticated channels or the wrong guardian; clinical evidence leakage; hard-coded grace and late conversions; authority creep through titles; collusive exceptions; SIM-swap or code-sharing for SMS/USSD; biometric function creep; engagement-score profiling; unverified activation.

**PII classes:** attendance state and times, eligibility decisions, health evidence (special category), phone numbers and SIM bindings, engagement indicators.

**Audit events:** projection read for decision, decision recorded/overridden/corrected, notice issued/withdrawn, delivery outcome, excuse requested/decided, evidence access, exception requested/approved/expired, SMS/USSD signal outcome, activation evidence reviewed, boundary case recorded. Audit writes are atomic.

**Offline:** Online-only unless a section says otherwise. Authoritative decisions, publications, custody events, settlement and capacity commits are connected ceremonies; a queued replay could apply stale authority (INV-AUTHZ-004). Read-only cached views, where a section permits them, are version-stamped, expire, are bound to the principal and school, and are purged or locked on logout, principal switch, revocation or device loss. Decisions, notices, excuses, exceptions and SMS/USSD effects are online-only; native roster capture follows feature 85 and revalidates current roster and relationship before commit.

**Retention:** per the legal matrix; health evidence shortest necessary; no defaults.

---

## Non-Functional Requirements

| Area | Requirement |
|------|-------------|
| Latency | Projection read p95 <= 600 ms; decision write p95 <= 800 ms; eligibility check inside registration p95 <= 150 ms; notice issue p95 <= 500 ms (delivery asynchronous). |
| Data budget | Summaries <= 20 KB per learner view; no inline evidence. |
| Scale | Per institution 5,000 learners x 8 offerings; recomputation of projections after a session correction completes within 5 minutes for 50,000 records. |
| Availability, RPO, RTO | Decisions authoritative; notice delivery eventual; platform recovery is the OWNER-OPS-001-TARGETS evidence-gated target only, and no RPO/RTO figure is stated for this lane before that evidence exists. |
| Localisation | Notice wording localised per enabled locale only (none claimed); multi-script names; school-local time and calendars; no locale supplies a threshold. |
| Accessibility | WCAG 2.2 AA; plain-language notices; screen-reader order; SMS text under provider length limits with a full web equivalent. |
| Retention | Per legal matrix. |

---

## Observability & Operations

- **Plan-declared production signals (SOURCE-BP-CAND-0530 to -0543):** `attendance_denominator_incomplete`, `eligibility_review_age`, `disclosure_denied`.
- **Logs:** request id, route template, status, duration, release SHA, opaque ids; never percentages, reasons or evidence.
- **Metrics (bounded labels):** `eligibility_decisions_total{state}`, `eligibility_pending_age_seconds`, `notice_delivery_total{channel,state}`, `notice_denied_total{reason}`, `exceptions_active`, `exceptions_expired_total`, `engagement_suppressed_total{reason}`, `feature_phone_rejected_total{reason}`, `boundary_cases_missing{operation}`.
- **Alerts:** denominator incomplete for any learner in an open registration window (ticket at window open, page 48 h before close); eligibility decisions `PENDING` or `UNDER_REVIEW` older than the policy review age (recommended default until policy: 5 school days); disclosure denials above the per-school threshold (recommended default: 10 per hour); any enabled operation with a missing boundary case (must be zero; blocks release). Thresholds are owner values (OWNER-OPS-001); the defaults apply until set.
- **Authorization denials:** `tertiary_attendance_authz_denied_total{operation, reason_class}`; denial log lines carry operation id, reason class and hashed scope only, never learner, exam or percentage.
- **Audit search:** by learner (restricted), exam, decision and actor.
- **Runbooks:** correct a decision after a session correction, withdraw a notice, expire an exception, disable SMS/USSD.
- **Support tooling:** read-only decision timeline; no row edits.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Recovery |
|---------|-----------|------------------------|----------|
| Network loss on decision | No acknowledgement | "Not confirmed" | Replay by idempotency key |
| Provider outage on notice or SMS | Delivery state | Notice pending; decision unchanged | Retry; never convert to decision |
| Partial write | Transaction | Whole decision or none | Retry |
| Duplicate request | Idempotency key | Same decision | None |
| Concurrent edit | `baseVersion` | Conflict banner | Re-decide on new base |
| Lost response | Idempotent replay | Same result | None |
| Revoked access mid-flow | Per-request check | Denied | Reassign |
| Incomplete denominator | Completeness flag | `PENDING` | Complete sources or authorised correction |
| Source session corrected | Projection version change | Linked correction offered | Recalculate; linked decision |
| Exception expiry mid-flow | Time check | Denied with expiry code | New exception |

---

## Rollout, Migration & Feature Flags

- **Release-profile gating:** disabled in FIRST_SCHOOL_PORTAL_V1; each channel and each decision type needs its own manifest row.
- **Migration order:** expand (new tables, deprecate `attendance_percentage` reads) -> deploy decision services behind rows -> backfill nothing (no decisions are inferred from history) -> contract the deprecated column only by a later reviewed migration.
- **Import from existing systems:** none; legacy percentages are not converted into decisions.
- **Flag and kill switch:** per-operation manifest rows; emergency-disable key; provider key removal disables SMS/USSD.
- **Rollback plan:** Vercel rollback; expand steps stay; decisions are append-only so rollback never deletes them.

---

## Dependencies, Risks & Open Questions

| Kind | Item | Mitigation or owner |
|------|------|---------------------|
| Upstream | Feature 85 committed attendance and denominators; feature 87/88 exam and programme rules | Consume committed versions only. |
| Downstream | Exam registration and transcripts consume eligibility decisions | Only explicit decision states. |
| Risk | Existing guardian notification on absent marks | Not inherited; tertiary notices go through feature policy. |
| Risk | Existing engagement/at-risk indicator treated as a decision input | Kept separate; approval and cohort rules before any tertiary use. |
| Risk | Stored percentage used as eligibility | Deprecated; derive projections with denominator. |
| Risk | SMS/USSD cost and SIM-swap | Separate provider, cost and identity decisions; disabled. |
| Open question | Is a tertiary profile planned? | Owner, LB-04 reversal; default: no tertiary profile, every operation absent; review at the first post-launch profile planning. |
| Open question | Academic policy for eligibility, grace and exceptions | Institution and owner; blocks enablement. Default: no rule, so every eligibility check on the attendance dimension answers `PENDING`/`POLICY_MISSING`, never `INELIGIBLE`; no grace or late conversion. Due before any tertiary profile. |
| Open question | Appeal windows, reviewer pool and representative rules for attendance decisions | Institution academic board via the owner; default: appeals accepted with no expiry until the window is set, reviewer must differ from decider; due before any tertiary profile. |
| Open question | Alert thresholds above | OWNER-OPS-001 on-call owner; recommended defaults apply until set; due before release-ready. |

**Global acceptance applicability (OWNER-ONLY, STRUCT-GLOBAL-AC-PENDING; the disposition rule below is decided and binding, the cell values are owner and independent-review acts):** the register holds PENDING cells for `BP-GLOBAL-AC-001`, `BP-GLOBAL-AC-002`, `BP-GLOBAL-AC-003`, `BP-GLOBAL-AC-004`, `BP-GLOBAL-AC-005`, `BP-GLOBAL-AC-006`, `BP-GLOBAL-AC-007`, `BP-GLOBAL-AC-008`, `BP-GLOBAL-AC-009`, `BP-GLOBAL-AC-010`, `BP-GLOBAL-AC-011`, `BP-GLOBAL-AC-012` on this feature's requirements (see Requirements, Global acceptance contract). Owner: product owner with the competent reviewer per PRODUCT_SPEC section 6. Recommended default: activate no atomic requirement of this feature, and cite no control prerequisite of it as satisfied for a dependent row, until each cell is APPLIES (with evidence) or `N/A:<decision-receipt-ref>`; never infer N/A from a feature being disabled. Due: before any profile proposes enabling a requirement of this feature.

**Graph write scope (DECIDED 2026-10-09: STRUCT-CATALOGUE-REBIND for the shared schema, migration, OpenAPI, client-projection and reference-document paths; the module and test paths named in this paragraph are not yet enumerated in STRUCT-MODULE-PATH-WIDEN and need the same per-feature GRAPH-TASKS edit before the owning task starts; executed as governed GRAPH-TASKS edits, not by this file, and not yet landed):** `graph_scope_policy.py` admits a product change only when its path is in the task's exact `write_paths` ("proposal exceeds current graph-declared scope"), and those lists name existing files only. Outside them today: no anchor file declared by full path (every `new_paths` anchor file of this feature is already in its task write paths); every new implementation file named under Code Quality & Consistency that is not in a write path; and the `supabase/migrations/<timestamp>_*.sql` files the Data Model Requirements need (no D3 task of any feature declares a migration path). `new_paths` in `features/anchors/BPB-TERTIARY-ATTENDANCE-DECISIONS.json` satisfies `check_specs.py` but does not widen graph scope. Owner: graph owner. Recommended default: a governed GRAPH-TASKS rebind adds each exact path to the owning D2-D5 task before that task starts; until then the task cannot be marked IMPLEMENTED, and no criterion may be satisfied by putting its logic or test into an unrelated existing file. Due: before PRODUCT-D2-BPB-TERTIARY-ATTENDANCE-DECISIONS starts.

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **OPS-ALERTING-THRESHOLDS** (DECIDED-PENDING-EVIDENCE). Alert thresholds and on-call routes introduced by specs (README item 'alert thresholds under OPS-ALERTING-001'): 03, 05, 09, 16, 23, 28, 29, 33, 36, 38, 55, 56, 63, 64, 66, 68, 73, 78, 82, 83, 86, 91, 93, 95, 96. **Decided value:** Adopt each spec's stated recommended default as the provisional threshold, routed through the OPS-ALERTING-001 stack (Checkly plus Pushover default, Better Stack fallback) to the solo on-call owner. Invariant breaches page at a threshold of one and are never tuned away: publication without consent read or public projection without PUBLISHED record (03), double open loan for one copy (23), any job_effect_duplicate_total increment (95), any admission without a capability owner or impersonation row without expires_at (82), any committed audit-write failure (03). Age/ratio alerts start at the spec defaults (for example 09: 1 h/24 h indeterminate, 10 min outbox, 2 school days untriaged; 56: provider-effect indeterminate ticket 15 min, page 4 h, payment-class 1 h; 95: pending > 10 min, 3 lease losses in 1 h, lag > 2x interval; 96: accept failures > 5 per invitation per hour or 3x trailing rate; 82: cross-scope denials > 5x trailing 7-day hourly mean, minimum 20/h; 28: > 20 denials per class in 15 min or 3x median after a generation change; 38: open uncertain handover 10 min; 63: stale cue 5 school days; 91: conflicted component 10 school days as a rule value). Evidence that changes it: alert volume and false-positive rate over staging and the 28-day observation window (only age/ratio thresholds may move; invariant pages stay at one).
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **TERTIARY-PROFILE** (DECIDED). Is any tertiary profile planned (84, 85, 86, 87, 88, 89 Q2) and what defaults bind tertiary lanes? **Decided value:** No tertiary profile and no timetable in release 1 (LB-04, LB-05); every tertiary operation is absent. Defaults for the later profile: exam modes WRITTEN only (87); attendance eligibility with no rule answers PENDING/POLICY_MISSING, never INELIGIBLE, no grace or late conversion (86); attendance appeals accepted with no expiry until a window is set, reviewer differs from decider (86); course attendance is a separate aggregate (O-85-1); period model, grading, moderation, board and qualification rules are institution facts.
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
- Decision-contract: percentage-only inputs create zero decisions, warnings and bars (mutation: add an automatic threshold and watch the test fail).
- Notice: guardian relationship revoked after queueing; missing channel authority; sensitive percentage in an unauthenticated channel; corrected warning/withdrawal; delivery failure does not change the academic state.
- Health partition: field-allowlist test proves clinical evidence is absent from lecturer responses; quarantined upload grants no authority.
- No-literal guard: no grace, late conversion or threshold constants in policy code.
- Eligibility states: all six, programme without attendance requirement, unresolved appeal, missing rule.
- Exceptions: missing capability, requester equals approver, expiry, wrong scope, stale base, supersession.
- SMS/USSD: swapped SIM, replayed code, revoked disclosure, missing provider/account/cost authority; native path unaffected.
- Boundary suite: every case in FR-011 with expected authoritative result, signal, containment and recovery, run on real PostgreSQL with concurrency.
- Existing suites to keep green: `attendance/*` (mark service notification behaviour is school-only), `analytics/*attendance*`, `analytics/advanced-engagement*` (school behaviour unchanged).

---

## DevSecOps & Supply Chain

**STRIDE per operation**

| Operation or flow | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
|-------------------|----------|-----------|-------------|------------------------|-------------------|------------------------|
| Eligibility decision | Decision-maker identity from session | Append-only with base version | Decision audited with reason | Minimum fields in notices | Rate limit per actor | Capability per exam and policy version |
| Advisory notice | Channel sender identity | Template keys only | Delivery audited | No sensitive percentage in unauthenticated channels | Per-recipient throttle | Audience from current relationship |
| Absence excuse | Learner or representative proof | Evidence by hash | Evidence access audited | Health partition | Upload scan and size limits | Lecturer cannot read evidence |
| Academic exception | Approver identity | Immutable record | Request and approval audited | Reason minimised | Queue bound | Separation of duties and expiry |
| SMS/USSD check-in | SIM/account binding | Replay key | Signal outcome audited | Minimal message content | Provider webhook auth and throttle | Evidence only; no native authority |

**Standards mapping:** OWASP ASVS V2 (authentication), V3 (session), V4 (access control), V7 (error handling and logging), V8 (data protection), V13 (API); OWASP API Top 10 2023 API1 (object-level authorization), API2 (authentication), API3 (property-level authorization), API4 (resource consumption), API5 (function-level authorization), API6 (sensitive business flows), API8 (misconfiguration), API9 (inventory). Each is exercised by at least one anchor or a recorded N/A reason.

**Scanners and rules:** Semgrep rules live in `.claude/semgrep/brightpath-invariants.yml`; any new invariant check is added there and the ratchet baseline (`.semgrep-baseline`) may only fall. SAST, dependency, secret and licence scans run on push to `main` per the owner CI policy; a scanner with a missing target or suppressed exit is a failure (INV-SEC-017). DAST only against an explicit allowlisted non-production origin (INV-SEC-019).

**Secrets:** never in code, migrations, fixtures or logs (INV-SEC-001, INV-SEC-005); provider keys live in the platform secret store with a rotation owner; verification masks `backend/.env` and admits no application environment; no live Supabase mutation by an agent (owner rule G-18).

**Dependencies:** no new runtime dependency is added unless listed below; any addition needs licence, maintenance, CVE policy and lockfile review (INV-SEC-016) and a frozen `pnpm-lock.yaml`.

**Supply chain and release:** the release artifact is immutable and content-addressed; the exact artifact digest and profile id bind the security verdict (ADR-007, `BP-RELEASE-ARTIFACT-001`); SBOM and signature impact: none added by this feature beyond the standard pipeline.

**Least privilege:** the backend connects as `service_role` and bypasses RLS, so every query carries explicit tenant, school and resource predicates; RLS independently protects non-bypassing roles; no client receives a service key.

**Feature-specific:**
- SMS/USSD providers are processors; no provider SDK is added until a provider, account and cost decision exists (OWNER-PROVIDER-001 pattern).
- Engagement model code, if ever approved, is reviewed as a high-impact classifier (bias evaluation, explainability) before use.
- No new runtime dependency in the baseline.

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
- `backend/src/attendance/*` (summary util, mark service), `backend/src/analytics/attendance-*` and `engagement-risk.util.ts` (read-only references; changes need a graph amendment), `backend/src/university/*` exam services for eligibility consumption.
- The D2 policy helper `backend/src/common/graph-tertiary-attendance-decisions-policy-helper.ts` for pure decision, notice, exception and boundary rules.

**Feature-specific:**
- Decisions are separate aggregates from projections; services split by concern (projection, decision, notice, excuse, exception) each under 200 lines.
- Remove the stored percentage as a read source in decision paths; keep legacy reports labelled as legacy.

---

## UX Content, Design System & Accessibility

- **Design system:** web uses MUI v7 only, styled with `sx` or `styled()`, theme tokens for colour, spacing and typography (no Tailwind in new web code); native uses Material 3 / Cupertino widgets and no WebView.
- **Information architecture:** each view has one primary action, breadcrumbs for nested views, and a visible state banner for denied, stale, conflict, offline and indeterminate cases; navigation absent for unauthorised routes is presentation only.
- **Copy and microcopy:** plain language at roughly grade 8, active voice, errors say what happened and what to do next ("Reload to see the latest version"), never blame the user, never expose codes or identifiers; destructive actions name the effect and require a typed confirmation where the invariants say so.
- **Localisation and RTL readiness:** all strings are message keys with ICU plural and date formats; layouts use logical properties (start/end) so RTL scripts work; English is the only enabled locale at release 1 (OWNER-UX-001) and others are candidates, not claims; school-local dates, times and currency formats come from the tenant profile.
- **Responsive and low bandwidth:** layouts reflow from 360 px; no horizontal page scroll; lists paginate; images are optional; no auto-refresh faster than 60 s; works on a 2-3 GB RAM Android phone over 3G within the data budget.
- **WCAG 2.2 AA:** keyboard operation and visible focus, screen-reader names and landmarks, `aria-live` for async results, contrast >= 4.5:1 text and 3:1 UI, touch targets >= 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception), status never by colour alone, reduced-motion respected. Tested with automated axe checks in Vitest/Playwright and a manual keyboard and screen-reader pass recorded as release evidence.

**Feature-specific:**
- Notices: "Your attendance record for COURSE shows 12 of 14 recorded sessions. This is not a decision about your exams. If you think a record is wrong, you can ask for a review." Never a bare percentage and never a threat.
- Exception requests and excuses use short forms with only the minimum reason fields.
- Engagement views, if ever enabled, are phrased as "support suggestions", with a visible contest action.
- Denied delivery explains the recovery ("The guardian link is no longer active").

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
- Attendance and eligibility of adult learners are personal data; guardian disclosure requires an independent authorised relationship.
- Health evidence is special category: partitioned, minimum, shortest retention, authorised reviewer only.
- Engagement inference is profiling: purpose limitation, minimum cohort, contestability and human review; high-impact automatic decisions prohibited.
- SMS/USSD processing involves telecom processors and cross-border transfer facts for counsel.

---

## Documentation & Support

- **API documentation:** Swagger decorators on every new or changed endpoint; `backend/openapi.json` regenerated through `npm run swagger:export`; generated TypeScript and Dart projections refreshed through the pinned scripts.
- **Living references:** update `docs/architecture/ROUTE_CLASSIFICATION.md` when a route changes surface; `docs/architecture/RBAC.md` when a capability changes; the release profile and `PRODUCT_REQUIREMENT_REGISTER.csv` status through the governed rebind, never by hand-editing receipts.
- **Operator and teacher guides:** a short task-based guide in `docs/` for each affected role, in plain language, with screenshots only when the screen exists.
- **Runbooks:** each new operational failure mode gets an entry under `docs/ops/RUNBOOKS/` with detection, containment and recovery.
- **Release notes:** one entry in `CHANGELOG.md` per shipped behaviour change, naming the release profile and the feature.
- **Training and support routes:** support requests route to the solo operator in release 1 (OWNER-OPS-001); the support macro names the exact journey and the known limits.

**Feature-specific:**
- Academic policy guide: what must be approved before eligibility, warnings, late handling and exceptions work.
- Learner guide (later profile): how to read an attendance summary and how to ask for a review.
- Runbooks: correct after session correction, withdraw a notice, expire an exception, disable a channel.

---

## Blueprint Reconciliation

**BLUEPRINT.md spans behind this feature** (all `ACCEPTED`, `owner_decision` none):

| Span | Line | Section | Candidate | Requirement |
|------|------|---------|-----------|-------------|
| BP-SPAN-0871 | 4633 | Attendance Percentage Calculation | BP-CAND-0530 | `BP-BLUEPRINT-0530-001` |
| BP-SPAN-0873 | 4639 | Attendance Warnings and Enforcement | BP-CAND-0531 | `BP-BLUEPRINT-0531-001` |
| BP-SPAN-0875 | 4651 | Special Considerations | BP-CAND-0532 | `BP-BLUEPRINT-0532-001` |
| BP-SPAN-0877 | 4661 | Special Considerations | BP-CAND-0533 | `BP-BLUEPRINT-0533-001` |
| BP-SPAN-0886 | 4696 | Candidate Attendance Projections | BP-CAND-0538 | `BP-BLUEPRINT-0538-001` |
| BP-SPAN-0888 | 4704 | Integration with Exam Registration | BP-CAND-0539 | `BP-BLUEPRINT-0539-001` |
| BP-SPAN-0890 | 4713 | Integration with Exam Registration | BP-CAND-0540 | `BP-BLUEPRINT-0540-001` |
| BP-SPAN-0892 | 4722 | African Context | BP-CAND-0541 | `BP-BLUEPRINT-0541-001` |
| BP-SPAN-0894 | 4729 | African Context | BP-CAND-0542 | `BP-BLUEPRINT-0542-001` |
| BP-SPAN-0896 | 4738 | Acceptance and recovery boundary | BP-CAND-0543 | `BP-BLUEPRINT-0543-001` |

**Contradictions and resolutions**

| # | Conflict | Resolution |
|---|----------|------------|
| 1 | BLUEPRINT (line 4509 and 5177 area) carries 75 percent as an inherited eligibility example. | Resolved: example, non-normative per BP-CAND-0519/0530; FR-001 forbids automatic eligibility and the no-literal guard enforces it. |
| 2 | BLUEPRINT line 4662 lists fifteen minutes and three-for-one as examples. | Resolved: examples that cannot ship as defaults (FR-005). |
| 3 | School attendance in this product notifies guardians automatically on an absent mark; BLUEPRINT 4639 says tertiary status does not imply a guardian relationship. | Resolved: tertiary notices use independent policy and relationship; school behaviour unchanged and out of scope. |
| 4 | The existing at-risk/engagement indicator is computed from grades and attendance without an approved model; BLUEPRINT 4696 requires an approved inventory, purpose and contestability. | OPEN for the school code (school analytics lane; successor to `DECISION::BP-BLUEPRINT-0538-001`, which approves the requirement but not implementation); resolved for tertiary by FR-006 (not inherited). |
| 5 | BLUEPRINT presents SMS/USSD alongside native capture; PRODUCT_SPEC separates them. | Resolved: distinct operations (FR-009). |
| 6 | `course_enrollments.attendance_percentage` stores a percentage on the enrolment. | Resolved: deprecated as a decision source; projections derive numerator and denominator. |
| 7 | Release profile excludes tertiary. | Resolved: disabled; no claim (LB-04). |
| 8 | Academic policy values (eligibility rule, grace, exception rules) | OPEN: institution/owner decision; blocks enablement; decision LB-07 pattern applies when a tertiary profile exists. |

---

## Acceptance Criteria (Gherkin)

Anchors named in the Test Coverage Map are `JEST-CASE <file>::<describe> <it>` strings (Jest full name = describe path and test name joined by one space). Every scenario below cites its PRODUCT_SPEC acceptance id and requirement id; control prerequisites are written as verification-gate behaviour.

### US-86.1 — A percentage creates no eligibility, warning or bar by itself

#### Scenario: Low attendance percentage without a decision contract creates no bar or warning (BP-BLUEPRINT-0530-AC-001 / BP-BLUEPRINT-0530-001)
*   **Given** a learner with a low attendance percentage
*   **And** no eligibility or warning decision contract
*   **And** separately, an approved rule with complete evidence and an authorised actor
*   **When** the projection is read and a decision is recorded, overridden or corrected
*   **Then** without the contract no exam bar or advisory effect is created
*   **And** with the rule one reasoned decision with notice and appeal is recorded
*   **And** an override or correction creates a linked version
*   **And** stale authority or evidence denies and the previous decision stays attributable

---

### US-86.2 — Advisory notices follow current audience, channel and disclosure authority

#### Scenario: Warning queued then guardian relationship revoked denies delivery (BP-BLUEPRINT-0531-AC-001 / BP-BLUEPRINT-0531-001)
*   **Given** a queued warning
*   **And** the guardian relationship or preferences revoked
*   **And** an enabled channel with threshold, localised wording and quiet-hours or emergency basis
*   **And** a sensitive percentage placed in an unauthenticated message
*   **And** tertiary enrolment alone, with no guardian relationship
*   **When** dispatch is attempted and attendance is later corrected
*   **Then** delivery denies and an undelivered notice never becomes an academic decision
*   **And** missing channel or policy authority denies dispatch
*   **And** corrected attendance produces an attributable corrected warning or withdrawal under the notice and appeal path without issuing another academic decision
*   **And** the unauthenticated disclosure is denied and no guardian entitlement is inferred from tertiary enrolment
*   **And** only the authorised recipient and minimum notification content enter dispatch

---

### US-86.3 — Absence excuses keep protected health evidence partitioned

#### Scenario: Ordinary lecturer sees the operational outcome only for an approved absence (BP-BLUEPRINT-0532-AC-001 / BP-BLUEPRINT-0532-001)
*   **Given** an approved absence with a medical attachment
*   **And** an ordinary lecturer
*   **And** a valid excuse request, wrong-purpose access and a merely quarantined upload
*   **When** the lecturer asks for the attachment and the excuse is requested, appealed and corrected
*   **Then** only the operational attendance decision is returned and clinical evidence stays partitioned
*   **And** the request supplies only the approved minimum reason and evidence and follows its retention
*   **And** wrong-purpose access or a quarantined upload grants neither clinical nor attendance authority
*   **And** appeal and correction retain the original decision and evidence lineage

---

### US-86.4 — Late-arrival semantics come from the approved policy

#### Scenario: Removing the grace and late policy leaves no default grace or late conversion (BP-BLUEPRINT-0533-AC-001 / BP-BLUEPRINT-0533-001)
*   **Given** a profile with the grace and late policy removed
*   **When** arrivals are evaluated and the profile is scanned for defaults
*   **Then** no fifteen-minute default appears
*   **And** no three-lates-equals-absence transformation appears
*   **And** the late state and any consequence exist only when the approved session policy version defines them

---

### US-86.5 — Engagement inference is separate, approved and contestable

#### Scenario: Engagement risk is not published without an approved model; approved output is minimum-cohort and contestable (BP-BLUEPRINT-0538-AC-001 / BP-BLUEPRINT-0538-001)
*   **Given** engagement risk derived from attendance without approved analytics inputs or model
*   **And** separately an approved explainable model and purpose
*   **And** missing or bias-invalid evidence or a withdrawn purpose
*   **When** an indicator is requested
*   **Then** without approval no inference or high-impact label is published
*   **And** under approval only the authorised minimum-cohort output with source completeness and contestable interpretation appears
*   **And** missing or bias-invalid evidence or a withdrawn purpose suppresses the affected output and routes human review
*   **And** the indicator never decides an academic consequence

---

### US-86.6 — Exam registration eligibility is a versioned reasoned decision

#### Scenario: Pending evidence or an appeal keeps the matching decision state instead of a raw percentage (BP-BLUEPRINT-0539-AC-001 / BP-BLUEPRINT-0539-001)
*   **Given** an exam registration request with pending attendance evidence or an appeal
*   **And** a programme that does not require attendance
*   **And** an unresolved appeal or missing rule
*   **When** eligibility is evaluated under the exact exam, programme and evidence version
*   **Then** the corresponding decision state is retained
*   **And** eligible, ineligible, pending, under review, appealed and overridden are all exercised
*   **And** a no-attendance programme stays eligible on that dimension
*   **And** an unresolved appeal or missing rule never silently becomes ineligible
*   **And** a raw percentage or stale client calculation cannot commit or block registration

---

### US-86.7 — Academic exceptions are bounded, reasoned, expiring and appealable

#### Scenario: Admin title without the exception capability is denied; valid override enforces reason, evidence, expiry and separation of duties (BP-BLUEPRINT-0540-AC-001 / BP-BLUEPRINT-0540-001)
*   **Given** an administrator title without the exact exception capability
*   **And** a valid override request
*   **And** wrong scope, expired authority and a stale base
*   **When** the exception is requested, approved, corrected or superseded
*   **Then** the title alone is denied
*   **And** a valid override enforces reason, evidence, expiry and separation of duties
*   **And** wrong scope, expired authority or stale base denies
*   **And** permitted correction or supersession retains immutable audit and accessible notice and appeal

---

### US-86.8 — SMS and USSD check-in are distinct from native roster capture

#### Scenario: Valid SMS code under a swapped SIM creates no presence (BP-BLUEPRINT-0541-AC-001 / BP-BLUEPRINT-0541-001)
*   **Given** a valid SMS code sent under a swapped SIM or account
*   **And** distinct SMS, USSD and native capture operations
*   **And** wrong identity, replay, revoked disclosure or missing provider, account or cost authority
*   **When** feature-phone check-in is processed
*   **Then** provider or phone possession creates no presence and borrows no native roster authority
*   **And** each feature-phone effect denies for the stated cause
*   **And** native capture separately preserves its bounded roster intent and revalidates current roster and relationship before commit

---

### US-86.9 — Capture-method harm is measured before activation

#### Scenario: Biometric activation without measured evidence stays unavailable with the accessible path intact (BP-BLUEPRINT-0542-AC-001 / BP-BLUEPRINT-0542-001)
*   **Given** a biometric prototype without measured false accept and reject, bias or accessible fallback evidence
*   **And** missing or stale selected-cohort prevalence and coercion research, hardware lifecycle and support, offline trust, breach recovery or total cost evidence
*   **When** activation or a necessity or effectiveness claim is attempted
*   **Then** no necessity or proxy-reduction claim is made
*   **And** only that dependent method stays unavailable
*   **And** the exact missing evidence is recorded
*   **And** the approved accessible non-biometric path is preserved
*   **And** provider marketing and device presence supply no proof

---

### US-86.10 — Registration, capacity, timetable and attendance boundary failures are verified before activation

#### Scenario: Boundary cases must pass before each enabled operation (BP-BLUEPRINT-0543-AC-001 / BP-BLUEPRINT-0543-001)
*   **Given** stale prerequisite, waitlist and capacity race, denominator-zero, duplicate offline roster and device-loss cases
*   **And** wrong tenant, school, learner or offering, stale catalogue or policy, invalid waiver authority, same key different payload
*   **And** add, drop and swap interruption, room, staff and cohort reservation races, cancelled or corrected sessions during projection, offline queue exhaustion, provider or evidence outage
*   **When** activation is requested for an operation
*   **Then** activation requires the named positive, denial and recovery outcomes for each enabled operation
*   **And** conflicts return typed errors before a new effect and prior valid state is retained
*   **And** partial or lost responses stay explicit and cannot allocate another seat
*   **And** zero or incomplete denominators stay undefined rather than fabricated
*   **And** offline cases refuse before false saved UI or preserve permitted pending intent with truthful loss and RPO
*   **And** a rendered timetable, percentage or notification is never conformance proof

---

## Test Coverage Map

One row per `ac_map` entry of every graph task; machine-readable twin: `features/anchors/BPB-TERTIARY-ATTENDANCE-DECISIONS.json`. The graph write-path set is closed: D3 and D4 anchors are cases to be added to the nearest declared spec file, and a new source file outside the declared paths needs a graph amendment rather than an ad hoc file. State: `trace` = requirement-trace specification case; `new` = case to be authored in the declared file. No anchor reuses an existing test: a reused test must already prove its full AC at the right surface, and the nearby existing tests prove only adjacent behaviour, so they are listed below the table as regression guards, never as AC evidence.

| Scenario | Task | Requirement | AC | Executable anchor | State |
|----------|------|-------------|----|-------------------|-------|
| Low attendance percentage without a decision contract creates no bar or warning | D1 | `BP-BLUEPRINT-0530-001` | `BP-BLUEPRINT-0530-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Warning queued then guardian relationship revoked denies delivery | D1 | `BP-BLUEPRINT-0531-001` | `BP-BLUEPRINT-0531-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Ordinary lecturer sees the operational outcome only for an approved absence | D1 | `BP-BLUEPRINT-0532-001` | `BP-BLUEPRINT-0532-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Removing the grace and late policy leaves no default grace or late conversion | D1 | `BP-BLUEPRINT-0533-001` | `BP-BLUEPRINT-0533-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Engagement risk is not published without an approved model; approved output is minimum-cohort and contestable | D1 | `BP-BLUEPRINT-0538-001` | `BP-BLUEPRINT-0538-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Pending evidence or an appeal keeps the matching decision state instead of a raw percentage | D1 | `BP-BLUEPRINT-0539-001` | `BP-BLUEPRINT-0539-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Admin title without the exception capability is denied; valid override enforces reason, evidence, expiry and separation of duties | D1 | `BP-BLUEPRINT-0540-001` | `BP-BLUEPRINT-0540-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Valid SMS code under a swapped SIM creates no presence | D1 | `BP-BLUEPRINT-0541-001` | `BP-BLUEPRINT-0541-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Biometric activation without measured evidence stays unavailable with the accessible path intact | D1 | `BP-BLUEPRINT-0542-001` | `BP-BLUEPRINT-0542-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Boundary cases must pass before each enabled operation | D1 | `BP-BLUEPRINT-0543-001` | `BP-BLUEPRINT-0543-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Low attendance percentage without a decision contract creates no bar or warning | D2 | `BP-BLUEPRINT-0530-001` | `BP-BLUEPRINT-0530-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-attendance-decisions-policy-helper.spec.ts::BPB-TERTIARY-ATTENDANCE-DECISIONS policy BP-BLUEPRINT-0530-AC-001 Low attendance percentage without a decision contract creates no bar or warning` | new |
| Warning queued then guardian relationship revoked denies delivery | D2 | `BP-BLUEPRINT-0531-001` | `BP-BLUEPRINT-0531-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-attendance-decisions-policy-helper.spec.ts::BPB-TERTIARY-ATTENDANCE-DECISIONS policy BP-BLUEPRINT-0531-AC-001 Warning queued then guardian relationship revoked denies delivery` | new |
| Ordinary lecturer sees the operational outcome only for an approved absence | D2 | `BP-BLUEPRINT-0532-001` | `BP-BLUEPRINT-0532-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-attendance-decisions-policy-helper.spec.ts::BPB-TERTIARY-ATTENDANCE-DECISIONS policy BP-BLUEPRINT-0532-AC-001 Ordinary lecturer sees the operational outcome only for an approved absence` | new |
| Removing the grace and late policy leaves no default grace or late conversion | D2 | `BP-BLUEPRINT-0533-001` | `BP-BLUEPRINT-0533-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-attendance-decisions-policy-helper.spec.ts::BPB-TERTIARY-ATTENDANCE-DECISIONS policy BP-BLUEPRINT-0533-AC-001 Removing the grace and late policy leaves no default grace or late conversion` | new |
| Engagement risk is not published without an approved model; approved output is minimum-cohort and contestable | D2 | `BP-BLUEPRINT-0538-001` | `BP-BLUEPRINT-0538-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-attendance-decisions-policy-helper.spec.ts::BPB-TERTIARY-ATTENDANCE-DECISIONS policy BP-BLUEPRINT-0538-AC-001 Engagement risk is not published without an approved model; approved output is minimum-cohort and contestable` | new |
| Pending evidence or an appeal keeps the matching decision state instead of a raw percentage | D2 | `BP-BLUEPRINT-0539-001` | `BP-BLUEPRINT-0539-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-attendance-decisions-policy-helper.spec.ts::BPB-TERTIARY-ATTENDANCE-DECISIONS policy BP-BLUEPRINT-0539-AC-001 Pending evidence or an appeal keeps the matching decision state instead of a raw percentage` | new |
| Admin title without the exception capability is denied; valid override enforces reason, evidence, expiry and separation of duties | D2 | `BP-BLUEPRINT-0540-001` | `BP-BLUEPRINT-0540-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-attendance-decisions-policy-helper.spec.ts::BPB-TERTIARY-ATTENDANCE-DECISIONS policy BP-BLUEPRINT-0540-AC-001 Admin title without the exception capability is denied; valid override enforces reason, evidence, expiry and separation of duties` | new |
| Valid SMS code under a swapped SIM creates no presence | D2 | `BP-BLUEPRINT-0541-001` | `BP-BLUEPRINT-0541-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-attendance-decisions-policy-helper.spec.ts::BPB-TERTIARY-ATTENDANCE-DECISIONS policy BP-BLUEPRINT-0541-AC-001 Valid SMS code under a swapped SIM creates no presence` | new |
| Biometric activation without measured evidence stays unavailable with the accessible path intact | D2 | `BP-BLUEPRINT-0542-001` | `BP-BLUEPRINT-0542-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-attendance-decisions-policy-helper.spec.ts::BPB-TERTIARY-ATTENDANCE-DECISIONS policy BP-BLUEPRINT-0542-AC-001 Biometric activation without measured evidence stays unavailable with the accessible path intact` | new |
| Boundary cases must pass before each enabled operation | D2 | `BP-BLUEPRINT-0543-001` | `BP-BLUEPRINT-0543-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-attendance-decisions-policy-helper.spec.ts::BPB-TERTIARY-ATTENDANCE-DECISIONS policy BP-BLUEPRINT-0543-AC-001 Boundary cases must pass before each enabled operation` | new |
| Low attendance percentage without a decision contract creates no bar or warning | D3 | `BP-BLUEPRINT-0530-001` | `BP-BLUEPRINT-0530-AC-001` | `JEST-CASE backend/src/attendance/attendance.service.spec.ts::BPB-TERTIARY-ATTENDANCE-DECISIONS domain BP-BLUEPRINT-0530-AC-001 Low attendance percentage without a decision contract creates no bar or warning` | new |
| Warning queued then guardian relationship revoked denies delivery | D3 | `BP-BLUEPRINT-0531-001` | `BP-BLUEPRINT-0531-AC-001` | `JEST-CASE backend/src/attendance/attendance-mark.service.spec.ts::BPB-TERTIARY-ATTENDANCE-DECISIONS domain BP-BLUEPRINT-0531-AC-001 Warning queued then guardian relationship revoked denies delivery` | new |
| Ordinary lecturer sees the operational outcome only for an approved absence | D3 | `BP-BLUEPRINT-0532-001` | `BP-BLUEPRINT-0532-AC-001` | `JEST-CASE backend/src/attendance/attendance-record-authz.helper.spec.ts::BPB-TERTIARY-ATTENDANCE-DECISIONS domain BP-BLUEPRINT-0532-AC-001 Ordinary lecturer sees the operational outcome only for an approved absence` | new |
| Removing the grace and late policy leaves no default grace or late conversion | D3 | `BP-BLUEPRINT-0533-001` | `BP-BLUEPRINT-0533-AC-001` | `JEST-CASE backend/src/attendance/attendance-sessions.service.spec.ts::BPB-TERTIARY-ATTENDANCE-DECISIONS domain BP-BLUEPRINT-0533-AC-001 Removing the grace and late policy leaves no default grace or late conversion` | new |
| Engagement risk is not published without an approved model; approved output is minimum-cohort and contestable | D3 | `BP-BLUEPRINT-0538-001` | `BP-BLUEPRINT-0538-AC-001` | `JEST-CASE backend/src/analytics/advanced-engagement.service.spec.ts::BPB-TERTIARY-ATTENDANCE-DECISIONS domain BP-BLUEPRINT-0538-AC-001 Engagement risk is not published without an approved model; approved output is minimum-cohort and contestable` | new |
| Pending evidence or an appeal keeps the matching decision state instead of a raw percentage | D3 | `BP-BLUEPRINT-0539-001` | `BP-BLUEPRINT-0539-AC-001` | `JEST-CASE backend/src/university/university-exams.service.spec.ts::BPB-TERTIARY-ATTENDANCE-DECISIONS domain BP-BLUEPRINT-0539-AC-001 Pending evidence or an appeal keeps the matching decision state instead of a raw percentage` | new |
| Admin title without the exception capability is denied; valid override enforces reason, evidence, expiry and separation of duties | D3 | `BP-BLUEPRINT-0540-001` | `BP-BLUEPRINT-0540-AC-001` | `JEST-CASE backend/src/attendance/attendance-write-authz.helper.spec.ts::BPB-TERTIARY-ATTENDANCE-DECISIONS domain BP-BLUEPRINT-0540-AC-001 Admin title without the exception capability is denied; valid override enforces reason, evidence, expiry and separation of duties` | new |
| Valid SMS code under a swapped SIM creates no presence | D3 | `BP-BLUEPRINT-0541-001` | `BP-BLUEPRINT-0541-AC-001` | `JEST-CASE backend/src/attendance/attendance-bulk.service.spec.ts::BPB-TERTIARY-ATTENDANCE-DECISIONS domain BP-BLUEPRINT-0541-AC-001 Valid SMS code under a swapped SIM creates no presence` | new |
| Biometric activation without measured evidence stays unavailable with the accessible path intact | D3 | `BP-BLUEPRINT-0542-001` | `BP-BLUEPRINT-0542-AC-001` | `JEST-CASE backend/src/attendance/attendance.module.spec.ts::BPB-TERTIARY-ATTENDANCE-DECISIONS domain BP-BLUEPRINT-0542-AC-001 Biometric activation without measured evidence stays unavailable with the accessible path intact` | new |
| Boundary cases must pass before each enabled operation | D3 | `BP-BLUEPRINT-0543-001` | `BP-BLUEPRINT-0543-AC-001` | `JEST-CASE backend/src/attendance/attendance-bulk.service.spec.ts::BPB-TERTIARY-ATTENDANCE-DECISIONS domain BP-BLUEPRINT-0543-AC-001 Boundary cases must pass before each enabled operation` | new |
| Low attendance percentage without a decision contract creates no bar or warning | D4 | `BP-BLUEPRINT-0530-001` | `BP-BLUEPRINT-0530-AC-001` | `JEST-CASE backend/src/attendance/attendance.controller.spec.ts::BPB-TERTIARY-ATTENDANCE-DECISIONS surface BP-BLUEPRINT-0530-AC-001 Low attendance percentage without a decision contract creates no bar or warning` | new |
| Warning queued then guardian relationship revoked denies delivery | D4 | `BP-BLUEPRINT-0531-001` | `BP-BLUEPRINT-0531-AC-001` | `JEST-CASE backend/src/attendance/attendance-write.controller.spec.ts::BPB-TERTIARY-ATTENDANCE-DECISIONS surface BP-BLUEPRINT-0531-AC-001 Warning queued then guardian relationship revoked denies delivery` | new |
| Ordinary lecturer sees the operational outcome only for an approved absence | D4 | `BP-BLUEPRINT-0532-001` | `BP-BLUEPRINT-0532-AC-001` | `JEST-CASE backend/src/attendance/attendance.controller.spec.ts::BPB-TERTIARY-ATTENDANCE-DECISIONS surface BP-BLUEPRINT-0532-AC-001 Ordinary lecturer sees the operational outcome only for an approved absence` | new |
| Removing the grace and late policy leaves no default grace or late conversion | D4 | `BP-BLUEPRINT-0533-001` | `BP-BLUEPRINT-0533-AC-001` | `JEST-CASE backend/src/attendance/dto/attendance-session.dto.spec.ts::BPB-TERTIARY-ATTENDANCE-DECISIONS surface BP-BLUEPRINT-0533-AC-001 Removing the grace and late policy leaves no default grace or late conversion` | new |
| Engagement risk is not published without an approved model; approved output is minimum-cohort and contestable | D4 | `BP-BLUEPRINT-0538-001` | `BP-BLUEPRINT-0538-AC-001` | `JEST-CASE backend/src/analytics/analytics-risk.controller.spec.ts::BPB-TERTIARY-ATTENDANCE-DECISIONS surface BP-BLUEPRINT-0538-AC-001 Engagement risk is not published without an approved model; approved output is minimum-cohort and contestable` | new |
| Pending evidence or an appeal keeps the matching decision state instead of a raw percentage | D4 | `BP-BLUEPRINT-0539-001` | `BP-BLUEPRINT-0539-AC-001` | `JEST-CASE backend/src/university/university-exams.controller.spec.ts::BPB-TERTIARY-ATTENDANCE-DECISIONS surface BP-BLUEPRINT-0539-AC-001 Pending evidence or an appeal keeps the matching decision state instead of a raw percentage` | new |
| Admin title without the exception capability is denied; valid override enforces reason, evidence, expiry and separation of duties | D4 | `BP-BLUEPRINT-0540-001` | `BP-BLUEPRINT-0540-AC-001` | `JEST-CASE backend/src/attendance/attendance-write.controller.spec.ts::BPB-TERTIARY-ATTENDANCE-DECISIONS surface BP-BLUEPRINT-0540-AC-001 Admin title without the exception capability is denied; valid override enforces reason, evidence, expiry and separation of duties` | new |
| Valid SMS code under a swapped SIM creates no presence | D4 | `BP-BLUEPRINT-0541-001` | `BP-BLUEPRINT-0541-AC-001` | `JEST-CASE backend/src/attendance/dto/upsert-attendance-entry.dto.spec.ts::BPB-TERTIARY-ATTENDANCE-DECISIONS surface BP-BLUEPRINT-0541-AC-001 Valid SMS code under a swapped SIM creates no presence` | new |
| Biometric activation without measured evidence stays unavailable with the accessible path intact | D4 | `BP-BLUEPRINT-0542-001` | `BP-BLUEPRINT-0542-AC-001` | `JEST-CASE backend/src/attendance/attendance-organization-scope.spec.ts::BPB-TERTIARY-ATTENDANCE-DECISIONS surface BP-BLUEPRINT-0542-AC-001 Biometric activation without measured evidence stays unavailable with the accessible path intact` | new |
| Boundary cases must pass before each enabled operation | D4 | `BP-BLUEPRINT-0543-001` | `BP-BLUEPRINT-0543-AC-001` | `JEST-CASE backend/src/attendance/attendance-mark-atomicity.spec.ts::BPB-TERTIARY-ATTENDANCE-DECISIONS surface BP-BLUEPRINT-0543-AC-001 Boundary cases must pass before each enabled operation` | new |
| Low attendance percentage without a decision contract creates no bar or warning | D5 | `BP-BLUEPRINT-0530-001` | `BP-BLUEPRINT-0530-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-attendance-decisions-acceptance.spec.ts::BPB-TERTIARY-ATTENDANCE-DECISIONS acceptance BP-BLUEPRINT-0530-AC-001 Low attendance percentage without a decision contract creates no bar or warning` | new |
| Warning queued then guardian relationship revoked denies delivery | D5 | `BP-BLUEPRINT-0531-001` | `BP-BLUEPRINT-0531-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-attendance-decisions-acceptance.spec.ts::BPB-TERTIARY-ATTENDANCE-DECISIONS acceptance BP-BLUEPRINT-0531-AC-001 Warning queued then guardian relationship revoked denies delivery` | new |
| Ordinary lecturer sees the operational outcome only for an approved absence | D5 | `BP-BLUEPRINT-0532-001` | `BP-BLUEPRINT-0532-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-attendance-decisions-acceptance.spec.ts::BPB-TERTIARY-ATTENDANCE-DECISIONS acceptance BP-BLUEPRINT-0532-AC-001 Ordinary lecturer sees the operational outcome only for an approved absence` | new |
| Removing the grace and late policy leaves no default grace or late conversion | D5 | `BP-BLUEPRINT-0533-001` | `BP-BLUEPRINT-0533-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-attendance-decisions-acceptance.spec.ts::BPB-TERTIARY-ATTENDANCE-DECISIONS acceptance BP-BLUEPRINT-0533-AC-001 Removing the grace and late policy leaves no default grace or late conversion` | new |
| Engagement risk is not published without an approved model; approved output is minimum-cohort and contestable | D5 | `BP-BLUEPRINT-0538-001` | `BP-BLUEPRINT-0538-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-attendance-decisions-acceptance.spec.ts::BPB-TERTIARY-ATTENDANCE-DECISIONS acceptance BP-BLUEPRINT-0538-AC-001 Engagement risk is not published without an approved model; approved output is minimum-cohort and contestable` | new |
| Pending evidence or an appeal keeps the matching decision state instead of a raw percentage | D5 | `BP-BLUEPRINT-0539-001` | `BP-BLUEPRINT-0539-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-attendance-decisions-acceptance.spec.ts::BPB-TERTIARY-ATTENDANCE-DECISIONS acceptance BP-BLUEPRINT-0539-AC-001 Pending evidence or an appeal keeps the matching decision state instead of a raw percentage` | new |
| Admin title without the exception capability is denied; valid override enforces reason, evidence, expiry and separation of duties | D5 | `BP-BLUEPRINT-0540-001` | `BP-BLUEPRINT-0540-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-attendance-decisions-acceptance.spec.ts::BPB-TERTIARY-ATTENDANCE-DECISIONS acceptance BP-BLUEPRINT-0540-AC-001 Admin title without the exception capability is denied; valid override enforces reason, evidence, expiry and separation of duties` | new |
| Valid SMS code under a swapped SIM creates no presence | D5 | `BP-BLUEPRINT-0541-001` | `BP-BLUEPRINT-0541-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-attendance-decisions-acceptance.spec.ts::BPB-TERTIARY-ATTENDANCE-DECISIONS acceptance BP-BLUEPRINT-0541-AC-001 Valid SMS code under a swapped SIM creates no presence` | new |
| Biometric activation without measured evidence stays unavailable with the accessible path intact | D5 | `BP-BLUEPRINT-0542-001` | `BP-BLUEPRINT-0542-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-attendance-decisions-acceptance.spec.ts::BPB-TERTIARY-ATTENDANCE-DECISIONS acceptance BP-BLUEPRINT-0542-AC-001 Biometric activation without measured evidence stays unavailable with the accessible path intact` | new |
| Boundary cases must pass before each enabled operation | D5 | `BP-BLUEPRINT-0543-001` | `BP-BLUEPRINT-0543-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-attendance-decisions-acceptance.spec.ts::BPB-TERTIARY-ATTENDANCE-DECISIONS acceptance BP-BLUEPRINT-0543-AC-001 Boundary cases must pass before each enabled operation` | new |

**Adjacent existing tests (regression guards that must stay green; not anchors, because none proves its full AC):**

- D3 `BP-BLUEPRINT-0543-AC-001`: `JEST-CASE backend/src/attendance/attendance-bulk.service.spec.ts::AttendanceBulkService bulkUpsertEntries R9-11: a concurrent/offline replay of the same key upserts (no P2002 500)`
- D4 `BP-BLUEPRINT-0543-AC-001`: `JEST-CASE backend/src/attendance/attendance-mark-atomicity.spec.ts::bulk attendance commit atomicity allows a genuine retry after rollback and persists the complete roster`

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement Feature 86 (BPB-TERTIARY-ATTENDANCE-DECISIONS) from @features/feature-86-tertiary-attendance-decisions.md on branch `feature/86-tertiary-attendance-decisions` (start from current `dev`; short-lived feature branch; PR to `dev` only).

Read first: CLAUDE.md, docs/architecture/MASTERPIECE_WORKFLOW.md, docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md (clauses cited above), docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md and this file's Release Status section.

Layer order (graph packages): D1 specification trace -> D2 pure policy helper + its spec -> D3 backend operations, DTOs (class-validator), Swagger, migrations, generated-contract refresh -> D4 portal / native surfaces and controller contract tests -> D5 acceptance spec that exercises every scenario end to end.
Map every Gherkin scenario to its anchors in the Test Coverage Map and the machine-readable twin features/anchors/BPB-TERTIARY-ATTENDANCE-DECISIONS.json; every anchor must exist under exactly that file and full name. Write each test first, watch it fail, then implement.
Edit only the files declared in the task write_paths. Never hand-edit generated files or supabase/config.toml. Route all business data through NestJS; predicate tenant, school and resource scope explicitly on every Prisma query (service_role bypasses RLS). Keep god-file caps (services 200 lines, controllers 150).
Verification: check `docker info`, then `node scripts/canonical-backend-verification.mjs run` followed immediately by `check`; run `bash scripts/ci-local-gates.sh`; prove each new guard with a mutation (revert, fail, restore, pass).
If routes, payloads, schema or product rules change, update the OpenAPI export, docs/architecture references and the living reference in the same PR.
Complete the Definition of Done. Do not implement behaviour that is not in this spec; where this spec says OPEN, stop at the decision id and ask the owner.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-TERTIARY-ATTENDANCE-DECISIONS.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPB-TERTIARY-ATTENDANCE-DECISIONS`: `backend/src/attendance/tertiary-attendance-decisions.controller.ts`, `backend/src/attendance/tertiary-attendance-decisions.helper.ts`, `backend/src/attendance/dto/tertiary-attendance-decisions.dto.ts`

---

## Definition of Done

- [ ] every anchor in the Test Coverage Map implemented and passing in its canonical check (`CANONICAL-SPECIFICATION-V1` for D1, `CANONICAL-BACKEND-V1` for D2, `CANONICAL-MULTISURFACE-V1` for D3, D4 and D5, as declared in `PRODUCT_DEVELOPMENT_TASKS.json`)
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated through the pinned scripts (`cd backend && npm run swagger:export`), whole diff reviewed
- [ ] isolation / authorization negative tests pass (wrong tenant, wrong school leaf, wrong resource, stale role rank, revoked grant)
- [ ] UX states + accessibility verified (loading, empty, error, denied, conflict, offline/online-only); docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated; no claim beyond the Release Status section
- [ ] mutation proofs recorded: wire a percentage directly to `INELIGIBLE`, add a 15-minute grace default, let the requester approve their own exception, deliver a notice to an enrolment-inferred guardian; each makes its anchor fail and is restored
- [ ] appeal, decision-history, notice-delivery and restricted-evidence operations implemented with their denial (404 opacity) and pagination tests
- [ ] `bash scripts/ci-local-gates.sh` green and the canonical backend receipt `check` current for the exact tree; every `BP-GLOBAL-AC` A cell has evidence

---

## Out of Scope

- Capturing attendance, sessions and evidence signals (feature 85).
- Exam registration itself, venues, seats and results (feature 87) and course registration (feature 88).
- School-level (primary or secondary) absence notification and engagement analytics (school attendance and analytics lanes).
- Messaging provider integration, templates and delivery infrastructure (communication lanes; `BP-COMMS-*` rows disabled in release 1).
- Guardian linking and communication preferences (`BP-GUARDIAN-LINK-001`, disabled).
- Telemetry and consent for analytics (feature 83).
- Biometric hardware, vendor and template custody (separate future decision).

---

## Release Status

| Item | Status in FIRST_SCHOOL_PORTAL_V1 |
|------|----------------------------------|
| All 10 requirements | `FULL_SCOPE_PROPOSAL_UNAPPROVED`; **disabled**: the profile excludes tertiary institutions and has no guardian or learner logins (LB-04 Option A). |
| School neighbours | `BP-ATTENDANCE-*` (list A, school), `BP-ATTENDANCE-BULK-001` (list B), `BP-COMMS-*` and `BP-GUARDIAN-LINK-001` (disabled). The existing school behaviour of guardian notification on absent marks is gated by those rows. |
| Waiting on owners | Tertiary institution-type decision (LB-04 reversal), academic policy for eligibility and exceptions, provider/account/cost decisions for SMS/USSD, legal matrix. |
| Post-launch | Entire lane. |

Allowed claim: none.

**Activation blockers from the register (generated).** 10 of the 10 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

**Guiding question:** if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? The answer below is conditional on the owner actions named in Release Status; nothing here may be called FIXED-NOT-LIVE without a named owner action.

### 1. Specification integrity

**Objective evidence that this spec is the correct, current, complete-enough expression of the intended outcome:**
- The 10 ac_map entries were read verbatim from `PRODUCT_SPEC.md`; BLUEPRINT.md spans 4633 to 4738 are `ACCEPTED`; PLAN criteria SOURCE-BP-CAND-0530 to -0543 supply signals and recovery text.
- The live attendance and analytics code was read to record three concrete gaps (stored percentage, automatic guardian notification, ungated at-risk indicator) instead of assuming greenfield.
- Honest limit: no approved tertiary profile or academic policy exists; policy values are never supplied by this spec; no independent review has occurred.

**Falsifiers - evidence that would prove this specification wrong:**
- An institution's regulation makes a fixed attendance threshold an automatic bar: it must still arrive as an approved policy with notice and appeal, or FR-001 conflicts with the regulation.
- Counsel requires guardian notification for adult learners: the independent relationship model must carry it; otherwise FR-002 conflicts.
- A measured biometric pilot shows acceptable error and bias with an accessible fallback: FR-010 evidence list would be satisfied and activation may proceed under its own approvals.
- Boundary cases cannot be exercised on a representative low-end device: the offline portion needs a narrower claim.
- The engagement indicator proves useful and fair under review: it would need its own approved model and cohort rules, not the legacy code.

### 2. Implementation conformance

Traceability chain (requirement -> AC -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control):

| Requirement and AC | Decision | Implementation boundary | Independent evidence | Production signal | Recovery control |
|---|---|---|---|---|---|
| `0530-001`, `0531-001` | LB-07 pattern; academic policy (to be supplied) | `attendance/*`, D2 decision and notice functions | D2/D5 decision and notice cases | `attendance_denominator_incomplete`, `eligibility_review_age` | Linked correction; withdraw notice |
| `0532-001`, `0533-001` | policy (to be supplied) | record authz helper, session policy | field-allowlist and no-literal cases | `disclosure_denied` | Appeal retains lineage |
| `0538-001` | analytics approval (open) | analytics engagement (read-only reference) | suppression cases | `engagement_suppressed_total` | Human review |
| `0539-001`, `0540-001` | exam policy (feature 87/88) | university exams service/controller | six-state and exception cases | `eligibility_pending_age_seconds`, `exceptions_expired_total` | Supersede; expire |
| `0541-001`, `0542-001` | provider/cost decisions (open) | feature-phone endpoints (disabled) | swapped-SIM and evidence-missing cases | `feature_phone_rejected_total` | Disable channel |
| `0543-001` | activation evidence | boundary suite across registration and attendance | recorded outcomes per case | `boundary_cases_missing` | Block activation |

**Detect:** the plan signals attendance_denominator_incomplete, eligibility_review_age and disclosure_denied plus the metrics above; the no-literal guard and field-allowlist tests in CI.

**Contain:** per-operation manifest rows and emergency-disable key; provider key removal; suspend decisions using incomplete sources.

**Reverse:** Vercel rollback; decisions append-only; withdraw notices; recalculate corrected projections; retain notices and appeals.

A disabled profile row, release guard or kill switch contains current risk but is not conformance evidence for the code behind it: dormant admitted code stays in audit scope until independently verified, removed from the artifact or placed out of scope by an authorised disposition (current-impact versus activation reachability).

### 3. Completion path

| State | What makes it true for this feature |
|---|---|
| IMPLEMENTED | All 50 anchors exist in declared files; D2 helper and migrations in code. |
| VERIFIED | Canonical backend battery green with mutation proofs for each denial. |
| CODE-CONVERGED | Zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H across the attendance-decision paths. |
| RELEASE-READY | Only if a tertiary profile exists: approved academic policy, legal matrix, provider decisions, boundary-case evidence per enabled operation. |
| PRODUCTION-COMPLETE | Not applicable until enabled and observed; nothing in FIRST_SCHOOL_PORTAL_V1 depends on it. |

**Owned follow-ups:**
- Engineering: deprecate the stored attendance percentage as a decision source; keep school notification behaviour behind its rows.
- Owner: tertiary institution decision; academic policy values; provider decisions.
- Counsel: guardian disclosure for adult learners; engagement profiling.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
