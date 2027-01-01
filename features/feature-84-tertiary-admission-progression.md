# Feature: Tertiary Admission, Enrolment Identity and Progression to Award

**Feature ID:** 84
**BrightPath feature:** BPB-TERTIARY-ADMISSION-PROGRESSION
**Branch pattern:** `feature/84-tertiary-admission-progression`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Keep tertiary admission, enrolment, progression, standing, deferral, award and graduation as separate, auditable, policy-bound transitions: human conflict-checked admission decisions over exact qualification evidence, bounded waitlist offers, non-secret admission identifiers allocated only after enrolment, appealable standing and deferral decisions, and distinct award, ceremony, certificate and alumni-invitation states, with no example threshold, band or duration ever acting as a rule.
**Graph tasks:** PRODUCT-D1-BPB-TERTIARY-ADMISSION-PROGRESSION (spec) · PRODUCT-D2..D5-BPB-TERTIARY-ADMISSION-PROGRESSION (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-04](feature-04-admissions.md) `PRODUCT-D3-BPA-ADMISSIONS` (before this feature's D4/D5); [feature-05](feature-05-auth-ceremonies.md) `PRODUCT-D3-BPA-AUTH-CEREMONIES` (before this feature's D4/D5); [feature-14](feature-14-domain-persistence.md) `PRODUCT-D3-BPA-DOMAIN-PERSISTENCE` (before this feature's D4/D5); [feature-22](feature-22-learner-membership.md) `PRODUCT-D3-BPA-LEARNER-MEMBERSHIP` (before this feature's D4/D5); [feature-31](feature-31-record-boundaries.md) `PRODUCT-D3-BPA-RECORD-BOUNDARIES` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): Feature 87 (examination) supplies result and award sources; feature 88 (registration) supplies programme and period versions. Graph prerequisites below cover admissions, auth ceremonies, domain persistence, learner membership and record boundaries. Graph prerequisites (other feature lanes): `PRODUCT-D3-BPA-ADMISSIONS`, `PRODUCT-D3-BPA-AUTH-CEREMONIES`, `PRODUCT-D3-BPA-DOMAIN-PERSISTENCE`, `PRODUCT-D3-BPA-LEARNER-MEMBERSHIP`, `PRODUCT-D3-BPA-RECORD-BOUNDARIES`.
**Related:** PRODUCT_SPEC `BP-BLUEPRINT-0544-001`, `0546-001` (+ `-EQUIVALENCY`, `-INQUIRY`, `-WAITLIST`), `0547-001`, `0550-001`, `0551-001`, `0553-001`, `0554-001`, `0555-001` (+ `-ALUMNI-INVITE`, `-CEREMONY`, `-CEREMONY-ATTENDANCE`, `-CERTIFICATE`), `0556-001`; BLUEPRINT.md chapter 20 (sections Application Process, Year Advancement, Requirements Checking, Deferral Process); BP-TERTIARY-DECISION-CATALOGUE-BOUNDARIES-001; ADR-006, ADR-007; INV-AUTHZ-021, INV-AUTHZ-023, INV-CONC-002, INV-TIME-001, INV-TIME-006; owner decisions LB-04 (institution type), LB-07 (school policy values), LB-08; release profile FIRST_SCHOOL_PORTAL_V1 sections 1 and 3 (list C row `BP-PROGRESSION-*`)

---

## User Stories

### US-84.1: Tertiary lifecycle contracts stay distinct and policy-bound
**As a** registrar configuring a tertiary profile  
**I want to** admission, enrolment, progression, registration and examination to remain separately traceable with their own applicable policies  
**So that** a family label can never hide a missing outcome and a missing or stale policy refuses the dependent transition naming the policy

**Priority:** P1  
**Independent test:** Remove standalone admission, enrolment and progression ids from a reconciliation; coverage validation fails. Independently omit or stale the qualification, programme, grading, award, fee, accommodation and examination policy; each dependent transition refuses naming that policy  
**Acceptance scenarios:** see ### US-84.1 under Acceptance Criteria

### US-84.2: Human, conflict-checked admission decisions over exact evidence
**As a** admissions reviewer  
**I want to** to decide on the exact published criteria and permitted qualification evidence with a reasoned offer, refusal or request for evidence  
**So that** no opaque score decides, no unauthorised document field reaches me, and the applicant keeps notice and appeal even if their offer response is lost

**Priority:** P1  
**Independent test:** Assign a conflicted reviewer and invalid evidence, then drop the offer response; the decision is refused, a reasoned request-for-evidence outcome is retained and the response replays idempotently  
**Acceptance scenarios:** see ### US-84.2 under Acceptance Criteria

### US-84.3: Evaluate credential equivalency under its exact rule
**As a** credential evaluator  
**I want to** a versioned reasoned equivalency decision from exact credential provenance and programme criteria  
**So that** stale, disputed or substituted evidence stays pending or refused with safe reasons and a correction invalidates dependent admission evidence before enrolment

**Priority:** P1  
**Independent test:** Evaluate a valid verified credential, then substitute disputed evidence; the first passes, the second is refused; a correction appends a new decision and invalidates the dependent admission evidence  
**Acceptance scenarios:** see ### US-84.3 under Acceptance Criteria

### US-84.4: Discover programmes without creating membership
**As a** prospective applicant  
**I want to** to read only currently published programme offerings for my audience with minimum disclosure  
**So that** browsing neither creates an application or identity grant nor reveals other applicants

**Priority:** P2  
**Independent test:** Read a published offering as the intended applicant; unpublished, expired and wrong-audience offerings are unavailable and no membership exists afterwards  
**Acceptance scenarios:** see ### US-84.4 under Acceptance Criteria

### US-84.5: Bounded waitlist offers under an explicit fairness policy
**As a** admissions officer  
**I want to** at most one current time-bound offer when a place is released  
**So that** duplicate or lost delivery and expired responses neither enrol anyone nor erase another applicant's position

**Priority:** P2  
**Independent test:** Release one place observed by two workers; exactly one bounded offer exists and the remaining positions are intact after a lost notification  
**Acceptance scenarios:** see ### US-84.5 under Acceptance Criteria

### US-84.6: Stable non-secret admission identifiers
**As a** registrar  
**I want to** an admission number allocated atomically after enrolment commits, in the school-scoped versioned format  
**So that** uniqueness survives concurrency and later attribute changes and the number can never authenticate or authorise anyone

**Priority:** P2  
**Independent test:** Allocate concurrently, change nationality and department later, replay the allocation; identifiers are unique, unchanged and encode no sensitive attribute  
**Acceptance scenarios:** see ### US-84.6 under Acceptance Criteria

### US-84.7: Standing and probation are reasoned, appealable decisions
**As a** progression committee member  
**I want to** standing decisions to follow the approved rule and evidence with a support interval, notice and appeal  
**So that** no GPA threshold ever creates probation, reduced load or discontinuation automatically

**Priority:** P2  
**Independent test:** Supply a GPA below a sample threshold with no rule (nothing is created), then with the approved rule and calculated evidence (one reasoned decision with notice and appeal)  
**Acceptance scenarios:** see ### US-84.7 under Acceptance Criteria

### US-84.8: Deferral and reinstatement are versioned decisions
**As a** learner or deferral decision-maker  
**I want to** a deferral request to be decided by an authorised conflict-checked actor with reason, interval and consequences, and reinstatement to revalidate the current catalogue  
**So that** protected reasons stay minimal in ordinary status and no default duration is assumed

**Priority:** P2  
**Independent test:** Request a pause with a protected reason (ordinary status shows only minimal deferral state); reinstate after a catalogue change and observe prerequisite and availability revalidation  
**Acceptance scenarios:** see ### US-84.8 under Acceptance Criteria

### US-84.9: Clearance and award classification never rewrite academic truth
**As a** registrar  
**I want to** administrative clearance, lawful restrictions, award classification, rounding and repeat treatment to be versioned and separate from earned results  
**So that** unpaid obligations never delete a result and example bands never override the effective classification authority

**Priority:** P2  
**Independent test:** Keep an earned award with unpaid obligations (result retained, restriction needs policy, notice and appeal); apply example bands to a programme with another scale (example ignored, mixed versions rejected)  
**Acceptance scenarios:** see ### US-84.9 under Acceptance Criteria

### US-84.10: Award, ceremony, certificate and alumni invitation are separate states
**As a** registrar and graduate  
**I want to** graduation recorded without implying ceremony attendance, certificate issue or an alumni invitation, and certificates issued as verifiable content-addressed bytes  
**So that** each fact has its own authority, audience, idempotency and correction lineage

**Priority:** P3  
**Independent test:** Record graduation with no ceremony registration or alumni consent; no other state exists. Register, mark attendance from evidence, issue and correct a certificate; each stays independent and replays return the same result  
**Acceptance scenarios:** see ### US-84.10 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (`BP-BLUEPRINT-0544-001`; control prerequisite; full-scope proposal, outside the pilot subset): Tertiary admission, enrolment, progression, registration and examination MUST remain independently traceable requirements and operations; reconciliation that removes standalone admission, enrolment or progression ids MUST fail coverage validation. The applicable qualification, programme, grading, award, fee, accommodation and examination policy MUST be supplied by the approved profile; a missing or stale policy MUST refuse the dependent transition naming that policy, and no country or numerical example supplies a replacement.
- **FR-002** (`BP-BLUEPRINT-0546-001`; control prerequisite; full-scope proposal, outside the pilot subset): Admission review MUST be an auditable human decision: authorised, conflict-checked reviewers evaluate published criteria, credential provenance and any approved assessment or interview; an opaque score MUST NOT admit, reject or place an applicant; unauthorised supporting-document fields MUST be absent from the reviewer packet.
- **FR-003** (`BP-BLUEPRINT-0546-001`; control prerequisite; full-scope proposal, outside the pilot subset): A valid decision MUST retain reason, minimum-disclosure notice, expiry, correction and appeal; an offer response (accept, decline, request correction of the exact offer version) MUST be idempotent and MUST NOT by itself create enrolment or claim payment; a conflicted reviewer or invalid evidence MUST refuse the decision and retain a reasoned offer or request-for-evidence outcome.
- **FR-004** (`BP-BLUEPRINT-0546-EQUIVALENCY-001`; atomic requirement; full-scope proposal, outside the pilot subset): A conflict-checked authorised evaluator MUST record a reasoned, versioned equivalency decision from exact credential provenance and programme criteria; stale, disputed or substituted evidence MUST remain pending or refused with safe reasons; a correction MUST append a new decision and invalidate dependent admission evidence before enrolment.
- **FR-005** (`BP-BLUEPRINT-0546-INQUIRY-001`; atomic requirement; full-scope proposal, outside the pilot subset): An eligible prospective applicant MAY read only approved public or authorised programme information for the current admissions scope with minimum disclosure; unpublished, expired or wrong-audience information MUST be unavailable without disclosing applicant identities; inquiry MUST NOT create an application, membership or identity grant. The existing school admission endpoints are not reused implicitly for tertiary inquiry.
- **FR-006** (`BP-BLUEPRINT-0546-WAITLIST-001`; atomic requirement; full-scope proposal, outside the pilot subset): A separately authorised, versioned waitlist operation MUST apply the approved eligibility, fairness, expiry and capacity policy and retain appeal and response history. When two workers observe one released place, at most one current bounded offer MUST be issued under the configured priority rule; duplicate or lost delivery and expired responses MUST NOT enrol anyone or erase another applicant's position.
- **FR-007** (`BP-BLUEPRINT-0547-001`; control prerequisite; full-scope proposal, outside the pilot subset): An admission identifier MUST be stable, non-secret, school-scoped and allocated atomically only after the exact enrolment has committed, in the approved versioned format. Replay MUST return the same identifier; nationality, faculty, department, disability or any mutable or sensitive attribute MUST NOT be encoded; possession or predictability of the identifier MUST NOT authenticate a principal or grant learner-record access. Today admission numbers are client-supplied and only trimmed.
- **FR-008** (`BP-BLUEPRINT-0550-001`; atomic requirement; full-scope proposal, outside the pilot subset): Standing and probation MUST be reasoned, appealable decisions under an approved rule that defines calculation version, threshold, evidence, decision-maker, notice, support, review period, appeal, correction and discontinuation authority. A GPA below an example threshold with no rule or decision receipt MUST create no probation, reduced load or discontinuation; correction supersedes the version; discontinuation requires its own authority and is never a cache-derived side effect.
- **FR-009** (`BP-BLUEPRINT-0551-001`; atomic requirement; full-scope proposal, outside the pilot subset): Deferral MUST be a versioned decision with separately protected reason and evidence and an explicit return policy. Ordinary programme status MUST reveal only minimal deferral state; no default duration (such as two years) is assumed; the approved duration and the academic, access, fee and return consequences come from the programme and jurisdiction policy; history is immutable.
- **FR-010** (`BP-BLUEPRINT-0553-001`; atomic requirement; full-scope proposal, outside the pilot subset): Administrative clearance (debt, library, accommodation checkout, ceremony logistics) and lawful restrictions MUST be separate from earned academic results and learner rights; an earned award with unpaid obligations MUST retain academic truth, and any access restriction MUST require the exact independent policy, minimum impact, notice and appeal.
- **FR-011** (`BP-BLUEPRINT-0554-001`; atomic requirement; full-scope proposal, outside the pilot subset): Award classification, rounding, scale and repeat-course treatment MUST be versioned under the effective award authority; example bands MUST NOT override it; evaluating a repeated course and scores below, on and above a boundary MUST apply the exact repeat treatment and rounding version, retain prior result provenance, and reject missing or mixed policy versions.
- **FR-012** (`BP-BLUEPRINT-0555-001`; control prerequisite; full-scope proposal, outside the pilot subset): Award, ceremony eligibility and attendance, certificate issuance and alumni invitation MUST be distinct, idempotent states; recording graduation MUST imply none of the others; a ceremony request for the wrong audience or a changed school-local published interval MUST NOT register; a certificate MUST verify against its exact authoritative award date and version and issuer mechanism, and revoked or substituted issuer evidence MUST NOT validate a current issue while lawful historical verification and supersession stay attributable.
- **FR-013** (`BP-BLUEPRINT-0555-ALUMNI-INVITE-001`; atomic requirement; full-scope proposal, outside the pilot subset): An alumni invitation MUST be offered only under a separately authorised alumni purpose and recipient and channel decision, MUST NOT publish a profile or change academic truth, MUST be deniable after withdrawal and before queued dispatch, and ignoring, expiry or decline MUST create no directory, mentorship or fundraising grant.
- **FR-014** (`BP-BLUEPRINT-0555-CEREMONY-001`; atomic requirement; full-scope proposal, outside the pilot subset): An approved participant MUST register idempotently for one published ceremony version within its authorised audience, capacity and interval policy and MUST be able to cancel with retained history; repeated or lost registration responses MUST create one reservation; award creation alone creates no ceremony attendance.
- **FR-015** (`BP-BLUEPRINT-0555-CEREMONY-ATTENDANCE-001`; atomic requirement; full-scope proposal, outside the pilot subset): A separately authorised operator MUST record versioned ceremony attendance only from eligible participation and attributable check-in evidence; registration alone MUST NOT mark attendance; wrong ceremony or participant, a stale operator or a duplicate request MUST deny or return the same decision; correction appends provenance without changing the award or certificate.
- **FR-016** (`BP-BLUEPRINT-0555-CERTIFICATE-001`; atomic requirement; full-scope proposal, outside the pilot subset): A separately authorised issuer MUST sign and issue exact content-addressed certificate bytes from the authoritative award version with verification, correction and revocation lineage; a retry after response loss MUST return the same original bytes and issuer evidence; correcting the award source MUST create a linked superseding issue; a ceremony registration or a scanned seal MUST NOT issue a certificate.
- **FR-017** (`BP-BLUEPRINT-0556-001`; control prerequisite; full-scope proposal, outside the pilot subset): Deferral and reinstatement MUST be decided by a current, conflict-checked decision capability (a title or mutable status MUST NOT issue the decision) recording reason, effective interval, academic, fee and access consequences, accessible notice, appeal and immutable provenance; reinstatement MUST revalidate current programme availability, prerequisites and changed rules instead of toggling a status.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0544-001`, `BP-BLUEPRINT-0546-001`, `BP-BLUEPRINT-0547-001`, `BP-BLUEPRINT-0555-001`, `BP-BLUEPRINT-0556-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-BLUEPRINT-0546-EQUIVALENCY-001`, `BP-BLUEPRINT-0546-INQUIRY-001`, `BP-BLUEPRINT-0546-WAITLIST-001`, `BP-BLUEPRINT-0550-001`, `BP-BLUEPRINT-0551-001`, `BP-BLUEPRINT-0553-001`, `BP-BLUEPRINT-0554-001`, `BP-BLUEPRINT-0555-ALUMNI-INVITE-001`, `BP-BLUEPRINT-0555-CEREMONY-001`, `BP-BLUEPRINT-0555-CEREMONY-ATTENDANCE-001`, `BP-BLUEPRINT-0555-CERTIFICATE-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- Tertiary institutions (university, college, polytechnic, TVET) are outside FIRST_SCHOOL_PORTAL_V1: LB-04 Option A serves one primary or secondary day school, staff-only, with no applicant, learner or guardian logins. Every requirement here is `FULL_SCOPE_PROPOSAL_UNAPPROVED`; this spec makes no availability claim.
- The existing `university` module, `students`, `enrollments` and counselling `university_applications` are legacy school and counselling code. `university_applications` records a school learner's applications to OTHER universities (university name, country, programme applied) and is not an admissions office; it is not reused as the admission aggregate.
- Admission, enrolment, progression, registration and examination are independent contracts (`BP-BLUEPRINT-0544-001`). School-level admission operations (`BP-APPLICATION-SUBMIT-001`, `BP-ADMISSION-DECIDE-001`, `BP-OFFER-RESPOND-001`) are list B candidates for the school profile; tertiary reuse is not assumed (the plan states inquiry, equivalency and waitlist remain open until their own criteria).
- Country qualification systems, admission policy, grading, progression, award, fees and accommodations come only from an approved, versioned profile; no number, band, duration or threshold in BLUEPRINT.md is a default.
- All decisions in this feature are online ceremonies; applicants and learners are reached through the portal only after a separate identity and relationship profile exists.
- Programme and course versions (feature 88) and examination results (feature 87) are consumed as immutable versions; this feature never edits them.

## Edge Cases

- Applicant submits the same offer response twice, or the response is lost: one decision, same result.
- Reviewer is also the applicant's relative: refused as conflicted; the refusal is audited and the case reassigned.
- Supporting document contains a field outside the reviewer's permission: the field is absent from the packet, not masked in the UI.
- Credential issuer revoked after an equivalency decision: dependent admission evidence is invalidated before enrolment; after enrolment a linked correction is raised.
- Offer expires while the applicant is offline: the response is refused as expired; the offer can be reissued by an authorised decision.
- Two workers race one released place: one offer; the loser sees no position loss.
- Admission number requested before enrolment commits: refused; after commit, replay returns the same number.
- Learner changes nationality or department: the admission number is unchanged and never re-derived.
- GPA falls below a sample threshold with no standing rule: no state change, a "policy missing" signal only.
- Deferral requested with a protected health reason: only "deferred" and the interval appear in ordinary status; the reason is separately authorised.
- Reinstatement after the programme was withdrawn from the catalogue: refused with the exact reason; the original deferral history remains.
- Repeated course with a score exactly on a classification boundary: the versioned boundary rule decides; mixed rounding versions are rejected.
- Graduation recorded, certificate issued, then the award source is corrected: original bytes retained, linked superseding issue created.
- Alumni invitation queued, learner withdraws consent before dispatch: dispatch denies.
- Ceremony interval changes after registration: registrations for the old version are re-confirmed or cancelled with notice; none silently carry over.

## Success Criteria

- **SC-001**: Every one of the 16 ac_map entries has a D1 requirement-trace case and a distinct case in each of D2, D3, D4 and D5 named in the Test Coverage Map.
- **SC-002**: Removing any single applicable policy (qualification, programme, grading, award, fee, accommodation, examination) refuses exactly the dependent transition and names the policy in 100 percent of seeded cases.
- **SC-003**: No admission, rejection or placement is produced from an opaque score in the mutation suite; a score-only input is refused.
- **SC-004**: Under a 50-way concurrent release of one place exactly one current offer exists and no other applicant position changes.
- **SC-005**: Concurrent admission-number allocation of 1,000 enrolments yields 1,000 distinct identifiers with zero gaps attributable to retries and zero sensitive attributes encoded.
- **SC-006**: No standing, probation, discontinuation or clearance restriction is created without its decision receipt in the mutation suite.
- **SC-007**: Replaying certificate issuance, ceremony registration and invitation dispatch any number of times yields one effect each.
- **SC-008**: Anonymous or wrong-audience reads of programme information disclose no applicant identity and create no membership row.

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
| Applicant data | Applicants are not learners: application, evidence and offer records are scoped to the admissions case, the school leaf and the reviewer assignment; a reviewer sees only permitted fields. An applicant sees only own case. |
| Protected reasons | Deferral and probation reasons, health and family evidence are separately authorised sensitive records; ordinary status never exposes them. |
| Issuer authority | Certificate issuance and verification keys belong to the issuer capability, not to ceremony or registrar roles. |

---

## Key Entities

- **AdmissionCase**: applicant, programme offering version, qualification evidence versions, status (`SUBMITTED`, `UNDER_REVIEW`, `EVIDENCE_REQUESTED`, `OFFERED`, `WAITLISTED`, `REFUSED`, `OFFER_ACCEPTED`, `OFFER_DECLINED`, `EXPIRED`), version.
- **AdmissionDecision**: reviewer, conflict check receipt, criteria version, reason, notice reference, appeal window.
- **EquivalencyDecision**: credential provenance, programme criteria version, evaluator, outcome, supersedes.
- **ProgrammeInquiryView**: published offering projection for an audience; no identity data.
- **WaitlistPosition / WaitlistOffer**: priority basis (policy version), expiry, response history.
- **AdmissionIdentifier**: school id, format version, sequence value, allocated-at, enrolment reference.
- **ProgressionDecision** (`STANDING`, `PROBATION`, `DISCONTINUATION`): rule version, calculation evidence, decision-maker, support interval, notice, appeal, supersedes.
- **DeferralDecision**: requested-at, reason reference (protected), approved interval, consequences, outcome, supersedes.
- **ClearanceRecord**: kind (debt, library, accommodation, ceremony logistics), policy version, restriction scope, notice, appeal; independent of academic result.
- **AwardClassification**: scale, rounding, repeat treatment, boundary version; **Award**: immutable completion transition and authoritative date.
- **CeremonyVersion**, **CeremonyRegistration**, **CeremonyAttendance**, **Certificate** (content hash, issuer, supersedes), **AlumniInvitation** (purpose, recipient, channel, state).

---

## API Requirements

All operations are NestJS operations under the school-leaf scope; none exists in the release manifest of FIRST_SCHOOL_PORTAL_V1. Paths are proposed, not catalogued (`catalogue_operation_id` is assigned by the release-authority lane).

| Operation | Method and path | Authorization predicate |
|-----------|-----------------|-------------------------|
| Read published programme offerings (inquiry) | `GET /tertiary/programmes/published` | Public-or-authorised audience; minimum disclosure; paginated (`limit <= 100`); creates nothing |
| Submit application | `POST /tertiary/applications` | Verified applicant principal; idempotency key; DTO-validated minimum identity and evidence references |
| Assign reviewer / record admission decision | `POST /tertiary/applications/:id/decisions` | Reviewer capability + conflict check + criteria version; `baseVersion`; reason required |
| Record equivalency decision / correction | `POST /tertiary/equivalency-decisions` | Evaluator capability; exact credential and criteria versions; correction appends |
| Respond to offer | `POST /tertiary/offers/:id/responses` | The verified applicant for that offer version; idempotent; `409` expired |
| Waitlist release / offer | `POST /tertiary/waitlists/:id/offers` | Waitlist capability; policy version; at most one current offer |
| Enrol and allocate admission number | `POST /tertiary/enrolments` then server-side allocation | Enrolment capability; allocation only inside/after the committed enrolment; replay returns same id |
| Standing / probation / deferral / reinstatement decisions | `POST /tertiary/progression-decisions`, `/deferrals`, `/deferrals/:id/reinstatement` | Decision capability, conflict check, rule/policy version, notice and appeal fields |
| Clearance record / restriction | `POST /tertiary/clearances` | Clearance capability; restriction requires policy, notice, appeal |
| Award classification / award transition | `POST /tertiary/awards` | Award authority; versioned scale and rounding; immutable |
| Ceremony register / attendance / invite | `/tertiary/ceremonies/:id/registrations`, `/attendance`, `/tertiary/alumni-invitations` | Audience, interval and capacity policy; operator capability; idempotent |
| Certificate issue / verify / revoke | `POST /tertiary/certificates`, `GET /tertiary/certificates/:hash/verification` | Issuer capability; content-addressed; verification is public-minimum |

Errors: typed codes `POLICY_MISSING` (names the policy), `CONFLICT_OF_INTEREST`, `OFFER_EXPIRED`, `STATE_CONFLICT` (409 stale `baseVersion`), `IDEMPOTENCY_CONFLICT` (409 same key different payload), `NOT_AUTHORISED` (404 or 403 per resource opacity). Throttling (SECURITY_SPEC 1.2; named `@Throttle` per route, counters in the shared `PostgresThrottlerStorage`, fail closed when the store is unavailable): public inquiry 60 per minute and public certificate verification 30 per minute per normalised trusted-proxy address, with a global verification ceiling of 1,000 per hour; applicant submission and offer response 5 per minute per verified principal; staff decision routes 30 per minute per principal. Values are provisional until the enabling profile records its measurement (OPEN in Dependencies, Risks & Open Questions). Over-limit answers 429 with `Retry-After` and the same body shape for known and unknown certificate hashes. All mutations require `Idempotency-Key`; all lists paginate with cursor and `limit <= 100`.

**Policy functions (D2 helper, pure):** `policyForTransition(transition, profile)`, `admissionDecisionAllowed(decision, reviewer, evidence)`, `equivalencyValid(evidence, rule)`, `inquiryVisible(offering, audience, now)`, `waitlistOfferCount(position, policy)`, `admissionIdentifierAllowed(enrolment, format)`, `standingDecisionAllowed(rule, evidence)`, `deferralVisibility(status, viewer)`, `clearanceMayRestrict(policy)`, `classifyAward(scores, scaleVersion)`, `certificateVerifies(certificate, award, issuer)`.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI v7) staff screens under `/portal/tertiary/admissions`, `/progression`, `/graduation` (registrar, admissions reviewer, dean); applicant and learner screens belong to a later profile with learner identity. No native screen is required; ceremony check-in may use the native app later (operator field task, online-only decisions).

| View | Content and states |
|------|--------------------|
| Admissions queue | Paginated table of cases with status chips (text + icon), filter by programme and status, conflict badge; loading skeleton, empty ("No applications"), error with retry, denied (route absent). |
| Reviewer packet | Only permitted fields; criteria version shown; decision form with reason (required), outcome, notice preview; offline disabled; conflict banner blocks the form. |
| Offer / waitlist | Offer countdown in school local time, response history, waitlist position visible to staff only. |
| Admission number | Read-only after allocation; no edit control. |
| Case next step (PROVISIONAL, b0101) | On the case page the answer control asks for `tertiary.offer.respond` (offered, unexpired case) and the enrol control for `tertiary.enrolment.create` (accepted case). Decision id, offer version, applicant reference and case id come from server reads, the case by its id within the school; nothing is typed. One intent per school, case and content is kept through an unknown outcome, step-up and an undone edit; a coded refusal that saved nothing ends it. The server authorizes every call. |
| Progression | Standing decisions with rule version, evidence summary, support interval, appeal state; deferral shows minimal state, protected reason behind a separate permission. |
| Graduation | Award, clearance, ceremony, certificate and invitation as separate cards, never one status. |
| Certificate verification | Public-minimum page: valid, superseded, revoked, or not found, with issuer and award date. |
| Accessibility | WCAG 2.2 AA; keyboard-only decision flow; no colour-only status; countdowns announced via `aria-live=polite`; plain-language notices. |
| Low data | No auto-refresh faster than 60 s; certificate PDFs are capability links. |

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Release 1 adds no table. Enabling this lane requires migrations in `supabase/migrations/` (reversible, RLS enabled, `tenant_id` AND `organization_id` on every transactional table, composite same-leaf foreign keys):

| Table | Key rules |
|-------|-----------|
| `tertiary_admission_cases`, `tertiary_admission_decisions` | `(tenant_id, organization_id)`; decisions append-only with `base_version`; unique `(case_id, idempotency_key)` |
| `tertiary_equivalency_decisions` | `supersedes_id`; immutable; evidence versions referenced by hash |
| `tertiary_waitlist_positions`, `tertiary_waitlist_offers` | unique partial index guaranteeing at most one current offer per released place |
| `tertiary_admission_sequences` | per `(organization_id, format_version)` atomic sequence; allocation function runs inside the enrolment transaction |
| `tertiary_progression_decisions`, `tertiary_deferrals` | rule/policy version columns; protected reason in a separate restricted table |
| `tertiary_clearances` | independent of results; no foreign key that can cascade to an award |
| `tertiary_awards` | immutable completion transition; authoritative `awarded_on` date (school-local) plus `timestamptz` instant |
| `tertiary_ceremonies`, `_registrations`, `_attendance`, `_certificates`, `_alumni_invitations` | idempotency keys; certificate `content_sha256` unique; `supersedes_id` |

Constraints: dates `@db.Date` only for school-local calendar facts, instants `timestamptz` (INV-TIME-002); no cascade delete from learner to award or certificate; `Decimal` serialises to a JSON string; admission identifier excludes sensitive and mutable attributes by construction (non-secret namespace, non-sensitive year and opaque sequence only). Existing `admission_number_settings` (per-tenant counter) is superseded by the school-scoped versioned sequence.

---

## Security, Privacy & Offline

**Threats:** admission fraud and credential forgery; reviewer collusion or conflict; score-only automated decisions; applicant enumeration through inquiry; waitlist race and queue jumping; guessable admission numbers used as credentials; unauthorised disclosure of health or family deferral reasons; automatic GPA sanctions; clearance used to withhold earned results; forged or substituted certificates; replay of ceremony or invitation effects; mass export of applicant data.

**PII classes:** identity and contact, minors' data (some applicants), qualification evidence, health and family deferral reasons (sensitive), disability and nationality (never in identifiers), disciplinary and standing records.

**Audit events:** application submitted, reviewer assigned and conflict result, decision, offer issued and response, equivalency decision and correction, waitlist offer, enrolment, identifier allocated, standing, deferral, reinstatement, clearance, award, ceremony registration and attendance, certificate issued, corrected and revoked, invitation sent and withdrawn. Audit writes are atomic with the mutation.

**Offline:** Online-only unless a section says otherwise. Authoritative decisions, publications, custody events, settlement and capacity commits are connected ceremonies; a queued replay could apply stale authority (INV-AUTHZ-004). Read-only cached views, where a section permits them, are version-stamped, expire, are bound to the principal and school, and are purged or locked on logout, principal switch, revocation or device loss. Admission, progression, award, certificate and invitation operations are online-only; ceremony check-in capture may later be an allowlisted native intent that never marks attendance until the server accepts the evidence.

**Retention:** applicant, decision and award retention per the approved legal matrix (LB-08); certificates and awards are retained as institutional records; protected reasons follow their own retention.

---

## Non-Functional Requirements

| Area | Requirement |
|------|-------------|
| Latency | Queue list p95 <= 600 ms for 50 rows; decision write p95 <= 800 ms; certificate verification p95 <= 300 ms; waitlist offer creation p95 <= 500 ms under 50-way contention. |
| Data budget | Reviewer packets reference documents by capability link, not inline; list pages <= 100 rows and <= 150 KB. |
| Scale | Per institution: up to 20,000 applications per intake, 5,000 enrolments, 100 concurrent reviewers; identifiers sequence supports 10 million values. |
| Availability, RPO, RTO | Decisions and awards are authoritative records: RPO per OWNER-OPS-001 planning value; certificate verification degrades to "temporarily unavailable", never "valid" on failure. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent. |
| Localisation | Notices, certificate text and criteria in the institution's enabled locales only (none is claimed by this spec); multi-script names, long names and RTL must render; school-local dates and calendars (including non-Gregorian display) from the profile. |
| Accessibility | WCAG 2.2 AA; screen-reader order for the packet; notices available as accessible documents. |
| Retention | Per legal matrix; no default numbers. |

---

## Observability & Operations

- **Plan-declared production signals (SOURCE-BP-CAND-0544 to -0556):** `qualification_unresolved`, `offer_expired`, `progression_review_age`, `award_source_changed`.
- **Logs:** request id, route template, status, duration, release SHA, opaque ids; never applicant names, evidence content or reasons.
- **Metrics (bounded labels):** `admission_cases_open{status}`, `admission_decision_age_seconds`, `offers_expired_total`, `waitlist_offer_conflicts_total`, `admission_identifier_allocation_retries_total`, `progression_policy_missing_total{policy}`, `certificate_verification_total{result}`, `clearance_restrictions_active`.
- **Alerts:** any identifier allocation failure and any award source change after certificate issue page at the first occurrence; decisions older than the profile review age raise a ticket (the profile supplies the age; with none supplied the transition is refused as `POLICY_MISSING`, never defaulted); `progression_policy_missing_total` above 0 in production raises a ticket; certificate verification `result=invalid` above 5 percent of verifications over 1 hour raises a ticket (provisional, replaced by the enabling profile's measured threshold).
- **Audit search:** by case, decision, certificate hash and actor (`BP-AUDIT-SEARCH-001`).
- **Runbooks:** reopen a decision with a linked correction, supersede a certificate, release or expire a waitlist offer, recover a failed identifier allocation.
- **Support tooling:** read-only case timeline for authorised staff; no direct row edits.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Recovery |
|---------|-----------|------------------------|----------|
| Offer response lost | Idempotent replay | "Response received" on retry | Same decision returned |
| Provider outage on notice | Delivery state `PENDING` | Decision stands; notice marked pending | Retry delivery; decision never reissued |
| Partial write across decision and notice | Transaction boundary | Decision committed or not, never half | Replay by idempotency key |
| Duplicate request | Idempotency key | Same result | None |
| Concurrent edit of a case | `baseVersion` | Conflict banner | Reload and re-decide |
| Waitlist race | Unique partial index | Loser sees "no current offer" | Next offer by priority |
| Identifier allocation conflict | Sequence function | Enrolment succeeds, identifier assigned once | Retry returns same value |
| Revoked reviewer mid-decision | Per-request grant check | Denied | Reassign |
| Award source corrected after certificate | `award_source_changed` | Linked superseding issue offered | Issue linked certificate; originals retained |
| Verification service down | Health check | "Verification unavailable" | Retry; never "valid" |

---

## Rollout, Migration & Feature Flags

- **Release-profile gating:** disabled in FIRST_SCHOOL_PORTAL_V1 (primary or secondary day school only). A future tertiary profile enables exact operations, never the whole suite by taxonomy (BP-CAND-0495); each operation needs its capability owner and manifest row.
- **Migration order:** expand (new tables and school keys with RLS) -> backfill school keys on `university_*`/enrolment tables from the single leaf of the tenant -> deploy readers/writers behind the manifest row -> contract (remove tenant-only paths, retire `admission_number_settings`). Reversible by feature-row disable; backfills are idempotent.
- **Import from existing systems:** legacy admission numbers are imported as opaque `legacy` identifiers with their original value retained and are never re-derived.
- **Flag and kill switch:** per-operation manifest rows; emergency-disable key stops all tertiary operations without data loss.
- **Rollback plan:** Vercel rollback; expand steps stay; operations disabled by manifest; no destructive down migration for awards or certificates.

---

## Dependencies, Risks & Open Questions

| Kind | Item | Mitigation or owner |
|------|------|---------------------|
| Upstream | Admissions lane (`BPA-ADMISSIONS`), learner membership, domain persistence, record boundaries | Consumed as written; this feature does not duplicate them. |
| Upstream | Feature 88 programme/course versions; feature 87 result sources | Immutable version references only. |
| Downstream | Transcript, graduation and alumni lanes consume the award and certificate | Award is immutable; corrections append. |
| Risk | Legacy `university` module treats tenant as the only scope | Migration adds school key; operations disabled until done. |
| Risk | Client-supplied admission numbers collide or leak meaning | Server-side allocation; legacy numbers kept opaque. |
| Risk | Example thresholds leaking into code | Policy functions take a profile object; tests assert no literal 2.0, 75 or 2-year constants. |
| Open question | Is any tertiary profile planned? | Owner, LB-04 (reversal rule), post-launch. |
| Open question | Country qualification and grading authorities | Owner and counsel; blocks any tertiary enablement. |
| Open question | OPEN: provisional throttle and alert values in API Requirements and Observability | Technical owner with the operations owner, due before any tertiary profile is approved; recommended default: keep the stated values and lower, never raise, after measurement. |

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-34** (DECIDED-PENDING-EVIDENCE). Rate-limit calibration: every provisional per-operation throttle a spec introduces (04, 08, 24, 28, 29 FR-032, 44, 54, 59, 64, 68, 69 FR-012, 75, 84, 89) plus the live tiers. **Decided value:** Adopt each spec's stated value as the provisional planning value, implemented as a per-route @Throttle override read from configuration, on the shared PostgresThrottlerStorage across Vercel instances, fail-closed on counter-store failure, answering 429 with Retry-After and a neutral body. Live tiers stay short 5/1 s, medium 30/10 s, long 120/60 s. Calibration rule: after the LB-34 staging load run a value may be lowered freely and raised only by a recorded decision citing the measurement; final values are frozen in the release receipt. Named values: alumni writes 20/min per principal and 300/h per tenant (44); payroll 10/10/5 per principal per hour (29); LMS offline preload 10/h and renewals 30/h per principal (69); provider prompts 3 per payer per 10 min, 30 per tenant per min, payouts/mandates 10 per approver per hour (75); barcode lookups 60/min per principal (59). Evidence that changes it: the LB-34 staging load run (150 staff on one address, credential-stuffing test).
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
- Policy matrix: for each applicable policy (qualification, programme, grading, award, fee, accommodation, examination) a case omits it and a case stales it; the dependent transition refuses naming the policy.
- Reviewer packet: field-level allowlist test proves unauthorised document fields are absent from the response object, not hidden by the client.
- Concurrency: 50-way waitlist release; 1,000-way identifier allocation; duplicate offer response; all verified on real PostgreSQL.
- No-literal guard: a static test fails the build if code contains example constants (GPA 2.0, 75 percent, two years, KES amounts) outside fixtures.
- Idempotency: certificate issue, ceremony register, invitation dispatch each replayed 10 times yield one effect.
- Existing suites to keep green: `enrollments/*` (serializable transaction, concurrency, liveness), `students/*enroll*`, `students-transcript*`.

---

## DevSecOps & Supply Chain

**STRIDE per operation**

| Operation or flow | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
|-------------------|----------|-----------|-------------|------------------------|-------------------|------------------------|
| Application and evidence upload | Verified applicant identity | Hash-referenced evidence | Submission receipt | Quarantined documents, field allowlists | Size and rate limits | No reviewer elevation |
| Admission decision | Reviewer identity from session | Append-only decisions, `baseVersion` | Decision and conflict audited | Minimum disclosure notice | Queue bounds | Conflict check, separation of duties |
| Inquiry (public) | Source throttle | Read-only | Access logs without identities | No applicant data, no enumeration | Rate limit, caching | None |
| Admission identifier | Opaque sequence | Allocation function only | Allocation audited | No encoded attributes | Sequence contention bounded | Identifier is never a credential |
| Certificate issue and verify | Issuer key custody | Content-addressed bytes, signatures | Issue/revoke audited | Verification returns minimum fields | Verification rate limit | Issuer capability separate |

**Standards mapping:** OWASP ASVS V2 (authentication), V3 (session), V4 (access control), V7 (error handling and logging), V8 (data protection), V13 (API); OWASP API Top 10 2023 API1 (object-level authorization), API2 (authentication), API3 (property-level authorization), API4 (resource consumption), API5 (function-level authorization), API6 (sensitive business flows), API8 (misconfiguration), API9 (inventory). Each is exercised by at least one anchor or a recorded N/A reason.

**Scanners and rules:** Semgrep rules live in `.claude/semgrep/brightpath-invariants.yml`; any new invariant check is added there and the ratchet baseline (`.semgrep-baseline`) may only fall. SAST, dependency, secret and licence scans run on push to `main` per the owner CI policy; a scanner with a missing target or suppressed exit is a failure (INV-SEC-017). DAST only against an explicit allowlisted non-production origin (INV-SEC-019).

**Secrets:** never in code, migrations, fixtures or logs (INV-SEC-001, INV-SEC-005); provider keys live in the platform secret store with a rotation owner; verification masks `backend/.env` and admits no application environment; no live Supabase mutation by an agent (owner rule G-18).

**Dependencies:** no new runtime dependency is added unless listed below; any addition needs licence, maintenance, CVE policy and lockfile review (INV-SEC-016) and a frozen `pnpm-lock.yaml`.

**Supply chain and release:** the release artifact is immutable and content-addressed; the exact artifact digest and profile id bind the security verdict (ADR-007, `BP-RELEASE-ARTIFACT-001`); SBOM and signature impact: none added by this feature beyond the standard pipeline.

**Least privilege:** the backend connects as `service_role` and bypasses RLS, so every query carries explicit tenant, school and resource predicates; RLS independently protects non-bypassing roles; no client receives a service key.

**Feature-specific:**
- Issuer signing keys live in the approved key custody (KMS) per ADR-007 design; no key in code or fixtures.
- Public verification endpoint is rate limited and returns the same shape for unknown and revoked hashes except the explicit status.
- No new runtime dependency; PDF generation reuses the existing report/transcript pipeline.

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
- `backend/src/enrollments/*` (serializable transaction runner, concurrency arbitration, target liveness), `backend/src/students/*` (enrol ops, membership release, admission-number helper, transcript service), `backend/src/university/*` (authorization context helper, registrar dashboard).
- Shared idempotency, audit and organization-scope helpers; the D2 policy helper `backend/src/common/graph-tertiary-admission-progression-policy-helper.ts` for pure rules.
- Existing counselling `university_applications` is NOT reused for admissions.

**Feature-specific:**
- Keep each service under 200 lines by splitting decision, equivalency, waitlist, progression and award logic into helpers; one controller per aggregate under 150 lines.
- Name operations after outcomes (`recordAdmissionDecision`, `allocateAdmissionIdentifier`); no generic `updateStatus`.

---

## UX Content, Design System & Accessibility

- **Design system:** web uses MUI v7 only, styled with `sx` or `styled()`, theme tokens for colour, spacing and typography (no Tailwind in new web code); native uses Material 3 / Cupertino widgets and no WebView.
- **Information architecture:** each view has one primary action, breadcrumbs for nested views, and a visible state banner for denied, stale, conflict, offline and indeterminate cases; navigation absent for unauthorised routes is presentation only.
- **Copy and microcopy:** plain language at roughly grade 8, active voice, errors say what happened and what to do next ("Reload to see the latest version"), never blame the user, never expose codes or identifiers; destructive actions name the effect and require a typed confirmation where the invariants say so.
- **Localisation and RTL readiness:** all strings are message keys with ICU plural and date formats; layouts use logical properties (start/end) so RTL scripts work; English is the only enabled locale at release 1 (OWNER-UX-001) and others are candidates, not claims; school-local dates, times and currency formats come from the tenant profile.
- **Responsive and low bandwidth:** layouts reflow from 360 px; no horizontal page scroll; lists paginate; images are optional; no auto-refresh faster than 60 s; works on a 2-3 GB RAM Android phone over 3G within the data budget.
- **WCAG 2.2 AA:** keyboard operation and visible focus, screen-reader names and landmarks, `aria-live` for async results, contrast >= 4.5:1 text and 3:1 UI, touch targets >= 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception), status never by colour alone, reduced-motion respected. Tested with automated axe checks in Vitest/Playwright and a manual keyboard and screen-reader pass recorded as release evidence.

**Feature-specific:**
- Decision notices state outcome, reason in plain language, what to do next and how to appeal, without disclosing other applicants or protected evidence.
- Admission number is shown as an identifier with the note "This number does not log you in or give access to records".
- Standing and deferral screens avoid stigmatising words; "support interval" not "warning".
- Certificates show the issuer, award date and a verification address; verification page wording: "This certificate is valid / replaced by a newer version / withdrawn".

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
- Applicants and learners include minors; tertiary enrolment does not imply guardian entitlement; guardian disclosure is a separate authorised relationship.
- Admission evidence and deferral reasons are sensitive; stored by reference, minimum fields, partitioned; retention per legal matrix.
- Automated decision-making: score-only high-impact decisions are prohibited; every decision has a human actor, reason and appeal (BLUEPRINT 20, BP-AFR policy).
- Cross-border credential evaluation may transfer data to issuers; each issuer integration is a processor fact for counsel.

---

## Documentation & Support

- **API documentation:** Swagger decorators on every new or changed endpoint; `backend/openapi.json` regenerated through `npm run swagger:export`; generated TypeScript and Dart projections refreshed through the pinned scripts.
- **Living references:** update `docs/architecture/ROUTE_CLASSIFICATION.md` when a route changes surface; `docs/architecture/RBAC.md` when a capability changes; the release profile and `PRODUCT_REQUIREMENT_REGISTER.csv` status through the governed rebind, never by hand-editing receipts.
- **Operator and teacher guides:** a short task-based guide in `docs/` for each affected role, in plain language, with screenshots only when the screen exists.
- **Runbooks:** each new operational failure mode gets an entry under `docs/ops/RUNBOOKS/` with detection, containment and recovery.
- **Release notes:** one entry in `CHANGELOG.md` per shipped behaviour change, naming the release profile and the feature.
- **Training and support routes:** support requests route to the solo operator in release 1 (OWNER-OPS-001); the support macro names the exact journey and the known limits.

**Feature-specific:**
- Registrar guide: admissions, equivalency, waitlist, progression, deferral, clearance, award, ceremony, certificate; each with the policy it needs.
- Policy configuration guide: which approved profile documents must exist before each transition works.
- Public guide for applicants (later profile): what browsing does and does not create.

---

## Blueprint Reconciliation

**BLUEPRINT.md spans behind this feature** (all `ACCEPTED`, `owner_decision` none):

| Span | Line | Section | Candidate | Requirements |
|------|------|---------|-----------|--------------|
| BP-SPAN-0899 | 4752 | 20 Student Academic Lifecycle (Tertiary) | BP-CAND-0544 | `BP-BLUEPRINT-0544-001` |
| BP-SPAN-0903 | 4775 | Application Process | BP-CAND-0546 | `BP-BLUEPRINT-0546-001`, `BP-BLUEPRINT-0546-EQUIVALENCY-001`, `BP-BLUEPRINT-0546-INQUIRY-001`, `BP-BLUEPRINT-0546-WAITLIST-001` |
| BP-SPAN-0906, 0908 | 4803, 4809 | Application Process | BP-CAND-0547 | `BP-BLUEPRINT-0547-001` |
| BP-SPAN-0915 | 4841 | Year Advancement | BP-CAND-0550 | `BP-BLUEPRINT-0550-001` |
| BP-SPAN-0917, 0919 | 4848, 4855 | Year Advancement | BP-CAND-0551 | `BP-BLUEPRINT-0551-001` |
| BP-SPAN-0922 | 4878 | Requirements Checking | BP-CAND-0553 | `BP-BLUEPRINT-0553-001` |
| BP-SPAN-0924 | 4887 | Requirements Checking | BP-CAND-0554 | `BP-BLUEPRINT-0554-001` |
| BP-SPAN-0927 | 4898 | Requirements Checking | BP-CAND-0555 | `BP-BLUEPRINT-0555-001`, `BP-BLUEPRINT-0555-ALUMNI-INVITE-001`, `BP-BLUEPRINT-0555-CEREMONY-001`, `BP-BLUEPRINT-0555-CEREMONY-ATTENDANCE-001`, `BP-BLUEPRINT-0555-CERTIFICATE-001` |
| BP-SPAN-0929 | 4914 | Deferral Process | BP-CAND-0556 | `BP-BLUEPRINT-0556-001` |

**Contradictions and resolutions**

| # | Conflict | Resolution |
|---|----------|------------|
| 1 | BLUEPRINT 20 shows a GPA below 2.0 as the standing example (line 4841 says it "cannot automatically impose a high-impact state"); older text elsewhere reads as a rule. | Resolved: example, non-normative per BP-CAND-0550; standing requires an approved rule and decision receipt (FR-008). |
| 2 | BLUEPRINT 20 gives a two-year deferral maximum (line 4855) as an example. | Resolved: example only; duration comes from programme and jurisdiction policy (FR-009). |
| 3 | BLUEPRINT 20 lists historical award bands (line 4887). | Resolved: historical examples; the effective classification authority is versioned (FR-011). |
| 4 | BLUEPRINT admission-number example (`UON/2024/000001`, line 4805) shows institution namespace, year and opaque sequence; lines 4803 and 4809 make formatting versioned profile policy and forbid mutable or sensitive attributes. | Resolved: the example is non-normative; a versioned format MAY use a non-secret namespace, a non-sensitive year and an opaque sequence, and MUST NOT encode faculty, department, disability, nationality or any mutable or sensitive attribute (FR-007). |
| 5 | The PLAN reuses school admission endpoints for tertiary applications while inquiry, equivalency and waitlist stay open (SOURCE-BP-CAND-0545). | Resolved here: each of inquiry, equivalency and waitlist has its own operation and AC; reuse of school endpoints is not assumed. OPEN only for whether the school lane (`BP-APPLICATION-SUBMIT-001`) may host tertiary applications: decision LB-07/LB-04 follow-up. |
| 6 | The release profile serves one primary or secondary school; this feature is tertiary. | Resolved: all rows are disabled; recorded in Release Status; no availability claim (LB-04). |
| 7 | Existing `university_applications` looks like admissions but records applications to other institutions. | Resolved: documented as counselling data; not reused. |
| 8 | Qualification systems, regulators and fee rules are named only as examples. | OPEN: approved country/institution profile, decision LB-08 and a future institution-type owner decision; blocks any enablement. |

---

## Acceptance Criteria (Gherkin)

Anchors named in the Test Coverage Map are `JEST-CASE <file>::<describe> <it>` strings (Jest full name = describe path and test name joined by one space). Every scenario below cites its PRODUCT_SPEC acceptance id and requirement id; control prerequisites are written as verification-gate behaviour.

### US-84.1 — Tertiary lifecycle contracts stay distinct and policy-bound

#### Scenario: Missing or stale tertiary policy refuses the dependent transition naming the policy (BP-BLUEPRINT-0544-AC-001 / BP-BLUEPRINT-0544-001)
*   **Given** a tertiary reconciliation where standalone admission, enrolment and progression ids are removed
*   **And** independently omitted or stale qualification, programme, grading, award, fee, accommodation and examination policies
*   **When** coverage validation runs and each dependent transition is attempted
*   **Then** coverage validation fails because the outcomes cannot disappear into a family label
*   **And** each dependent transition refuses and identifies the missing policy
*   **And** no country or numerical example supplies a replacement rule

---

### US-84.2 — Human, conflict-checked admission decisions over exact evidence

#### Scenario: Conflicted reviewer and invalid evidence are refused while the offer response is lost (BP-BLUEPRINT-0546-AC-001 / BP-BLUEPRINT-0546-001)
*   **Given** a conflicted reviewer assigned to an applicant
*   **And** invalid qualification evidence
*   **And** the offer response is lost in transit
*   **When** the decision is attempted and the response is retried
*   **Then** the unauthorised decision is refused
*   **And** a reasoned offer or request-for-evidence outcome is retained
*   **And** the response replays idempotently
*   **And** an assessment or interview reviewer applies only the exact published criteria and permitted qualification evidence under current conflict-checked authority
*   **And** an opaque score cannot admit, reject or place
*   **And** unauthorised document fields are absent from the reviewer packet
*   **And** a valid decision retains reason, notice and appeal

---

### US-84.3 — Evaluate credential equivalency under its exact rule

#### Scenario: Equivalency decision from exact provenance; stale or substituted evidence stays pending (BP-BLUEPRINT-0546-EQUIVALENCY-AC-001 / BP-BLUEPRINT-0546-EQUIVALENCY-001)
*   **Given** a valid verified credential and an applicable programme criterion
*   **And** stale, disputed or substituted evidence in separate cases
*   **When** the evaluator records decisions and later a correction
*   **Then** the valid credential is evaluated under its exact rule
*   **And** stale, disputed or substituted evidence remains pending or refused with safe reasons
*   **And** the correction appends a new decision and invalidates dependent admission evidence before enrolment

---

### US-84.4 — Discover programmes without creating membership

#### Scenario: Intended applicant reads a published offering; other audiences get nothing (BP-BLUEPRINT-0546-INQUIRY-AC-001 / BP-BLUEPRINT-0546-INQUIRY-001)
*   **Given** a currently published programme offering for audience A
*   **And** an unpublished, an expired and a wrong-audience offering
*   **When** the intended applicant and other callers browse
*   **Then** the intended applicant can read the published offering
*   **And** unpublished, expired or wrong-audience information is unavailable without disclosing applicant identities
*   **And** browsing creates no application, membership or identity grant

---

### US-84.5 — Bounded waitlist offers under an explicit fairness policy

#### Scenario: Two workers observe one released place and one bounded offer is issued (BP-BLUEPRINT-0546-WAITLIST-AC-001 / BP-BLUEPRINT-0546-WAITLIST-001)
*   **Given** one released programme place
*   **And** two workers observing it concurrently
*   **And** a configured priority rule and expiry
*   **When** both attempt to issue an offer and a delivery is duplicated or lost and a response expires
*   **Then** at most one current bounded offer exists under the priority rule
*   **And** duplicate or lost delivery does not enrol anyone
*   **And** expired responses neither enrol nor erase another applicant's position

---

### US-84.6 — Stable non-secret admission identifiers

#### Scenario: BM-348-AC1 — Programme enrolments (PROVISIONAL)
*   **Given** a stored school `tertiary.enrolment.create` grant and proven second factor, never a support session, list that school's accepted unenrolled cases and committed enrolments by page.
*   **When** the applicant and offering references are the exact learner and academic programme ids in that school, show their names and commit once; refuse missing, mismatched, self or ambiguous identities.
*   **Then** create the active student programme membership at commitment, preserving the academic programme id in the legacy programme relation. Allocate the admission identifier only afterwards; a pending number is retryable. A discontinuation closes the unique active membership in the same transaction; ambiguity refuses the decision.
*   **J094-AC5** Recheck the named school grant and second factor after locking in each enrolment or allocation transaction. An unaccepted offer refuses before effects and frees the request. Legacy enrolment always refuses and directs the caller to Programme enrolments.
*   **J094-AC6** Require the specific stored school duty for standing, probation and discontinuation. Resolve learner identity from the stored school record and refuse self-action even if the caller omits or changes the linked user.
*   **J094-AC7** A named school holder performs each prerequisite (policies and offerings take two holders, J094-AC8): `tertiary.policy.publish`, `tertiary.programme.publish`, `tertiary.programme.inquiry`, `tertiary.application.submit`, `tertiary.application.review` and `tertiary.offer.respond`. Require second factor for publishing, submitting and recording responses. Re-read the corresponding grant before writing. A role label is insufficient.
*   **J094-R2 (PROVISIONAL)** Use the acting school and stored grants for queue and offer reads. Resolve the applicant from stored learner and principal links, never let a conflicted actor see evidence or act for themselves, and refuse decisions on unresolved identity. Recheck active eligibility for numbers. Recheck live session assurance after the grant lock including replay. A missing or stale policy refusal is audited independently and releases the request key.

#### Scenario: Concurrent admission numbers stay unique and encode no mutable attribute (BP-BLUEPRINT-0547-AC-001 / BP-BLUEPRINT-0547-001)
*   **Given** concurrent enrolments needing admission numbers
*   **And** a learner whose nationality and department change later
*   **When** identifiers are allocated after enrolment commits, replayed, and attributes change
*   **Then** uniqueness persists
*   **And** no sensitive or mutable attribute is encoded
*   **And** allocation happens only after the exact enrolment commits in the school-scoped format version
*   **And** replay returns the same identifier
*   **And** possession or predictability of the identifier authenticates no principal and grants no record access

---

### US-84.7 — Standing and probation are reasoned, appealable decisions

#### Scenario: GPA below a sample threshold creates no sanction without a standing rule and receipt (BP-BLUEPRINT-0550-AC-001 / BP-BLUEPRINT-0550-001)
*   **Given** a GPA below a sample threshold and no standing rule or decision receipt
*   **And** separately, the approved rule with exact calculated evidence
*   **When** standing is evaluated and a current conflict-checked actor records a decision
*   **Then** without the rule no probation, reduced load or discontinuation is created
*   **And** with the rule one reasoned decision, support interval, notice and appeal is recorded
*   **And** correction supersedes the version
*   **And** discontinuation requires its separate authority and is never a cache-derived side effect

---

### US-84.8 — Deferral and reinstatement are versioned decisions

#### Scenario: Deferral with protected reasons exposes only minimal ordinary status (BP-BLUEPRINT-0551-AC-001 / BP-BLUEPRINT-0551-001)
*   **Given** a pause request with protected health or family reasons
*   **And** an approved programme policy with duration and consequences
*   **When** the deferral is requested, decided and read through ordinary programme status
*   **Then** ordinary status reveals only minimal deferral state
*   **And** no two-year or other default duration is assumed
*   **And** the approved duration and academic, access, fee and return consequences are applied
*   **And** history is immutable and the minimum reason is shown only to its authorised audience for the approved retention

#### Scenario: Reinstatement revalidates the changed catalogue and consequences (BP-BLUEPRINT-0556-AC-001 / BP-BLUEPRINT-0556-001)
*   **Given** a deferred learner
*   **And** the programme catalogue changed since the deferral
*   **And** a current conflict-checked decision capability versus a title or mutable status
*   **When** a deferral is decided and reinstatement is requested
*   **Then** prerequisites, current programme availability and consequences are revalidated, not toggled
*   **And** the decision retains reason, interval, academic, fee and access consequences, notice, appeal and provenance
*   **And** a title or mutable status cannot issue the decision

---

### US-84.9 — Clearance and award classification never rewrite academic truth

#### Scenario: Earned award survives unpaid obligations; restrictions need their own policy (BP-BLUEPRINT-0553-AC-001 / BP-BLUEPRINT-0553-001)
*   **Given** an earned award
*   **And** unpaid separate obligations (fees, library, accommodation checkout)
*   **When** clearance is evaluated and a restriction is proposed
*   **Then** academic truth is retained and reported separately from clearance
*   **And** any access restriction requires the exact independent policy, minimum impact, notice and appeal
*   **And** no transcript or learner right is silently suppressed

#### Scenario: Example award bands never override the effective classification authority (BP-BLUEPRINT-0554-AC-001 / BP-BLUEPRINT-0554-001)
*   **Given** a programme with a different scale and rounding policy
*   **And** a repeated course and scores below, on and above the approved boundary
*   **When** classification is computed
*   **Then** the example bands are ignored
*   **And** the exact repeat treatment and rounding and scale version are applied under current award authority
*   **And** prior result provenance is retained
*   **And** missing or mixed policy versions are rejected

---

### US-84.10 — Award, ceremony, certificate and alumni invitation are separate states

#### Scenario: Graduation implies no ceremony, attendance, certificate or invitation (BP-BLUEPRINT-0555-AC-001 / BP-BLUEPRINT-0555-001)
*   **Given** graduation recorded without ceremony registration or alumni consent
*   **And** a ceremony request for the wrong audience or a changed school-local interval
*   **And** an issued certificate and a revoked or substituted issuer evidence
*   **When** states are read, registration attempted and the certificate verified
*   **Then** no attendance, certificate or invitation state is implied and issued documents keep separate provenance
*   **And** the wrong-audience or changed-interval request cannot register
*   **And** the certificate verifies against its exact award date, version and issuer mechanism
*   **And** revoked or substituted issuer evidence cannot validate a current issue while lawful historical verification and supersession stay attributable

#### Scenario: Alumni invitation is bounded and withdrawable before dispatch (BP-BLUEPRINT-0555-ALUMNI-INVITE-AC-001 / BP-BLUEPRINT-0555-ALUMNI-INVITE-001)
*   **Given** a valid bounded invitation under its approved purpose, recipient and channel
*   **When** the invitation is queued, then withdrawn before dispatch, and separately ignored, expires or is declined
*   **Then** dispatch after withdrawal is denied
*   **And** ignoring, expiry or decline creates no directory, mentorship or fundraising grant
*   **And** no profile is published and academic truth is unchanged

#### Scenario: Ceremony registration is idempotent and award alone creates no attendance (BP-BLUEPRINT-0555-CEREMONY-AC-001 / BP-BLUEPRINT-0555-CEREMONY-001)
*   **Given** an awarded learner and a published ceremony version with audience, capacity and interval
*   **When** the learner registers, repeats the request after a lost response, and cancels
*   **Then** one reservation exists
*   **And** cancellation retains history
*   **And** award creation alone creates no ceremony attendance

#### Scenario: Attendance is marked only from permitted evidence and corrected by append (BP-BLUEPRINT-0555-CEREMONY-ATTENDANCE-AC-001 / BP-BLUEPRINT-0555-CEREMONY-ATTENDANCE-001)
*   **Given** an eligible registered participant
*   **And** a wrong ceremony or participant, a stale operator and a duplicate request
*   **When** the operator records attendance and later corrects it
*   **Then** the participant is marked present only from permitted check-in evidence
*   **And** registration alone never marks attendance
*   **And** wrong, stale or duplicate requests deny or return the same decision
*   **And** correction appends provenance without changing the award or certificate

#### Scenario: Certificate issuance replays to the same bytes and a corrected award supersedes by link (BP-BLUEPRINT-0555-CERTIFICATE-AC-001 / BP-BLUEPRINT-0555-CERTIFICATE-001)
*   **Given** one valid issued certificate
*   **And** a retry after response loss
*   **And** a corrected award source
*   **When** issuance is retried and the award is corrected
*   **Then** the same original bytes and issuer evidence are returned
*   **And** a linked superseding issue is created
*   **And** a ceremony registration or scanned seal cannot issue a certificate

---

## Test Coverage Map

One row per `ac_map` entry of every graph task; machine-readable twin: `features/anchors/BPB-TERTIARY-ADMISSION-PROGRESSION.json`. The graph write-path set is closed: D3 and D4 anchors are cases to be added to the nearest declared spec file, and a new source file outside the declared paths needs a graph amendment rather than an ad hoc file. State: `trace` = requirement-trace specification case; `new` = case to be authored in the declared file. No anchor reuses an existing test: a reused test must already prove its full AC at the right surface, and the nearby existing tests prove only adjacent behaviour, so they are listed below the table as regression guards, never as AC evidence.

| Scenario | Task | Requirement | AC | Executable anchor | State |
|----------|------|-------------|----|-------------------|-------|
| Missing or stale tertiary policy refuses the dependent transition naming the policy | D1 | `BP-BLUEPRINT-0544-001` | `BP-BLUEPRINT-0544-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Conflicted reviewer and invalid evidence are refused while the offer response is lost | D1 | `BP-BLUEPRINT-0546-001` | `BP-BLUEPRINT-0546-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Equivalency decision from exact provenance; stale or substituted evidence stays pending | D1 | `BP-BLUEPRINT-0546-EQUIVALENCY-001` | `BP-BLUEPRINT-0546-EQUIVALENCY-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Intended applicant reads a published offering; other audiences get nothing | D1 | `BP-BLUEPRINT-0546-INQUIRY-001` | `BP-BLUEPRINT-0546-INQUIRY-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Two workers observe one released place and one bounded offer is issued | D1 | `BP-BLUEPRINT-0546-WAITLIST-001` | `BP-BLUEPRINT-0546-WAITLIST-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Concurrent admission numbers stay unique and encode no mutable attribute | D1 | `BP-BLUEPRINT-0547-001` | `BP-BLUEPRINT-0547-AC-001` | `SPEC-CASE requirement-trace` | trace |
| GPA below a sample threshold creates no sanction without a standing rule and receipt | D1 | `BP-BLUEPRINT-0550-001` | `BP-BLUEPRINT-0550-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Deferral with protected reasons exposes only minimal ordinary status | D1 | `BP-BLUEPRINT-0551-001` | `BP-BLUEPRINT-0551-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Earned award survives unpaid obligations; restrictions need their own policy | D1 | `BP-BLUEPRINT-0553-001` | `BP-BLUEPRINT-0553-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Example award bands never override the effective classification authority | D1 | `BP-BLUEPRINT-0554-001` | `BP-BLUEPRINT-0554-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Graduation implies no ceremony, attendance, certificate or invitation | D1 | `BP-BLUEPRINT-0555-001` | `BP-BLUEPRINT-0555-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Alumni invitation is bounded and withdrawable before dispatch | D1 | `BP-BLUEPRINT-0555-ALUMNI-INVITE-001` | `BP-BLUEPRINT-0555-ALUMNI-INVITE-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Ceremony registration is idempotent and award alone creates no attendance | D1 | `BP-BLUEPRINT-0555-CEREMONY-001` | `BP-BLUEPRINT-0555-CEREMONY-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Attendance is marked only from permitted evidence and corrected by append | D1 | `BP-BLUEPRINT-0555-CEREMONY-ATTENDANCE-001` | `BP-BLUEPRINT-0555-CEREMONY-ATTENDANCE-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Certificate issuance replays to the same bytes and a corrected award supersedes by link | D1 | `BP-BLUEPRINT-0555-CERTIFICATE-001` | `BP-BLUEPRINT-0555-CERTIFICATE-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Reinstatement revalidates the changed catalogue and consequences | D1 | `BP-BLUEPRINT-0556-001` | `BP-BLUEPRINT-0556-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Missing or stale tertiary policy refuses the dependent transition naming the policy | D2 | `BP-BLUEPRINT-0544-001` | `BP-BLUEPRINT-0544-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-admission-progression-policy-helper.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION policy BP-BLUEPRINT-0544-AC-001 Missing or stale tertiary policy refuses the dependent transition naming the policy` | new |
| Conflicted reviewer and invalid evidence are refused while the offer response is lost | D2 | `BP-BLUEPRINT-0546-001` | `BP-BLUEPRINT-0546-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-admission-progression-policy-helper.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION policy BP-BLUEPRINT-0546-AC-001 Conflicted reviewer and invalid evidence are refused while the offer response is lost` | new |
| Equivalency decision from exact provenance; stale or substituted evidence stays pending | D2 | `BP-BLUEPRINT-0546-EQUIVALENCY-001` | `BP-BLUEPRINT-0546-EQUIVALENCY-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-admission-progression-policy-helper.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION policy BP-BLUEPRINT-0546-EQUIVALENCY-AC-001 Equivalency decision from exact provenance; stale or substituted evidence stays pending` | new |
| Intended applicant reads a published offering; other audiences get nothing | D2 | `BP-BLUEPRINT-0546-INQUIRY-001` | `BP-BLUEPRINT-0546-INQUIRY-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-admission-progression-policy-helper.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION policy BP-BLUEPRINT-0546-INQUIRY-AC-001 Intended applicant reads a published offering; other audiences get nothing` | new |
| Two workers observe one released place and one bounded offer is issued | D2 | `BP-BLUEPRINT-0546-WAITLIST-001` | `BP-BLUEPRINT-0546-WAITLIST-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-admission-progression-policy-helper.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION policy BP-BLUEPRINT-0546-WAITLIST-AC-001 Two workers observe one released place and one bounded offer is issued` | new |
| Concurrent admission numbers stay unique and encode no mutable attribute | D2 | `BP-BLUEPRINT-0547-001` | `BP-BLUEPRINT-0547-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-admission-progression-policy-helper.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION policy BP-BLUEPRINT-0547-AC-001 Concurrent admission numbers stay unique and encode no mutable attribute` | new |
| GPA below a sample threshold creates no sanction without a standing rule and receipt | D2 | `BP-BLUEPRINT-0550-001` | `BP-BLUEPRINT-0550-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-admission-progression-policy-helper.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION policy BP-BLUEPRINT-0550-AC-001 GPA below a sample threshold creates no sanction without a standing rule and receipt` | new |
| Deferral with protected reasons exposes only minimal ordinary status | D2 | `BP-BLUEPRINT-0551-001` | `BP-BLUEPRINT-0551-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-admission-progression-policy-helper.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION policy BP-BLUEPRINT-0551-AC-001 Deferral with protected reasons exposes only minimal ordinary status` | new |
| Earned award survives unpaid obligations; restrictions need their own policy | D2 | `BP-BLUEPRINT-0553-001` | `BP-BLUEPRINT-0553-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-admission-progression-policy-helper.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION policy BP-BLUEPRINT-0553-AC-001 Earned award survives unpaid obligations; restrictions need their own policy` | new |
| Example award bands never override the effective classification authority | D2 | `BP-BLUEPRINT-0554-001` | `BP-BLUEPRINT-0554-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-admission-progression-policy-helper.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION policy BP-BLUEPRINT-0554-AC-001 Example award bands never override the effective classification authority` | new |
| Graduation implies no ceremony, attendance, certificate or invitation | D2 | `BP-BLUEPRINT-0555-001` | `BP-BLUEPRINT-0555-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-admission-progression-policy-helper.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION policy BP-BLUEPRINT-0555-AC-001 Graduation implies no ceremony, attendance, certificate or invitation` | new |
| Alumni invitation is bounded and withdrawable before dispatch | D2 | `BP-BLUEPRINT-0555-ALUMNI-INVITE-001` | `BP-BLUEPRINT-0555-ALUMNI-INVITE-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-admission-progression-policy-helper.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION policy BP-BLUEPRINT-0555-ALUMNI-INVITE-AC-001 Alumni invitation is bounded and withdrawable before dispatch` | new |
| Ceremony registration is idempotent and award alone creates no attendance | D2 | `BP-BLUEPRINT-0555-CEREMONY-001` | `BP-BLUEPRINT-0555-CEREMONY-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-admission-progression-policy-helper.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION policy BP-BLUEPRINT-0555-CEREMONY-AC-001 Ceremony registration is idempotent and award alone creates no attendance` | new |
| Attendance is marked only from permitted evidence and corrected by append | D2 | `BP-BLUEPRINT-0555-CEREMONY-ATTENDANCE-001` | `BP-BLUEPRINT-0555-CEREMONY-ATTENDANCE-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-admission-progression-policy-helper.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION policy BP-BLUEPRINT-0555-CEREMONY-ATTENDANCE-AC-001 Attendance is marked only from permitted evidence and corrected by append` | new |
| Certificate issuance replays to the same bytes and a corrected award supersedes by link | D2 | `BP-BLUEPRINT-0555-CERTIFICATE-001` | `BP-BLUEPRINT-0555-CERTIFICATE-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-admission-progression-policy-helper.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION policy BP-BLUEPRINT-0555-CERTIFICATE-AC-001 Certificate issuance replays to the same bytes and a corrected award supersedes by link` | new |
| Reinstatement revalidates the changed catalogue and consequences | D2 | `BP-BLUEPRINT-0556-001` | `BP-BLUEPRINT-0556-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-admission-progression-policy-helper.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION policy BP-BLUEPRINT-0556-AC-001 Reinstatement revalidates the changed catalogue and consequences` | new |
| Missing or stale tertiary policy refuses the dependent transition naming the policy | D3 | `BP-BLUEPRINT-0544-001` | `BP-BLUEPRINT-0544-AC-001` | `JEST-CASE backend/src/enrollments/enrollments.service.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION domain BP-BLUEPRINT-0544-AC-001 Missing or stale tertiary policy refuses the dependent transition naming the policy` | new |
| Conflicted reviewer and invalid evidence are refused while the offer response is lost | D3 | `BP-BLUEPRINT-0546-001` | `BP-BLUEPRINT-0546-AC-001` | `JEST-CASE backend/src/students/students-enroll-ops.service.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION domain BP-BLUEPRINT-0546-AC-001 Conflicted reviewer and invalid evidence are refused while the offer response is lost` | new |
| Equivalency decision from exact provenance; stale or substituted evidence stays pending | D3 | `BP-BLUEPRINT-0546-EQUIVALENCY-001` | `BP-BLUEPRINT-0546-EQUIVALENCY-AC-001` | `JEST-CASE backend/src/students/students-enroll-ops.service.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION domain BP-BLUEPRINT-0546-EQUIVALENCY-AC-001 Equivalency decision from exact provenance; stale or substituted evidence stays pending` | new |
| Intended applicant reads a published offering; other audiences get nothing | D3 | `BP-BLUEPRINT-0546-INQUIRY-001` | `BP-BLUEPRINT-0546-INQUIRY-AC-001` | `JEST-CASE backend/src/university/university-courses-read.service.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION domain BP-BLUEPRINT-0546-INQUIRY-AC-001 Intended applicant reads a published offering; other audiences get nothing` | new |
| Two workers observe one released place and one bounded offer is issued | D3 | `BP-BLUEPRINT-0546-WAITLIST-001` | `BP-BLUEPRINT-0546-WAITLIST-AC-001` | `JEST-CASE backend/src/enrollments/enrollment-serializable-transaction.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION domain BP-BLUEPRINT-0546-WAITLIST-AC-001 Two workers observe one released place and one bounded offer is issued` | new |
| Concurrent admission numbers stay unique and encode no mutable attribute | D3 | `BP-BLUEPRINT-0547-001` | `BP-BLUEPRINT-0547-AC-001` | `JEST-CASE backend/src/students/student-admission-number.helper.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION domain BP-BLUEPRINT-0547-AC-001 Concurrent admission numbers stay unique and encode no mutable attribute` | new |
| GPA below a sample threshold creates no sanction without a standing rule and receipt | D3 | `BP-BLUEPRINT-0550-001` | `BP-BLUEPRINT-0550-AC-001` | `JEST-CASE backend/src/students/students-profile.service.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION domain BP-BLUEPRINT-0550-AC-001 GPA below a sample threshold creates no sanction without a standing rule and receipt` | new |
| Deferral with protected reasons exposes only minimal ordinary status | D3 | `BP-BLUEPRINT-0551-001` | `BP-BLUEPRINT-0551-AC-001` | `JEST-CASE backend/src/students/students-profile.service.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION domain BP-BLUEPRINT-0551-AC-001 Deferral with protected reasons exposes only minimal ordinary status` | new |
| Earned award survives unpaid obligations; restrictions need their own policy | D3 | `BP-BLUEPRINT-0553-001` | `BP-BLUEPRINT-0553-AC-001` | `JEST-CASE backend/src/students/students-transcript.service.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION domain BP-BLUEPRINT-0553-AC-001 Earned award survives unpaid obligations; restrictions need their own policy` | new |
| Example award bands never override the effective classification authority | D3 | `BP-BLUEPRINT-0554-001` | `BP-BLUEPRINT-0554-AC-001` | `JEST-CASE backend/src/students/students-transcript.service.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION domain BP-BLUEPRINT-0554-AC-001 Example award bands never override the effective classification authority` | new |
| Graduation implies no ceremony, attendance, certificate or invitation | D3 | `BP-BLUEPRINT-0555-001` | `BP-BLUEPRINT-0555-AC-001` | `JEST-CASE backend/src/university/university-write.service.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION domain BP-BLUEPRINT-0555-AC-001 Graduation implies no ceremony, attendance, certificate or invitation` | new |
| Alumni invitation is bounded and withdrawable before dispatch | D3 | `BP-BLUEPRINT-0555-ALUMNI-INVITE-001` | `BP-BLUEPRINT-0555-ALUMNI-INVITE-AC-001` | `JEST-CASE backend/src/university/university-write.service.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION domain BP-BLUEPRINT-0555-ALUMNI-INVITE-AC-001 Alumni invitation is bounded and withdrawable before dispatch` | new |
| Ceremony registration is idempotent and award alone creates no attendance | D3 | `BP-BLUEPRINT-0555-CEREMONY-001` | `BP-BLUEPRINT-0555-CEREMONY-AC-001` | `JEST-CASE backend/src/university/university-write.service.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION domain BP-BLUEPRINT-0555-CEREMONY-AC-001 Ceremony registration is idempotent and award alone creates no attendance` | new |
| Attendance is marked only from permitted evidence and corrected by append | D3 | `BP-BLUEPRINT-0555-CEREMONY-ATTENDANCE-001` | `BP-BLUEPRINT-0555-CEREMONY-ATTENDANCE-AC-001` | `JEST-CASE backend/src/university/university-write.service.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION domain BP-BLUEPRINT-0555-CEREMONY-ATTENDANCE-AC-001 Attendance is marked only from permitted evidence and corrected by append` | new |
| Certificate issuance replays to the same bytes and a corrected award supersedes by link | D3 | `BP-BLUEPRINT-0555-CERTIFICATE-001` | `BP-BLUEPRINT-0555-CERTIFICATE-AC-001` | `JEST-CASE backend/src/university/university-write.service.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION domain BP-BLUEPRINT-0555-CERTIFICATE-AC-001 Certificate issuance replays to the same bytes and a corrected award supersedes by link` | new |
| Reinstatement revalidates the changed catalogue and consequences | D3 | `BP-BLUEPRINT-0556-001` | `BP-BLUEPRINT-0556-AC-001` | `JEST-CASE backend/src/students/students-profile.service.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION domain BP-BLUEPRINT-0556-AC-001 Reinstatement revalidates the changed catalogue and consequences` | new |
| Missing or stale tertiary policy refuses the dependent transition naming the policy | D4 | `BP-BLUEPRINT-0544-001` | `BP-BLUEPRINT-0544-AC-001` | `JEST-CASE backend/src/enrollments/enrollments.controller.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION surface BP-BLUEPRINT-0544-AC-001 Missing or stale tertiary policy refuses the dependent transition naming the policy` | new |
| Conflicted reviewer and invalid evidence are refused while the offer response is lost | D4 | `BP-BLUEPRINT-0546-001` | `BP-BLUEPRINT-0546-AC-001` | `JEST-CASE backend/src/students/students-enroll-ops.controller.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION surface BP-BLUEPRINT-0546-AC-001 Conflicted reviewer and invalid evidence are refused while the offer response is lost` | new |
| Equivalency decision from exact provenance; stale or substituted evidence stays pending | D4 | `BP-BLUEPRINT-0546-EQUIVALENCY-001` | `BP-BLUEPRINT-0546-EQUIVALENCY-AC-001` | `JEST-CASE backend/src/students/students-enroll-ops.controller.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION surface BP-BLUEPRINT-0546-EQUIVALENCY-AC-001 Equivalency decision from exact provenance; stale or substituted evidence stays pending` | new |
| Intended applicant reads a published offering; other audiences get nothing | D4 | `BP-BLUEPRINT-0546-INQUIRY-001` | `BP-BLUEPRINT-0546-INQUIRY-AC-001` | `JEST-CASE backend/src/university/university-courses-read.controller.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION surface BP-BLUEPRINT-0546-INQUIRY-AC-001 Intended applicant reads a published offering; other audiences get nothing` | new |
| Two workers observe one released place and one bounded offer is issued | D4 | `BP-BLUEPRINT-0546-WAITLIST-001` | `BP-BLUEPRINT-0546-WAITLIST-AC-001` | `JEST-CASE backend/src/enrollments/enrollment-create-concurrency.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION surface BP-BLUEPRINT-0546-WAITLIST-AC-001 Two workers observe one released place and one bounded offer is issued` | new |
| Concurrent admission numbers stay unique and encode no mutable attribute | D4 | `BP-BLUEPRINT-0547-001` | `BP-BLUEPRINT-0547-AC-001` | `JEST-CASE backend/src/students/dto/admission-number-validation.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION surface BP-BLUEPRINT-0547-AC-001 Concurrent admission numbers stay unique and encode no mutable attribute` | new |
| GPA below a sample threshold creates no sanction without a standing rule and receipt | D4 | `BP-BLUEPRINT-0550-001` | `BP-BLUEPRINT-0550-AC-001` | `JEST-CASE backend/src/students/dto/update-student-status.dto.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION surface BP-BLUEPRINT-0550-AC-001 GPA below a sample threshold creates no sanction without a standing rule and receipt` | new |
| Deferral with protected reasons exposes only minimal ordinary status | D4 | `BP-BLUEPRINT-0551-001` | `BP-BLUEPRINT-0551-AC-001` | `JEST-CASE backend/src/students/dto/update-student-status.dto.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION surface BP-BLUEPRINT-0551-AC-001 Deferral with protected reasons exposes only minimal ordinary status` | new |
| Earned award survives unpaid obligations; restrictions need their own policy | D4 | `BP-BLUEPRINT-0553-001` | `BP-BLUEPRINT-0553-AC-001` | `JEST-CASE backend/src/students/students-transcript.controller.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION surface BP-BLUEPRINT-0553-AC-001 Earned award survives unpaid obligations; restrictions need their own policy` | new |
| Example award bands never override the effective classification authority | D4 | `BP-BLUEPRINT-0554-001` | `BP-BLUEPRINT-0554-AC-001` | `JEST-CASE backend/src/students/students-transcript.controller.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION surface BP-BLUEPRINT-0554-AC-001 Example award bands never override the effective classification authority` | new |
| Graduation implies no ceremony, attendance, certificate or invitation | D4 | `BP-BLUEPRINT-0555-001` | `BP-BLUEPRINT-0555-AC-001` | `JEST-CASE backend/src/university/university-write.controller.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION surface BP-BLUEPRINT-0555-AC-001 Graduation implies no ceremony, attendance, certificate or invitation` | new |
| Alumni invitation is bounded and withdrawable before dispatch | D4 | `BP-BLUEPRINT-0555-ALUMNI-INVITE-001` | `BP-BLUEPRINT-0555-ALUMNI-INVITE-AC-001` | `JEST-CASE backend/src/university/university-write.controller.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION surface BP-BLUEPRINT-0555-ALUMNI-INVITE-AC-001 Alumni invitation is bounded and withdrawable before dispatch` | new |
| Ceremony registration is idempotent and award alone creates no attendance | D4 | `BP-BLUEPRINT-0555-CEREMONY-001` | `BP-BLUEPRINT-0555-CEREMONY-AC-001` | `JEST-CASE backend/src/university/university-write.controller.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION surface BP-BLUEPRINT-0555-CEREMONY-AC-001 Ceremony registration is idempotent and award alone creates no attendance` | new |
| Attendance is marked only from permitted evidence and corrected by append | D4 | `BP-BLUEPRINT-0555-CEREMONY-ATTENDANCE-001` | `BP-BLUEPRINT-0555-CEREMONY-ATTENDANCE-AC-001` | `JEST-CASE backend/src/university/university-write.controller.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION surface BP-BLUEPRINT-0555-CEREMONY-ATTENDANCE-AC-001 Attendance is marked only from permitted evidence and corrected by append` | new |
| Certificate issuance replays to the same bytes and a corrected award supersedes by link | D4 | `BP-BLUEPRINT-0555-CERTIFICATE-001` | `BP-BLUEPRINT-0555-CERTIFICATE-AC-001` | `JEST-CASE backend/src/university/university-write.controller.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION surface BP-BLUEPRINT-0555-CERTIFICATE-AC-001 Certificate issuance replays to the same bytes and a corrected award supersedes by link` | new |
| Reinstatement revalidates the changed catalogue and consequences | D4 | `BP-BLUEPRINT-0556-001` | `BP-BLUEPRINT-0556-AC-001` | `JEST-CASE backend/src/students/dto/update-student-status.dto.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION surface BP-BLUEPRINT-0556-AC-001 Reinstatement revalidates the changed catalogue and consequences` | new |
| Missing or stale tertiary policy refuses the dependent transition naming the policy | D5 | `BP-BLUEPRINT-0544-001` | `BP-BLUEPRINT-0544-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-admission-progression-acceptance.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION acceptance BP-BLUEPRINT-0544-AC-001 Missing or stale tertiary policy refuses the dependent transition naming the policy` | new |
| Conflicted reviewer and invalid evidence are refused while the offer response is lost | D5 | `BP-BLUEPRINT-0546-001` | `BP-BLUEPRINT-0546-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-admission-progression-acceptance.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION acceptance BP-BLUEPRINT-0546-AC-001 Conflicted reviewer and invalid evidence are refused while the offer response is lost` | new |
| Equivalency decision from exact provenance; stale or substituted evidence stays pending | D5 | `BP-BLUEPRINT-0546-EQUIVALENCY-001` | `BP-BLUEPRINT-0546-EQUIVALENCY-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-admission-progression-acceptance.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION acceptance BP-BLUEPRINT-0546-EQUIVALENCY-AC-001 Equivalency decision from exact provenance; stale or substituted evidence stays pending` | new |
| Intended applicant reads a published offering; other audiences get nothing | D5 | `BP-BLUEPRINT-0546-INQUIRY-001` | `BP-BLUEPRINT-0546-INQUIRY-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-admission-progression-acceptance.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION acceptance BP-BLUEPRINT-0546-INQUIRY-AC-001 Intended applicant reads a published offering; other audiences get nothing` | new |
| Two workers observe one released place and one bounded offer is issued | D5 | `BP-BLUEPRINT-0546-WAITLIST-001` | `BP-BLUEPRINT-0546-WAITLIST-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-admission-progression-acceptance.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION acceptance BP-BLUEPRINT-0546-WAITLIST-AC-001 Two workers observe one released place and one bounded offer is issued` | new |
| Concurrent admission numbers stay unique and encode no mutable attribute | D5 | `BP-BLUEPRINT-0547-001` | `BP-BLUEPRINT-0547-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-admission-progression-acceptance.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION acceptance BP-BLUEPRINT-0547-AC-001 Concurrent admission numbers stay unique and encode no mutable attribute` | new |
| GPA below a sample threshold creates no sanction without a standing rule and receipt | D5 | `BP-BLUEPRINT-0550-001` | `BP-BLUEPRINT-0550-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-admission-progression-acceptance.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION acceptance BP-BLUEPRINT-0550-AC-001 GPA below a sample threshold creates no sanction without a standing rule and receipt` | new |
| Deferral with protected reasons exposes only minimal ordinary status | D5 | `BP-BLUEPRINT-0551-001` | `BP-BLUEPRINT-0551-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-admission-progression-acceptance.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION acceptance BP-BLUEPRINT-0551-AC-001 Deferral with protected reasons exposes only minimal ordinary status` | new |
| Earned award survives unpaid obligations; restrictions need their own policy | D5 | `BP-BLUEPRINT-0553-001` | `BP-BLUEPRINT-0553-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-admission-progression-acceptance.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION acceptance BP-BLUEPRINT-0553-AC-001 Earned award survives unpaid obligations; restrictions need their own policy` | new |
| Example award bands never override the effective classification authority | D5 | `BP-BLUEPRINT-0554-001` | `BP-BLUEPRINT-0554-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-admission-progression-acceptance.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION acceptance BP-BLUEPRINT-0554-AC-001 Example award bands never override the effective classification authority` | new |
| Graduation implies no ceremony, attendance, certificate or invitation | D5 | `BP-BLUEPRINT-0555-001` | `BP-BLUEPRINT-0555-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-admission-progression-acceptance.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION acceptance BP-BLUEPRINT-0555-AC-001 Graduation implies no ceremony, attendance, certificate or invitation` | new |
| Alumni invitation is bounded and withdrawable before dispatch | D5 | `BP-BLUEPRINT-0555-ALUMNI-INVITE-001` | `BP-BLUEPRINT-0555-ALUMNI-INVITE-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-admission-progression-acceptance.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION acceptance BP-BLUEPRINT-0555-ALUMNI-INVITE-AC-001 Alumni invitation is bounded and withdrawable before dispatch` | new |
| Ceremony registration is idempotent and award alone creates no attendance | D5 | `BP-BLUEPRINT-0555-CEREMONY-001` | `BP-BLUEPRINT-0555-CEREMONY-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-admission-progression-acceptance.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION acceptance BP-BLUEPRINT-0555-CEREMONY-AC-001 Ceremony registration is idempotent and award alone creates no attendance` | new |
| Attendance is marked only from permitted evidence and corrected by append | D5 | `BP-BLUEPRINT-0555-CEREMONY-ATTENDANCE-001` | `BP-BLUEPRINT-0555-CEREMONY-ATTENDANCE-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-admission-progression-acceptance.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION acceptance BP-BLUEPRINT-0555-CEREMONY-ATTENDANCE-AC-001 Attendance is marked only from permitted evidence and corrected by append` | new |
| Certificate issuance replays to the same bytes and a corrected award supersedes by link | D5 | `BP-BLUEPRINT-0555-CERTIFICATE-001` | `BP-BLUEPRINT-0555-CERTIFICATE-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-admission-progression-acceptance.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION acceptance BP-BLUEPRINT-0555-CERTIFICATE-AC-001 Certificate issuance replays to the same bytes and a corrected award supersedes by link` | new |
| Reinstatement revalidates the changed catalogue and consequences | D5 | `BP-BLUEPRINT-0556-001` | `BP-BLUEPRINT-0556-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-admission-progression-acceptance.spec.ts::BPB-TERTIARY-ADMISSION-PROGRESSION acceptance BP-BLUEPRINT-0556-AC-001 Reinstatement revalidates the changed catalogue and consequences` | new |

**Adjacent existing tests (regression guards that must stay green; not anchors, because none proves its full AC):**

- D3 `BP-BLUEPRINT-0546-WAITLIST-AC-001`: `JEST-CASE backend/src/enrollments/enrollment-serializable-transaction.spec.ts::runEnrollmentSerializableTransaction lets the replay report full capacity instead of leaking P2034 as 500`
- D4 `BP-BLUEPRINT-0546-WAITLIST-AC-001`: `JEST-CASE backend/src/enrollments/enrollment-create-concurrency.spec.ts::single enrollment create arbitration (INV-CONC-001) rechecks the student/year key after the shared student-row lock`

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement Feature 84 (BPB-TERTIARY-ADMISSION-PROGRESSION) from @features/feature-84-tertiary-admission-progression.md on branch `feature/84-tertiary-admission-progression` (start from current `dev`; short-lived feature branch; PR to `dev` only).

Read first: CLAUDE.md, docs/architecture/MASTERPIECE_WORKFLOW.md, docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md (clauses cited above), docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md and this file's Release Status section.

Layer order (graph packages): D1 specification trace -> D2 pure policy helper + its spec -> D3 backend operations, DTOs (class-validator), Swagger, migrations, generated-contract refresh -> D4 portal / native surfaces and controller contract tests -> D5 acceptance spec that exercises every scenario end to end.
Map every Gherkin scenario to its anchors in the Test Coverage Map and the machine-readable twin features/anchors/BPB-TERTIARY-ADMISSION-PROGRESSION.json; every anchor must exist under exactly that file and full name. Write each test first, watch it fail, then implement.
Edit only the files declared in the task write_paths. Never hand-edit generated files or supabase/config.toml. Route all business data through NestJS; predicate tenant, school and resource scope explicitly on every Prisma query (service_role bypasses RLS). Keep god-file caps (services 200 lines, controllers 150).
Verification: check `docker info`, then `node scripts/canonical-backend-verification.mjs run` followed immediately by `check`; run `bash scripts/ci-local-gates.sh`; prove each new guard with a mutation (revert, fail, restore, pass).
If routes, payloads, schema or product rules change, update the OpenAPI export, docs/architecture references and the living reference in the same PR.
Complete the Definition of Done. Do not implement behaviour that is not in this spec; where this spec says OPEN, stop at the decision id and ask the owner.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-TERTIARY-ADMISSION-PROGRESSION.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPB-TERTIARY-ADMISSION-PROGRESSION`: `backend/src/students/tertiary-admission-progression.controller.ts`, `backend/src/students/tertiary-admission-progression.helper.ts`, `backend/src/students/dto/tertiary-admission-progression.dto.ts`

---

## Definition of Done

- [ ] every anchor in the Test Coverage Map implemented and passing in its canonical check (`CANONICAL-SPECIFICATION-V1` for D1, `CANONICAL-BACKEND-V1` for D2/D4/D5, `CANONICAL-MULTISURFACE-V1` for D3)
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated through the pinned scripts (`cd backend && npm run swagger:export`), whole diff reviewed
- [ ] isolation / authorization negative tests pass (wrong tenant, wrong school leaf, wrong resource, stale role rank, revoked grant)
- [ ] UX states + accessibility verified (loading, empty, error, denied, conflict, offline/online-only); docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated; no claim beyond the Release Status section

---

## Out of Scope

- Course registration, add/drop/swap and programme or course versions (feature 88).
- Examination registration, sitting, grading and results (feature 87).
- Attendance capture and eligibility decisions (features 85 and 86).
- Transcripts, fees, financial aid and payment settlement (finance and transcript lanes).
- School-level (primary or secondary) admission, enrolment, promotion and transfer (the school admission and progression lanes; list B/C rows in the release profile).
- Learner, applicant and guardian identity and logins (later profile; LB-08 and identity lanes).
- Alumni directory, mentorship and fundraising (alumni lanes) beyond the invitation boundary.
- Provider integrations for credential verification and notifications.

---

## Release Status

| Item | Status in FIRST_SCHOOL_PORTAL_V1 |
|------|----------------------------------|
| All 16 requirements | `FULL_SCOPE_PROPOSAL_UNAPPROVED`; **disabled**: the profile serves one primary or secondary day school and excludes university, college, polytechnic and TVET (LB-04 Option A). |
| School-profile neighbours | `BP-PROGRESSION-WITHDRAW-001` (list A, school) and `BP-ENROLMENT-CREATE-001` are school operations; `BP-PROGRESSION-GRADUATE-001`, `-PROMOTE-001`, `-REENTER-001`, `-REPEAT-001`, `BP-TRANSFER-*` are list C (disabled); `BP-APPLICATION-SUBMIT-001`, `BP-ADMISSION-DECIDE-001`, `BP-OFFER-RESPOND-001` are list B candidates, disabled. |
| Waiting on owners | A future institution-type decision (LB-04 reversal), approved country and institution profile, counsel matrix, issuer key custody decision. |
| Post-launch | Entire lane. |

Allowed claim: none. No tertiary availability, readiness or compliance claim follows from this document.

**Activation blockers from the register (generated).** 16 of the 16 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

**Guiding question:** if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? The answer below is conditional on the owner actions named in Release Status; nothing here may be called FIXED-NOT-LIVE without a named owner action.

### 1. Specification integrity

**Objective evidence that this spec is the correct, current, complete-enough expression of the intended outcome:**
- The 16 ac_map entries were read verbatim from `PRODUCT_SPEC.md`; BLUEPRINT.md spans 4752 to 4914 are `ACCEPTED`; PLAN criteria SOURCE-BP-CAND-0544 to -0556 supply the production signals and recovery text used here.
- The live schema and modules (`student_enrollments`, `admission_number_settings`, `university_applications`, `enrollments`, `students`) were read to state present-versus-required gaps instead of assuming greenfield.
- Honest limit: there is no approved tertiary profile, no owner decision for tertiary scope beyond LB-04 excluding it, and no independent review of this spec.

**Falsifiers - evidence that would prove this specification wrong:**
- A tertiary pilot institution needs a rule this spec treats as forbidden (for example an automatic GPA sanction): the policy-versioned model must carry it as an approved rule, not a default.
- A jurisdiction requires admission numbers to encode intake year: the identifier format version must allow it without sensitive attributes, or the requirement conflicts.
- Regulators require deferral reasons to be visible to a wider audience: the protected-reason partition needs a reviewed exception.
- The school admission lane can host tertiary applications without loss: FR-002 to FR-006 would reuse it.
- Issuer evidence cannot be verified offline or by a third party: certificate verification semantics need revision.

### 2. Implementation conformance

Traceability chain (requirement -> AC -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control):

| Requirement and AC | Decision | Implementation boundary | Independent evidence | Production signal | Recovery control |
|---|---|---|---|---|---|
| `0544-001` / `0544-AC-001` | BP-TERTIARY-DECISION-CATALOGUE-BOUNDARIES-001, LB-04 | `enrollments/*`, policy function `policyForTransition` | D2/D5 cases; coverage validation test | `progression_policy_missing_total{policy}` | Disable only operations lacking the policy |
| `0546-001`, `-EQUIVALENCY`, `-INQUIRY`, `-WAITLIST` | DECISION-783cbd9bc68025ecb690 and LB-07 | `students/*enroll*`, `university-courses-read.*`, waitlist index | conflict, field-allowlist, concurrency cases | `admission_decision_age_seconds`, `offers_expired_total` | Reopen review; linked correction; reissue offer |
| `0547-001` / `0547-AC-001` | plan decision ids | `students/student-admission-number.helper`, sequence function | 1,000-way allocation test | `admission_identifier_allocation_retries_total` | Retry returns same id |
| `0550-001`, `0551-001`, `0556-001` | LB-07 policy values (to be supplied) | `students/*profile*`, status DTO | policy-missing and visibility cases | `progression_review_age` | Supersede decision; reinstate with revalidation |
| `0553-001`, `0554-001` | award authority (to be supplied) | `students/students-transcript.*` | classification and clearance cases | `award_source_changed` | Linked correction; retain prior bytes |
| `0555-001` and four sub-requirements | issuer custody decision (open) | `university/university-write.*`, certificate issuer | idempotency and verification cases | `certificate_verification_total{result}` | Supersede or revoke with lineage |

**Detect:** the plan-declared signals (qualification_unresolved, offer_expired, progression_review_age, award_source_changed), the metrics above and the no-literal static guard in CI.

**Contain:** per-operation manifest rows and the emergency-disable key; restrict a single operation without touching academic truth.

**Reverse:** Vercel rollback; disable operations by manifest; reopen the applicable review and issue a linked correction; certificates are superseded, never deleted.

A disabled profile row, release guard or kill switch contains current risk but is not conformance evidence for the code behind it: dormant admitted code stays in audit scope until independently verified, removed from the artifact or placed out of scope by an authorised disposition (current-impact versus activation reachability).

### 3. Completion path

| State | What makes it true for this feature |
|---|---|
| IMPLEMENTED | All 80 anchors exist in their declared files; migrations and D2 helper in code. |
| VERIFIED | Canonical backend battery green with mutation proofs; the no-literal guard passes. |
| CODE-CONVERGED | Zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H across the admission and progression paths. |
| RELEASE-READY | Only if a tertiary release profile exists: approved country and institution profile, issuer key custody, counsel matrix; otherwise the lane stays disabled and is not release-ready by definition. |
| PRODUCTION-COMPLETE | Not applicable until a tertiary profile is enabled and observed; nothing in FIRST_SCHOOL_PORTAL_V1 depends on it. |

**Owned follow-ups:**
- Owner: decide whether and when a tertiary institution profile is planned (LB-04 reversal).
- Engineering: add school key migration for tenant-only tertiary tables before any enablement; replace client-supplied admission numbers.
- Counsel: legal matrix for applicant and learner data.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

### b0101 admission chain (PROVISIONAL, supervisor ruling 2026-12-23, owner confirms before main)

*   **J094-AC8** A tertiary policy (the number format included) and a programme offering are drafted by one person and published by another holder of the publish duty. The one-person publish routes refuse and name the draft route. Only the newest draft, at the version read, is published; an author of an unpublished draft since the last publication never publishes it.
*   **J094-AC9** Every reference on the policy, offering and application screens is picked from a paged list (at most 100) of the selected school. The applicant is an active learner of the school with an account and is never the sender. The evidence file is hashed in the browser; only its SHA-256 and kind are sent and the bytes are not stored.
*   **J094-AC10** From a school holding a learner and an academic programme, people holding only stored grants reach an enrolment over HTTP: policy, offering, application, review, decision, offer, answer, enrolment. Each write, the decision included, is refused without the grant, with a role label only, from another school or tenant, in a support session, without a fresh second factor, and after the grant is withdrawn between two sends.
