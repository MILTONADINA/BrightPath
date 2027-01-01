# Feature: Tertiary Course Registration, Catalogue and Offerings

**Feature ID:** 88
**BrightPath feature:** BPB-TERTIARY-REGISTRATION
**Branch pattern:** `feature/88-tertiary-registration`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Let an authorised tertiary learner browse the published catalogue, keep a server-side draft, and register, add, drop, swap, withdraw or correct courses as separate idempotent versioned transitions validated together against one consistent snapshot (authority, membership, window, prerequisites, load, timetable, atomic capacity), over immutable programme, course and catalogue versions and offerings with effective staff authority, with bounded waitlists and truthful per-course and money outcomes.
**Graph tasks:** PRODUCT-D1-BPB-TERTIARY-REGISTRATION (spec) · PRODUCT-D2..D5-BPB-TERTIARY-REGISTRATION (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-01](feature-01-academic-publication.md) `PRODUCT-D3-BPA-ACADEMIC-PUBLICATION` (before this feature's D3, D4 and D5); [feature-89](feature-89-tertiary-timetable.md) `PRODUCT-D3-BPB-TERTIARY-TIMETABLE` (before this feature's D3, D4 and D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): Feature 85 and 86 (attendance) and feature 87 (examination) consume the offerings and registrations produced here; the timetable lane (`BPB-TERTIARY-TIMETABLE`) and academic publication lane (`BPA-ACADEMIC-PUBLICATION`) are upstream. Graph prerequisites below list the exact tasks. Graph prerequisites (other feature lanes): `PRODUCT-D3-BPA-ACADEMIC-PUBLICATION`, `PRODUCT-D3-BPB-TERTIARY-TIMETABLE`.
**Related:** PRODUCT_SPEC `BP-BLUEPRINT-0503-001` to `0512-001` (+ `0508-ADD`, `-CORRECT`, `-DROP`, `-SWAP`, `-WITHDRAW`), `BP-TERTIARY-PROGRAMME-VERSION-001`, `BP-TERTIARY-COURSE-VERSION-001`, `BP-TERTIARY-CATALOGUE-PUBLISH-001`, `BP-TERTIARY-OFFERING-BROWSE-001`, `BP-TERTIARY-REGISTRATION-DRAFT-001`; BLUEPRINT.md chapter 19 (Course Registration and Management); BP-TERTIARY-DECISION-CATALOGUE-BOUNDARIES-001; ADR-006; INV-CONC-002, INV-TIME-001, INV-TIME-006, INV-TENANCY-001, INV-TENANCY-004, INV-AUTHZ-022, INV-CONTRACT-014; owner decisions LB-04, LB-07, OWNER-API-001; release profile FIRST_SCHOOL_PORTAL_V1 sections 1 and 3

---

## User Stories

### US-88.1: Registration policy stays distinct from timetable, attendance, progression and examination
**As a** registrar approving a registration workflow  
**I want to** each family and operation to keep its own trace and activation boundary  
**So that** approving registration never silently approves or claims coverage for timetable, attendance, progression or examination

**Priority:** P1  
**Independent test:** Approve registration while the others are unapproved; each keeps its independent boundary. Remove the independent mapping from a proposal; the proposal cannot claim the omitted outcome  
**Acceptance scenarios:** see ### US-88.1 under Acceptance Criteria

### US-88.2: Academic periods are an effective-dated model, not an inference from institution type
**As a** academic administrator  
**I want to** to select the period model (semesters, blocks or other) with registration, add/drop, break, exam and result-publication intervals in the school timezone  
**So that** history keeps its model, future periods use the approved version and no dates are inferred from labels

**Priority:** P1  
**Independent test:** Switch a profile from semesters to blocks across an effective date; past periods keep their model, future ones use the new; invalid ordering is rejected; publishing a calendar date publishes no results  
**Acceptance scenarios:** see ### US-88.2 under Acceptance Criteria

### US-88.3: Registration validates authority, membership, prerequisites, load, timetable and atomic capacity together
**As a** learner registering for the last seat  
**I want to** every predicate evaluated against one consistent snapshot with an atomic capacity reservation  
**So that** a stale prerequisite, a membership change or a competing registrant can never be combined with newer capacity or evidence

**Priority:** P1  
**Independent test:** Race the last seat while a prerequisite result is corrected; commit only if the snapshot and atomic capacity remain valid. Mutate each predicate separately; each refuses before reservation  
**Acceptance scenarios:** see ### US-88.3 under Acceptance Criteria

### US-88.4: Prerequisites come from immutable catalogue and achievement versions with explainable outcomes
**As a** learner or advisor  
**I want to** prerequisite decisions to record the exact rule and evidence and to show a safe unmet-rule or appeal outcome  
**So that** a transfer-equivalency correction mid-evaluation never yields an unexplainable or code-lookup result

**Priority:** P1  
**Independent test:** Correct a transfer equivalency while evaluating prerequisites; the decision retains exact catalogue and achievement versions and a safe unmet-rule or appeal outcome  
**Acceptance scenarios:** see ### US-88.4 under Acceptance Criteria

### US-88.5: Registration commits idempotently with truthful per-course and fee outcomes
**As a** learner submitting several courses  
**I want to** an all-or-none intent to return per-course diagnostics and commit nothing on a capacity conflict, then commit the corrected intent atomically  
**So that** partial failure never masquerades as a complete schedule and no paid status is invented

**Priority:** P1  
**Independent test:** Courses A and B have capacity, C is full: C conflicts, zero commits; after a seat is released a corrected intent commits all three atomically; a lost response reconciles the same set  
**Acceptance scenarios:** see ### US-88.5 under Acceptance Criteria

### US-88.6: Add, drop, swap, withdraw and correct are distinct versioned transitions
**As a** learner or registrar  
**I want to** each transition to be idempotent, bound to its window and authority, and to revalidate capacity, load, prerequisites and timetable  
**So that** retries return the same transition identity, stale bases and closed windows refuse without partial capacity or money effects, and notice and finance stay separately authorised

**Priority:** P1  
**Independent test:** For each of add, drop, swap, withdraw and correct: succeed under the fixture; wrong authority, stale base, closed window and concurrent capacity change each refuse or conflict; retry returns the same identity  
**Acceptance scenarios:** see ### US-88.6 under Acceptance Criteria

### US-88.7: Waitlist offers are bounded and atomic
**As a** registrar  
**I want to** at most one time-bound offer per released seat under the explicit fairness, expiry and appeal policy  
**So that** duplicate workers and notification failure never enrol anyone or lose other positions

**Priority:** P2  
**Independent test:** Two workers observe one released seat; at most one offer exists; the remaining positions survive a notification failure  
**Acceptance scenarios:** see ### US-88.7 under Acceptance Criteria

### US-88.8: Offerings are published with effective staff authority, bounded capacity and explicit section policy
**As a** academic coordinator  
**I want to** to publish an offering from exact catalogue, programme and period versions, assign lecturers under workload rules, and allocate sections only as the programme policy permits  
**So that** a department title, stale assignment, invalid capacity override or unadmitted provider never publishes and no override exceeds physical safety capacity

**Priority:** P2  
**Independent test:** Publish as a coordinator without a teaching assignment; refuse a stale assignment or invalid override; race lecturer assignments at a workload limit; request learner section choice under an administrator-placement profile (denied)  
**Acceptance scenarios:** see ### US-88.8 under Acceptance Criteria

### US-88.9: Catalogue is authored as immutable versions and published as a reviewed closure
**As a** curriculum editor and publisher  
**I want to** programme and course versions authored without circular dependency, then published as one atomic effective-dated manifest  
**So that** draft authority cannot publish, a changed referenced version invalidates the attempt, and learners keep their original versions

**Priority:** P1  
**Independent test:** Author components first, then a programme referencing them; publish a valid closure; a missing, unreviewed or wrong-leaf component refuses atomically; learner registrations keep original references  
**Acceptance scenarios:** see ### US-88.9 under Acceptance Criteria

### US-88.10: Learners browse the published catalogue and keep a server-side draft without reserving seats
**As a** learner  
**I want to** to filter offerings by policy-selected categories and keep one server draft with an advisory load and conflict preview  
**So that** previews never reserve capacity, create fees or messages, and the final submit revalidates everything

**Priority:** P2  
**Independent test:** Browse several pages with filters; unpublished, wrong-programme and wrong-school offerings affect no rows or counts; select and remove offerings, lose a response, keep one draft; the draft reserves nothing  
**Acceptance scenarios:** see ### US-88.10 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (`BP-BLUEPRINT-0503-001`; control prerequisite; full-scope proposal, outside the pilot subset): Registration policy MUST remain distinct from timetable, attendance, progression and examination outcomes; approving registration MUST NOT approve the others; removing an independent mapping from a registration proposal MUST prevent that proposal from claiming coverage for the omitted outcome; this classification control emits no registration, timetable, attendance, progression or examination effect.
- **FR-002** (`BP-BLUEPRINT-0504-001`; atomic requirement; full-scope proposal, outside the pilot subset): An institution MUST select an effective-dated academic-period model; terms, semesters, trimesters and blocks are candidate models and taxonomy (school versus tertiary) selects none. A period version MUST retain registration, add/drop, mid-period-break, exam and result-publication intervals in the school timezone; invalid ordering under the selected model MUST be rejected; prior versions are preserved; no dates are inferred from labels; publishing a calendar date MUST NOT publish results or bypass result approval.
- **FR-003** (`BP-BLUEPRINT-0505-001`; control prerequisite; full-scope proposal, outside the pilot subset): Before committing, NestJS MUST validate against one consistent explicitly scoped snapshot: the current principal may act for this learner in this tenant and leaf school; effective programme and period membership and registration window; exact prerequisite, co-requisite, equivalency, repeat, waiver and progression rule versions; load across every declared load kind; accommodation; timetable collision authority; and an atomic capacity reservation.
- **FR-004** (`BP-BLUEPRINT-0505-001`; control prerequisite; full-scope proposal, outside the pilot subset): Each predicate (wrong subject or school, ended or future membership, closed window, unmet prerequisite or co-requisite, invalid waiver or equivalency, incompatible repeat or progression rule, each credit, contact, practical or placement load bound, stale or unauthorised accommodation, unauthorised timetable collision) MUST refuse before reservation or commit; restoring the exact predicate restores the valid result; the policy fixture names its actual load kinds and accommodation authority rather than assuming universal values.
- **FR-005** (`BP-BLUEPRINT-0505-001`; control prerequisite; full-scope proposal, outside the pilot subset): A change to catalogue, achievement, timetable or membership version between validation and commit while two actors compete for the last seat MUST commit only one result against the admitted consistent snapshot or return an explicit conflict; no stale check may be combined with newer capacity or evidence.
- **FR-006** (`BP-BLUEPRINT-0506-001`; control prerequisite; full-scope proposal, outside the pilot subset): Prerequisites MUST be evaluated from immutable programme, catalogue and learner-achievement versions, not an unscoped lookup by course code or a hard-coded grade list; each decision records the rule and evidence that produced it; concurrent catalogue changes, transfer or equivalency evidence, waived requirements, unpublished grades and stale client data yield a safe unmet-rule or appeal outcome with explainable correction.
- **FR-007** (`BP-BLUEPRINT-0507-001`; atomic requirement; full-scope proposal, outside the pilot subset): Registration MUST commit one idempotent, versioned aggregate with atomic capacity reservations; an `enrolled_count` is a checked projection, never an authorisation input; per-course outcomes MUST be recorded so partial failure cannot masquerade as a complete schedule; a separate exact-money obligation is created only if the approved fee policy requires one; no paid status is invented.
- **FR-008** (`BP-BLUEPRINT-0507-001`; atomic requirement; full-scope proposal, outside the pilot subset): An all-or-none intent with one full course MUST return the capacity conflict and not-committed diagnostics for the others and commit zero enrolments, reservations, obligations and delivery effects; after a seat is released a separately authorised corrected intent MUST commit all courses atomically with exactly their declared capacity and conditional fee identities; a lost response reconciles the same committed set.
- **FR-009** (`BP-BLUEPRINT-0508-001`; control prerequisite; full-scope proposal, outside the pilot subset): Add, drop, swap, withdrawal and correction MUST be separate idempotent versioned transitions under the effective-dated window and authority; each revalidates capacity, load, prerequisite and timetable consequences; deadline, late permission, academic notation, financial adjustment, notice and appeal are profile policy and nothing here establishes a penalty or default; a swap after a deadline with stale capacity and approved accommodation applies the exact transition and override policy atomically and retains notice and refund decisions separately.
- **FR-010** (`BP-BLUEPRINT-0508-ADD-001`; atomic requirement; full-scope proposal, outside the pilot subset): Add MUST be a distinct idempotent versioned transition with current learner and actor, exact offering membership and window, load, prerequisites, timetable, capacity and independent finance and notice consequences: valid add succeeds and preserves prior membership and history; wrong authority, stale base, closed window and concurrent capacity change each refuse or conflict without partial capacity or money effects; retry returns the same transition identity.
- **FR-011** (`BP-BLUEPRINT-0508-CORRECT-001`; atomic requirement; full-scope proposal, outside the pilot subset): Correct MUST be a distinct idempotent versioned transition with the same predicates, outcomes and retry rule as add, preserving prior membership and history, with notice and finance separately authorised.
- **FR-012** (`BP-BLUEPRINT-0508-DROP-001`; atomic requirement; full-scope proposal, outside the pilot subset): Drop MUST be a distinct idempotent versioned transition with the same predicates, outcomes and retry rule as add, preserving prior membership and history, with notice and finance separately authorised.
- **FR-013** (`BP-BLUEPRINT-0508-SWAP-001`; atomic requirement; full-scope proposal, outside the pilot subset): Swap MUST be a distinct idempotent versioned transition with the same predicates, outcomes and retry rule as add, applied atomically (no state with both or neither seat unless the policy says so), with notice and finance separately authorised.
- **FR-014** (`BP-BLUEPRINT-0508-WITHDRAW-001`; atomic requirement; full-scope proposal, outside the pilot subset): Withdraw MUST be a distinct idempotent versioned transition with the same predicates, outcomes and retry rule as add, retaining history (a graded enrolment is never erased), with notice and finance separately authorised.
- **FR-015** (`BP-BLUEPRINT-0509-001`; atomic requirement; full-scope proposal, outside the pilot subset): An approved waitlist policy MUST define eligibility, priority and fairness, tie-breaker, accommodations, maximum load, offer expiry, response and appeal; capacity release MUST atomically create at most one bounded offer; "first" and automatic enrolment are not assumed; duplicate workers, concurrent drops, expired offers, changed eligibility and notification failure MUST NOT enrol anyone or lose the remaining positions.
- **FR-016** (`BP-BLUEPRINT-0510-001`; atomic requirement; full-scope proposal, outside the pilot subset): A profile-authorised academic coordinator with offering-create authority MAY publish the exact catalogue, programme and period offering without personally holding a teaching assignment; each assigned lecturer separately satisfies current school and programme qualification and workload rules; a department title alone, a stale assignment, an invalid capacity override or an unadmitted delivery provider refuses only the affected transition; capacity distinguishes physical, instructional, safety and approved override limits and no override exceeds physical safety capacity.
- **FR-017** (`BP-BLUEPRINT-0511-001`; control prerequisite; full-scope proposal, outside the pilot subset): The authorised workload projection MUST report exact course count, teaching-credit total and weekly contact-hour total with rule and source versions; racing lecturer assignments at a workload limit MUST enforce the effective rule across assignments and require a versioned authorised override (no example four-course limit); ending or correcting an assignment changes the current projection without rewriting historical workload; another school or an unauthorised viewer sees neither rows nor totals.
- **FR-018** (`BP-BLUEPRINT-0512-001`; control prerequisite; full-scope proposal, outside the pilot subset): Offering sections MUST be allocated only under the programme's explicit learner-choice policy: with learner choice the authorised learner selects one available section and receives its exact versioned result and duplicate response loss does not allocate twice; under cohort or administrator placement only the authorised allocator can place the learner; learner choice requested under an administrator-placement profile is denied; changing policy or capacity before commit gives a typed refusal or conflict.
- **FR-019** (`BP-TERTIARY-PROGRAMME-VERSION-001`; atomic requirement; full-scope proposal, outside the pilot subset): An authorised curriculum editor creates or supersedes one immutable draft programme version within one school leaf owning exact references to already authored course or competency-unit components, required and elective associations, academic-unit parents, award and stage vocabulary and the applicable credit, contact-hour, competency, placement and duration rules; parent and component kinds are explicit model choices, not a universal hierarchy; wrong-leaf components, missing rule provenance, incompatible units, invalid effective interval, stale base and concurrent supersession refuse or conflict; retry preserves one draft; enrolled learners keep their original published version.
- **FR-020** (`BP-TERTIARY-COURSE-VERSION-001`; atomic requirement; full-scope proposal, outside the pilot subset): An authorised curriculum editor creates or supersedes one immutable same-leaf draft course or module version with exact load units and versioned prerequisite, co-requisite and equivalency references; course creation does not require a programme parent; a course definition is not an offering, registration or achievement; duplicate identity in the policy-defined namespace, cross-school or unknown references, prohibited cycles (distinct from permitted co-requisites), stale base and conflicting revision refuse before commit; response-loss replay returns the same version; a changed rule cannot alter an existing offering, registration or published achievement.
- **FR-021** (`BP-TERTIARY-CATALOGUE-PUBLISH-001`; atomic requirement; full-scope proposal, outside the pilot subset): A separately authorised publisher MUST commit one effective-dated catalogue manifest naming exact reviewed faculty, department, programme, course and competency versions and their dependency closure; a missing or unreviewed component, wrong leaf, incompatible rule version, stale publisher authority, inconsistent dependency or concurrent supersession refuses atomically; a crash before commit exposes no partial catalogue; publication never rewrites historical versions, auto-enrols, awards or creates student or staff authority; draft-edit authority cannot publish; only included and transitively required kinds are required.
- **FR-022** (`BP-TERTIARY-OFFERING-BROWSE-001`; atomic requirement; full-scope proposal, outside the pilot subset): An authorised learner or explicitly delegated actor MAY read and filter the currently published offerings for the learner's exact programme, period and school using only policy-selected categories and stages with truthful eligibility, capacity and freshness labels; unpublished, wrong-programme, wrong-school or unauthorised offerings affect neither rows nor counts; revoked membership or a changed query or cursor refuses or restarts explicitly; empty, unavailable and stale results stay distinct; eligibility and capacity previews are advisory and reserve nothing.
- **FR-023** (`BP-TERTIARY-REGISTRATION-DRAFT-001`; atomic requirement; full-scope proposal, outside the pilot subset): An authorised learner or permitted allocation actor MAY create, replace or discard one versioned server-retained draft selection for an exact programme and period under its explicit choice policy; the draft shows advisory conflicts and exact load but creates no reservation, enrolment, fee or message; wrong learner or school, a forbidden choice mode, a stale draft base and concurrent replacement refuse or conflict without losing the prior draft; final submit uses `BP-BLUEPRINT-0507-001` and revalidates current catalogue, authority, load, timetable and capacity; unsupported offline persistence is not implied; later committed add or swap uses `BP-BLUEPRINT-0508-*`, never the draft operation.
- **FR-024** (`BP-BLUEPRINT-0505-001`): The portal MUST NOT submit a registration from a learner, offering and enrolment identifier alone, and MUST NOT write a course grade to a registration row: while the screen cannot supply the governed programme, period and intent inputs, and while no published operation accepts such a grade write, it MUST refuse both as not available, send no request and report nothing as registered or graded. *Verified by:* `apps/portal/src/tests/bindings-1/`.
- **FR-025** (university course writer; CTO ruling PROVISIONAL, roadmap J103, owner confirms before main; requirement ids pending registration, ledger BM-242): university courses (`university_courses`) MUST be written only through one service, by a person the institution granted by name: `university.course.draft` creates and edits a draft for a department of the own institution (the server checks tenant, school and department), and `university.course.publish`, never held by the same person at the same school and never used on a draft that person wrote or edited, publishes and retires. States are draft, published and retired. A published course MUST NOT be edited in place: a change is a new version that replaces the current one only when published, and earlier versions are kept. Retiring keeps history, sections and enrolments. A course code MUST be unique per tenant and school among live courses and open drafts. Existing rows keep their id, count as published version 1 and are not otherwise changed. No role label, support session or other school admits. Every course figure MUST come from one shared count: distinct published, not retired courses of the school (and department where filtered), one per course whatever its versions or sections; drafts and retired courses are separate figures and never inside it. This replaces no tertiary catalogue draft or publication (FR-020, FR-021).
- **FR-026** (roadmap J071; CTO ruling PROVISIONAL, owner confirms before main; requirement ids pending registration): add, drop, swap, withdraw and correct MUST each be admitted only by its own stored grant (`TERTIARY_REGISTRATION_ADD`, `_DROP`, `_SWAP`, `_WITHDRAW`, `_CORRECT`) at the school of the offerings, with a proven second factor, both read again after the offering lock in the writing transaction and before a stored answer is returned. No role label and no support session admits. A stored intent answers only the person who applied it, with the same content. A refusal before the first write is marked as having had no effect. A grant holder MUST NOT act on their own linked learner record. *Verified by:* `backend/src/university/tertiary-registration-transition.grant.http.spec.ts`.
- **FR-027** (roadmap J071; CTO ruling PROVISIONAL, which supersedes the LB-08 exclusion for these two writes only, owner confirms before main; requirement ids pending registration): a learner whose student record names their account (`students.profile_id`) MAY evaluate, submit and withdraw only their own registration, inside the window of a published academic period version, under every predicate the registrar path has, with a proven second factor. An account no student record names is refused. Add, drop, swap, correct and the plain commit stay grant-only. A grant holder who is the learner is refused on both paths. *Verified by:* `backend/src/university/tertiary-registration-learner.http.spec.ts`.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0503-001`, `BP-BLUEPRINT-0505-001`, `BP-BLUEPRINT-0506-001`, `BP-BLUEPRINT-0508-001`, `BP-BLUEPRINT-0511-001`, `BP-BLUEPRINT-0512-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-BLUEPRINT-0504-001`, `BP-BLUEPRINT-0507-001`, `BP-BLUEPRINT-0508-ADD-001`, `BP-BLUEPRINT-0508-CORRECT-001`, `BP-BLUEPRINT-0508-DROP-001`, `BP-BLUEPRINT-0508-SWAP-001`, `BP-BLUEPRINT-0508-WITHDRAW-001`, `BP-BLUEPRINT-0509-001`, `BP-BLUEPRINT-0510-001`, `BP-TERTIARY-PROGRAMME-VERSION-001`, `BP-TERTIARY-COURSE-VERSION-001`, `BP-TERTIARY-CATALOGUE-PUBLISH-001`, `BP-TERTIARY-OFFERING-BROWSE-001`, `BP-TERTIARY-REGISTRATION-DRAFT-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- Tertiary registration is outside FIRST_SCHOOL_PORTAL_V1 (LB-04 Option A). All 23 ac_map entries belong to `FULL_SCOPE_PROPOSAL_UNAPPROVED` requirements; no availability claim is made. School-level enrolment (`BP-ENROLMENT-CREATE-001`, list A) is a separate operation.
- The existing code splits registration across `academic` (`student_course_enrollments`, `course_enrollments`, programme enrolments, subject enrolments), `university` (`course_offerings`, `POST /university/enrollments`) and `enrollments` (school class placement). Capacity is an `enrolled`/`max_enrollment`/`current_enrollment` counter pair, prerequisites are unversioned JSON on `university_courses`, there is no waitlist, no draft, no add/drop/swap transition model and no school key; the spec treats these as gaps.
- Programme, course and catalogue versions are authored before offerings and registrations; learner registrations always reference exact versions.
- Fees, payments and refunds belong to the finance lane; this feature only records whether a fee obligation is conditionally required by approved policy and never asserts payment.
- Timetable, attendance and examination remain independent contracts; collisions are evaluated through the timetable lane's published versions.
- No credit minimum, load limit, window length, waitlist rule, grade list or four-course workload value is supplied here; all come from approved versioned policy.
- Registration commits are online ceremonies; the draft is server-retained; offline persistence is not implied.

## Edge Cases

- Last seat contested by two learners while a prerequisite grade is corrected: one commit against one snapshot, or explicit conflict.
- Prerequisite grade unpublished: the decision is "pending/appealable", never inferred from a code lookup.
- Transfer equivalency corrected during evaluation: decision keeps the exact versions used; a new evaluation follows the correction.
- Learner membership ends between validation and commit: refused.
- All-or-none intent with one full course: nothing commits; corrected intent after a release commits all.
- Lost response after commit: reconciliation returns the same committed set; no duplicate.
- Add retried with the same key: same transition identity; different payload under the same key: typed conflict.
- Drop after the deadline with an approved late permission: allowed with the exact override policy and separate notice and refund decisions.
- Swap where the new section is full: whole swap refuses; the learner keeps the old seat.
- Withdraw of a graded enrolment: history retained; the enrolment row is never erased.
- Waitlist offer expires while the learner is offline: offer lapses; next position proceeds; no auto-enrolment.
- Offering capacity override above physical safety capacity: refused.
- Lecturer assignment at the workload limit under concurrency: the effective rule decides; override requires its own authority.
- Catalogue manifest references a course version that was superseded after review: attempt invalidated.
- Programme omitting a department parent (flat model): valid; omitting a required component: refused.
- Browse cursor from before a catalogue publication: restarts explicitly with a notice.
- Draft submitted after the catalogue changed: final submit revalidates and refuses with the exact changed item.

## Success Criteria

- **SC-001**: Every one of the 23 ac_map entries has a D1 requirement-trace case and a distinct case in each of D2, D3, D4 and D5 named in the Test Coverage Map.
- **SC-002**: Under 200 concurrent registrations for 50 seats exactly 50 reservations commit and none exceed capacity; `enrolled_count` equals the reservation count after the run.
- **SC-003**: Each predicate in the registration fixture, mutated alone, refuses before reservation in 100 percent of seeded cases and restoring it restores success.
- **SC-004**: An all-or-none intent with one full course commits zero rows of any kind in 100 percent of seeded cases.
- **SC-005**: Replaying each transition (add, drop, swap, withdraw, correct) 10 times yields one transition identity.
- **SC-006**: No catalogue publication leaves a partial manifest after injected failure at every step.
- **SC-007**: No offering, registration or achievement changes when a referenced course or programme rule version is superseded.
- **SC-008**: No literal credit limit, window length, workload limit or grade list appears in policy code (static guard).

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
| Registration actors | The learner (self), or a delegated actor with an explicit current relationship and capability; an advisor or registrar acts only within their assigned programme and school leaf. |
| Catalogue authorship | Curriculum editor (draft) and publisher (publish) are distinct capabilities (separation of duties); publication never creates learner or staff authority. |
| Offerings | A coordinator publishes an offering for the exact catalogue version; lecturer assignment requires the staff capability and workload rule. |
| Browse | Reads are filtered by the learner's programme, period and school before counting, so hidden offerings affect neither rows nor totals. |
| Draft | Owned by the learner or a permitted allocation actor; a draft is never visible to other learners. |

---

## Key Entities

- **RegistrationPolicyProfile**: operations enabled, links to timetable/attendance/progression/exam mappings (independent).
- **AcademicPeriodVersion**: model (semester, block, other), effective interval, registration, add/drop, break, exam and result-publication intervals, timezone and calendar version, supersedes.
- **RegistrationSnapshot**: principal, learner, membership version, window, catalogue and achievement versions, rule versions, load, accommodation, timetable version, capacity token.
- **PrerequisiteDecision**: rule version, evidence versions, outcome (`MET`, `UNMET`, `PENDING`, `WAIVED`, `APPEAL`), safe reason.
- **RegistrationAggregate**: learner, period, intent id, per-course outcomes, fee obligations (conditional), version, state.
- **RegistrationTransition**: kind (`ADD`, `DROP`, `SWAP`, `WITHDRAW`, `CORRECT`), base version, operation identity, window, authority, outcome, supersedes.
- **CapacityReservation**: offering/section, seat ordinal, learner, state, expires-at; **enrolled_count** only as a checked projection.
- **WaitlistPolicy / WaitlistPosition / WaitlistOffer**: priority basis, expiry, response, appeal.
- **Offering / Section**: catalogue, programme and period versions, capacities (physical, instructional, safety, override), lecturer assignments, section policy.
- **LecturerAssignment**: staff, offering, effective interval, qualification and workload rule versions; **WorkloadProjection** (count, credits, contact hours, versions).
- **ProgrammeVersion**, **CourseVersion**, **CatalogueManifest** (closure, effective interval, reviewers), **FacultyVersion**, **DepartmentVersion**, **CompetencyUnitVersion** (only when the selected model uses them).
- **RegistrationDraft**: learner, programme, period, selections, version, audit; reserves nothing.

---

## API Requirements

Proposed operations (none in the FIRST_SCHOOL_PORTAL_V1 manifest). They supersede `POST /university/course-offerings` and `POST /university/enrollments`, which are tenant-wide and stay disabled.

| Operation | Method and path | Authorization predicate |
|-----------|-----------------|-------------------------|
| Academic period versions | `POST /tertiary/academic-periods`, `/:id/supersede` | Academic-calendar capability; ordering validation; effective-dated |
| Prerequisite evaluation | `POST /tertiary/registration/evaluations` | Learner or delegate; returns decision with rule and evidence versions; creates nothing |
| Submit registration intent | `POST /tertiary/registrations` | Learner/delegate; `Idempotency-Key`; all-or-none flag; one snapshot; atomic reservation; `409 CAPACITY_CONFLICT` with per-course diagnostics |
| Transitions | `POST /tertiary/registrations/:id/transitions` with `kind` and `baseVersion` | Per-kind capability and window; idempotent; `409 STATE_CONFLICT`, `403 WINDOW_CLOSED`, `409 IDEMPOTENCY_CONFLICT` |
| Waitlist | `POST /tertiary/offerings/:id/waitlist`, `/offers`, `/offers/:offerId/response` | Waitlist capability; at most one current offer per released seat |
| Offerings and sections | `POST /tertiary/offerings`, `/:id/sections`, `/:id/capacity-overrides` | Coordinator capability; safety cap enforced |
| Lecturer assignment and workload | `POST /tertiary/offerings/:id/assignments`, `GET /tertiary/staff/:id/workload` | Staff capability, workload rule; viewer authorised for that school |
| Section choice / placement | `POST /tertiary/registrations/:id/section-choice`, `/section-placement` | Policy-selected path only; typed refusal otherwise |
| Programme and course versions | `POST /tertiary/programme-versions`, `/course-versions` (+ `/:id/supersede`) | Curriculum editor; `baseVersion`; same-leaf references |
| Catalogue publish | `POST /tertiary/catalogue-manifests`, `/:id/publish` | Publisher capability distinct from editor; atomic closure validation |
| Browse | `GET /tertiary/offerings?programme=&period=&category=&cursor=` | Learner programme/period/school; cursor-paginated (`limit <= 100`); `410 CURSOR_RESTART` on changed query |
| Draft | `PUT /tertiary/registration-drafts/:id`, `DELETE`, `GET` | Owner; `baseVersion`; reserves nothing |

Errors: `CAPACITY_CONFLICT`, `STATE_CONFLICT`, `VERSION_CONFLICT`, `IDEMPOTENCY_CONFLICT`, `WINDOW_CLOSED`, `PREREQUISITE_UNMET` (safe reason), `POLICY_MISSING`, `RELEASE.OPERATION.DISABLED`, `NOT_AUTHORISED` (404/403 opacity). DTOs validated; every list paginates (`limit <= 100`). Error codes are working labels registered in `backend/src/common/errors/error-codes.ts` in its `DOMAIN.CATEGORY.SPECIFIC` form (for example `REGISTRATION.CAPACITY.CONFLICT`) before an anchor asserts them.

**Rate limits (provisional values per SECURITY_SPEC 1.2; the profile replaces them with values measured at the opening-spike load test).** Counters live in the shared `PostgresThrottlerStorage` and fail closed; over-limit answers `429` with `Retry-After` and is shown as "not submitted - try again in N seconds", never as a refusal of the course. Per principal: registration submit, transitions and waitlist responses `@Throttle({ long: { limit: 10, ttl: 60_000 } })`; evaluations `@Throttle({ long: { limit: 30, ttl: 60_000 } })`; browse and draft reads `@Throttle({ long: { limit: 60, ttl: 60_000 } })`; staff catalogue, offering and assignment writes `@Throttle({ long: { limit: 20, ttl: 60_000 } })`. A same-intent retry is answered from the idempotency record. The 5,000-learners-in-10-minutes opening spike is admitted by atomic reservation with typed retry-after, not by raising per-principal limits.

**Policy functions (D2 helper, pure):** `registrationFamilyIsolation(proposal)`, `periodModelValid(model, intervals)`, `snapshotConsistent(snapshot, commit)`, `predicateOutcome(fixture, mutation)`, `prerequisiteDecision(rule, evidence)`, `intentOutcome(courses, capacity)`, `transitionAllowed(kind, base, window, authority)`, `waitlistOfferCount(release, policy)`, `offeringPublishable(offering, assignments, caps)`, `workloadProjection(assignments, rule)`, `sectionPath(policy, actor)`, `programmeVersionValid(version, components)`, `courseVersionValid(version, rules)`, `catalogueClosureValid(manifest)`, `browseVisibility(offering, learner)`, `draftEffects(draft)`.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI v7) learner and staff screens under `/portal/tertiary/registration`, `/catalogue`, `/offerings`; native (Material 3) learner view in a later profile. Release 1 enables none; legacy `AcademicDataManager`, `EnrollmentsManager`, `CourseCreditsPage` and university registrar dashboards are not re-pointed until the operations exist.

| View | States and requirements |
|------|--------------------------|
| Catalogue browse | Filter chips for policy-selected categories; "Advisory: eligibility and seats are not reserved"; freshness label; pagination; empty ("No offerings match"), stale ("Updated 3 min ago"), restart notice on changed cursor. |
| Draft | Selected offerings, exact load, timetable conflict preview, "Nothing is reserved yet"; save status shows pending/saved only after server acknowledgment. |
| Submit | Per-course result table (committed, not committed with reason); capacity conflict explained; fee obligation shown separately and never as "paid". |
| Transitions | Add/drop/swap/withdraw/correct dialogs with window state, consequences (academic notation, fee, notice) displayed before confirm. |
| Waitlist | Position visible to the learner only if policy allows; offer countdown in school local time; accept/decline. |
| Staff: offerings | Capacity (physical/instructional/safety/override), safety cap warnings, assignments with workload projection. |
| Staff: catalogue | Draft/review/publish with closure diff; publish disabled for editors without publisher capability. |
| Loading / empty / error / denied / offline | Skeleton; empty states; typed error with correlation id; non-disclosing denied; online-only with "needs a connection" (draft is server-side). |
| Accessibility | WCAG 2.2 AA; keyboard schedule grid; screen-reader announcements for seat results; plain-language consequences; large touch targets. |
| Low data | Paginated lists; no inline images; delta refresh; no polling faster than 60 s. |

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Release 1 adds no table. Enabling the lane requires the aggregate reconciliation decision (school class placement versus tertiary course registration) and migrations in `supabase/migrations/` (reversible, RLS enabled, `tenant_id` AND the ADR-006 leaf scope, composite same-leaf keys). The leaf column is `organization_id` (ADR-006: the leaf organization is the canonical role and domain-data scope; a `schools` profile row is not an authorization scope), consistent with the sibling tables that already carry `organization_id`:

| Table | Key rules |
|-------|-----------|
| `academic_period_versions` | `registration_opens_at` ... `results_published_at` `timestamptz`; model; timezone; `supersedes_id`; ordering check per model |
| `programme_versions`, `programme_components`, `course_versions`, `course_rule_refs` | immutable; unique `(organization_id, code_namespace, code, version)`; cycle check across prerequisite refs excluding permitted co-requisites |
| `catalogue_manifests`, `catalogue_manifest_items` | closure rows; publication atomic; `effective_from` |
| `offerings`, `offering_sections` | exact catalogue/programme/period version FKs; capacity columns (physical, instructional, safety, override) with check `override <= safety` |
| `registration_aggregates`, `registration_course_outcomes`, `registration_transitions` | unique `(organization_id, learner_id, intent_id)`; unique `(registration_id, intent_id)` for transitions (API_DESIGN_SPEC vocabulary: no bare `operation_id` in a new contract; the transition kind is bound through `catalogue_operation_id`); transitions append-only |
| `capacity_reservations` | unique `(section_id, seat_ordinal)` and `(section_id, learner_id)` partial on active; `enrolled_count` as a view |
| `waitlist_positions`, `waitlist_offers` | partial unique index: at most one current offer per released seat |
| `lecturer_assignments` | effective interval; workload rule version |
| `registration_drafts`, `registration_draft_items` | version; no FK to reservations |

Constraints: no counter column is a source of truth; prerequisites are rows referencing versions, not JSON on a course; dates `timestamptz` for instants; no cascade delete from learner to history; `Decimal` money as strings; existing `course_offerings.max_enrollment/current_enrollment` and `university_courses.prerequisites` JSON are deprecated.

---

## Security, Privacy & Offline

**Threats:** over-enrolment through races; stale-snapshot registration; prerequisite bypass via code lookup; seat hoarding; waitlist queue manipulation; cross-school registration; tampering with catalogue versions; publication without review; learner draft disclosure; replay of transitions; fee obligations invented; staff over-assignment.

**PII classes:** learner identity and programme, achievements, accommodation (health), schedules, fee obligations, waitlist positions.

**Audit events:** period version change, evaluation outcomes (rule and evidence versions), registration commits and refusals, transitions, reservations, waitlist offers and responses, offering publication, capacity overrides, lecturer assignments, catalogue publication, draft changes. Audit writes atomic.

**Offline:** Online-only unless a section says otherwise. Authoritative decisions, publications, custody events, settlement and capacity commits are connected ceremonies; a queued replay could apply stale authority (INV-AUTHZ-004). Read-only cached views, where a section permits them, are version-stamped, expire, are bound to the principal and school, and are purged or locked on logout, principal switch, revocation or device loss. Registration, transitions, waitlist responses and publication are online-only; the draft is server-retained and not cached offline; browse may be a version-stamped, expiring read view only if the profile approves it.

**Authorization denials:** counted by operation class and reason and logged with correlation id only; no learner, programme, course, grade, accommodation or school identifier and no request payload appears in the log line, metric label or response (CLAUDE.md rule 8); `PREREQUISITE_UNMET` carries only the safe reason class.

**Retention:** registrations and transitions are institutional history; drafts shortest necessary; per the legal matrix.

---

## Non-Functional Requirements

| Area | Requirement |
|------|-------------|
| Latency | Evaluation p95 <= 500 ms; submit p95 <= 900 ms outside the opening spike; browse page p95 <= 400 ms; catalogue publish p95 <= 5 s for 2,000 items. |
| Data budget | Browse page <= 60 KB for 50 offerings; drafts <= 10 KB; no images. |
| Device and network | Meets the profile budget on a 2-3 GB RAM Android phone over 3G (first browse <= 3 s after install). |
| Scale | Registration opening spike of 5,000 learners in 10 minutes handled by atomic reservation with typed retry-after; 20,000 learners per institution; 2,000 offerings per period. |
| Availability, RPO, RTO | Registration is a critical window; planning RPO per OWNER-OPS-001; reservations expire server-side. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent. |
| Localisation | Multi-script course titles, RTL, school-local dates and calendars, credit/contact terminology from the profile; no locale supplies rules. |
| Accessibility | WCAG 2.2 AA; plain-language consequences; accessible schedule grid. |
| Retention | Per legal matrix. |

---

## Observability & Operations

- **Plan-declared production signals (SOURCE-BP-CAND-0503 to -0512):** `registration_conflict`, `waitlist_offer_age`, `capacity_invariant_failure`.
- **Logs:** request id, route template, status, duration, release SHA, opaque ids; never grades, accommodations or fee amounts.
- **Metrics (bounded labels):** `registration_commits_total{result}`, `registration_capacity_conflicts_total`, `registration_snapshot_conflicts_total`, `registration_transition_total{kind,result}`, `waitlist_offers_open`, `waitlist_offer_expired_total`, `capacity_projection_mismatch_total`, `catalogue_publications_total{result}`, `draft_conflicts_total`.
- **Alerts:** capacity invariant failure (page), projection mismatch, offer ageing beyond policy, publication failure.
- **Runbooks:** release expired reservations, reconcile a lost-response commit, recompute the projection, supersede a catalogue manifest, correct a registration.
- **Support tooling:** read-only registration timeline; no row edits.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Recovery |
|---------|-----------|------------------------|----------|
| Network loss on submit | No acknowledgement | "Not confirmed" | Replay by intent id returns the committed set |
| Provider outage (notice) | Delivery state | Registration stands; notice pending | Retry notice |
| Partial write | Transaction | All or none | Retry |
| Duplicate request | Idempotency key | Same result | None |
| Concurrent edit | `baseVersion` | Conflict banner | Re-apply |
| Last-seat race | Unique reservation | `CAPACITY_CONFLICT` | Waitlist or choose another |
| Snapshot changed | Version check | `STATE_CONFLICT` with the changed item | Re-evaluate |
| Lost response | Intent id | Same set | None |
| Revoked access mid-flow | Per-request check | Denied | Reassign |
| Expired reservation | Expiry job | Seat released | Retry registration |
| Catalogue publication crash | Transaction | No partial catalogue | Re-run publish |

---

## Rollout, Migration & Feature Flags

- **Release-profile gating:** disabled in FIRST_SCHOOL_PORTAL_V1; each operation (evaluate, submit, add, drop, swap, withdraw, correct, waitlist, offering, catalogue, browse, draft) has its own manifest row; legacy tenant-wide routes stay disabled.
- **Migration order:** record the reconciliation decision; expand (versioned catalogue, offerings, reservations, transitions with school keys and RLS); backfill school keys and import legacy offerings and enrolments as read-only historical rows; dual-read behind rows; contract (deprecate counters and JSON prerequisites) only by later migration. Idempotent; reversible by row disable.
- **Import from existing systems:** legacy `course_offerings`, `student_course_enrollments`, `course_enrollments` become read-only history; prerequisites JSON is migrated into versioned rule rows under review, never silently.
- **Flag and kill switch:** per-operation rows; emergency-disable key; registration kill switch freezes new commits without altering existing registrations.
- **Rollback plan:** Vercel rollback; expand steps stay; transitions append-only.

---

## Dependencies, Risks & Open Questions

| Kind | Item | Mitigation or owner |
|------|------|---------------------|
| Upstream | Timetable lane and academic publication lane | Exact published versions only. |
| Downstream | Features 85-87 consume offerings and registrations | Immutable version references. |
| Risk | Legacy counters and JSON prerequisites treated as authority | Deprecated; derived views; review of migrated rules. |
| Risk | Opening-spike overload | Atomic reservation, throttles, retry-after, load tests. |
| Risk | Catalogue closure complexity | Closure validation tests per selected model; only included kinds required. |
| Risk | Class-placement code reused for course registration | Aggregate reconciliation decision before migration. |
| Open question | Which period model and registration policy will a tertiary profile use? | Institution and owner; blocks enablement. |
| Open question | Is a tertiary profile planned? | Owner, LB-04 reversal. |

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **TERTIARY-PROFILE** (DECIDED). Is any tertiary profile planned (84, 85, 86, 87, 88, 89 Q2) and what defaults bind tertiary lanes? **Decided value:** No tertiary profile and no timetable in release 1 (LB-04, LB-05); every tertiary operation is absent. Defaults for the later profile: exam modes WRITTEN only (87); attendance eligibility with no rule answers PENDING/POLICY_MISSING, never INELIGIBLE, no grace or late conversion (86); attendance appeals accepted with no expiry until a window is set, reviewer differs from decider (86); course attendance is a separate aggregate (O-85-1); period model, grading, moderation, board and qualification rules are institution facts.
- **TERTIARY-INSTITUTION-FACTS** (OWNER-ONLY). Institution-supplied values for tertiary/TVET (77 programme rules and ethics, 84 authorities, 87 grading/board, 88 period model, 89 Q1 timetable values, 90 Q2 grading/GPA, 91 Q1 accreditor, 92 Q1 evidence classes). **Decided value:** Not decidable here: supplied by the institution and accreditor when a tertiary or TVET profile is proposed (queued as OWNER-TVET-001 and OWNER-TRANSCRIPT-001). Until then calculations refuse rather than guess. Stays open, owner-only.
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


### Open question from the cloud screens build (2026-12-23, PROVISIONAL)

- **OQ-SCREENS-88-1** (PROVISIONAL default: nobody new is admitted). May the registration routes (submit, add, drop, swap, withdraw, correct), gated today by role labels only, be bound to named school grants? The provisional OWNER-GRANT-001 table (branch `docs/owner-grant-001-provisional-20261223`, `a43d35e025`) lists `TERTIARY_REGISTRATION_SUBMIT`, `_ADD`, `_DROP`, `_SWAP`, `_WITHDRAW` and `_CORRECT`: a named grant plus the module assignment or relationship check, second factor required. It also lists `TERTIARY_DRAFT_DELEGATE` twice, once as "no holder: refused" and once as a named grant; the owner settles which row stands. The school-capability catalogue in `backend/src/auth/role-grants` lists none of the six registration ids, and no release operation id covers these routes. The learner's own path stays excluded (LB-08). Until answered, the routes are unchanged and no portal screen is built for them. **Since ruled for submit only (PROVISIONAL, J071, b0101 brief; the owner confirms before main):** `POST /tertiary/registrations/submit` and `/evaluate` admit only a holder of `TERTIARY_REGISTRATION_SUBMIT` at the offerings' school with a proven second factor, read again with the factor in the writing transaction and on a replayed answer; a role label admits nobody, and a stored answer is returned only to the person who committed it. The plain commit `POST /tertiary/registrations` admits the same way. The learner's own path stays excluded (LB-08; the registration-actors row names the learner, so this is the narrower PROVISIONAL choice), and a grant holder whose own profile is the learner's `profile_id` is refused on both routes (`TERTIARY.REGISTRATION.OWN_RECORD_REFUSED`); a learner with no linked profile cannot be matched. The transitions, the module assignment or relationship check and the portal screen are not built. *Verified by:* `backend/src/university/tertiary-registration-submit.grant.http.spec.ts`.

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
- Predicate matrix: one fixture valid, then mutate each named predicate separately (subject, school, membership ended/future, window, prerequisite, co-requisite, waiver, repeat, each load kind, accommodation, timetable collision); each refuses before reservation; restoring restores.
- Snapshot race: change catalogue, achievement, timetable or membership version between validation and commit while two actors compete; one commit or explicit conflict.
- Concurrency on real PostgreSQL: 200-way registration for 50 seats; waitlist release with two workers; lecturer assignment at a workload limit.
- All-or-none intent: one full course commits nothing; corrected intent commits all; lost response reconciles.
- Transitions: each of add/drop/swap/withdraw/correct x (success, wrong authority, stale base, closed window, capacity change, retry identity).
- Catalogue: author-first ordering without circular dependency, closure validation per selected model, crash-injection at each publish step, concurrent supersession.
- Browse and draft: hidden offerings affect neither rows nor counts; cursor restart; draft reserves nothing; replacement conflict keeps the prior draft.
- Static guards: no literal credit/load/window/workload/grade constants in policy code.
- Existing suites to keep green: `academic/*enrollment*`, `student-course-enrollment-race.util.spec.ts`, `subjects-enrollments*`, `university-write*`, `university-chair-sections*`, `university-courses-read*`.

---

## DevSecOps & Supply Chain

**STRIDE per operation**

| Operation or flow | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
|-------------------|----------|-----------|-------------|------------------------|-------------------|------------------------|
| Submit registration | Learner principal | Idempotency, snapshot version | Commits and refusals audited | No grades/accommodation in errors | Opening-spike throttle, queue | Per-learner capability; no cross-learner commits |
| Transitions | Principal from session | Base version, operation identity | Transition audited | Minimal consequence text | Rate limit per learner | Window and authority per kind |
| Waitlist | Learner principal | Unique current-offer index | Offer audited | Position visibility policy | Offer bounds | No auto-enrolment |
| Offering and assignment | Coordinator identity | Versioned capacity, safety cap check | Overrides audited | Workload visible to authorised only | Batch limits | Title does not grant authority |
| Catalogue publish | Publisher identity | Immutable versions, atomic closure | Publication audited | n/a | Publication rate limit | Editor cannot publish |
| Browse/draft | Learner principal | Draft versioned | Draft audit minimal | Hidden offerings leak nothing | Browse throttle | Cannot read other drafts |

**Standards mapping:** OWASP ASVS V2 (authentication), V3 (session), V4 (access control), V7 (error handling and logging), V8 (data protection), V13 (API); OWASP API Top 10 2023 API1 (object-level authorization), API2 (authentication), API3 (property-level authorization), API4 (resource consumption), API5 (function-level authorization), API6 (sensitive business flows), API8 (misconfiguration), API9 (inventory). Each is exercised by at least one anchor or a recorded N/A reason.

**Scanners and rules:** Semgrep rules live in `.claude/semgrep/brightpath-invariants.yml`; any new invariant check is added there and the ratchet baseline (`.semgrep-baseline`) may only fall. SAST, dependency, secret and licence scans run on push to `main` per the owner CI policy; a scanner with a missing target or suppressed exit is a failure (INV-SEC-017). DAST only against an explicit allowlisted non-production origin (INV-SEC-019).

**Secrets:** never in code, migrations, fixtures or logs (INV-SEC-001, INV-SEC-005); provider keys live in the platform secret store with a rotation owner; verification masks `backend/.env` and admits no application environment; no live Supabase mutation by an agent (owner rule G-18).

**Dependencies:** no new runtime dependency is added unless listed below; any addition needs licence, maintenance, CVE policy and lockfile review (INV-SEC-016) and a frozen `pnpm-lock.yaml`.

**Supply chain and release:** the release artifact is immutable and content-addressed; the exact artifact digest and profile id bind the security verdict (ADR-007, `BP-RELEASE-ARTIFACT-001`); SBOM and signature impact: none added by this feature beyond the standard pipeline.

**Least privilege:** the backend connects as `service_role` and bypasses RLS, so every query carries explicit tenant, school and resource predicates; RLS independently protects non-bypassing roles; no client receives a service key.

**Feature-specific:**
- No new runtime dependency; schedule conflict detection is implemented over published timetable versions.
- Import of legacy prerequisite JSON is reviewed, not auto-trusted.
- Semgrep rule (new): forbid counter columns as authorisation inputs in registration code.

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
- `backend/src/academic/*` (enrollment create service, race util, subjects enrollments, program enrollments, courses, programs, option groups), `backend/src/university/*` (write service, chair sections, courses read, authorization context), `backend/src/enrollments/*` (serializable transaction runner, capacity arbitration).
- Shared idempotency, audit, pagination and organization-scope helpers; the D2 policy helper `backend/src/common/graph-tertiary-registration-policy-helper.ts` for pure rules.

**Feature-specific:**
- Introduce versioned catalogue and registration aggregates beside legacy tables; do not extend `course_offerings` counters.
- Services split by concern (evaluation, commit, transitions, waitlist, offerings, workload, catalogue, browse, draft) each under 200 lines; `university-write.service.ts` is not grown.
- Keep the existing `runEnrollmentSerializableTransaction` retry/conflict mapping pattern for capacity commits.

---

## UX Content, Design System & Accessibility

- **Design system:** web uses MUI v7 only, styled with `sx` or `styled()`, theme tokens for colour, spacing and typography (no Tailwind in new web code); native uses Material 3 / Cupertino widgets and no WebView.
- **Information architecture:** each view has one primary action, breadcrumbs for nested views, and a visible state banner for denied, stale, conflict, offline and indeterminate cases; navigation absent for unauthorised routes is presentation only.
- **Copy and microcopy:** plain language at roughly grade 8, active voice, errors say what happened and what to do next ("Reload to see the latest version"), never blame the user, never expose codes or identifiers; destructive actions name the effect and require a typed confirmation where the invariants say so.
- **Localisation and RTL readiness:** all strings are message keys with ICU plural and date formats; layouts use logical properties (start/end) so RTL scripts work; English is the only enabled locale at release 1 (OWNER-UX-001) and others are candidates, not claims; school-local dates, times and currency formats come from the tenant profile.
- **Responsive and low bandwidth:** layouts reflow from 360 px; no horizontal page scroll; lists paginate; images are optional; no auto-refresh faster than 60 s; works on a 2-3 GB RAM Android phone over 3G within the data budget.
- **WCAG 2.2 AA:** keyboard operation and visible focus, screen-reader names and landmarks, `aria-live` for async results, contrast >= 4.5:1 text and 3:1 UI, touch targets >= 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception), status never by colour alone, reduced-motion respected. Tested with automated axe checks in Vitest/Playwright and a manual keyboard and screen-reader pass recorded as release evidence.

**Feature-specific:**
- Consequences before confirm: "Dropping COURSE after DATE may change your fees; a separate notice will say how." No penalty wording unless the approved policy defines it.
- Capacity: "Seats are confirmed only when you submit; this preview does not hold a seat."
- Unmet prerequisite: names the rule and what to do (apply for a waiver, request an equivalency review) without exposing other learners' data.
- Per-course results use plain statuses ("Registered", "Not registered: class is full") never a single misleading "Success".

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
- Registrations, achievements and accommodation data are personal data; accommodation is special category and only operational effects (extra time, room) leave its partition.
- Automated decisions: prerequisite and capacity outcomes are rule-based with explanation and appeal; no opaque scoring.
- Fee obligations reference approved fee policy; no financial data is invented or inferred.
- Cross-school visibility is denied; group-level aggregates are separate platform views.

---

## Documentation & Support

- **API documentation:** Swagger decorators on every new or changed endpoint; `backend/openapi.json` regenerated through `npm run swagger:export`; generated TypeScript and Dart projections refreshed through the pinned scripts.
- **Living references:** update `docs/architecture/ROUTE_CLASSIFICATION.md` when a route changes surface; `docs/architecture/RBAC.md` when a capability changes; the release profile and `PRODUCT_REQUIREMENT_REGISTER.csv` status through the governed rebind, never by hand-editing receipts.
- **Operator and teacher guides:** a short task-based guide in `docs/` for each affected role, in plain language, with screenshots only when the screen exists.
- **Runbooks:** each new operational failure mode gets an entry under `docs/ops/RUNBOOKS/` with detection, containment and recovery.
- **Release notes:** one entry in `CHANGELOG.md` per shipped behaviour change, naming the release profile and the feature.
- **Training and support routes:** support requests route to the solo operator in release 1 (OWNER-OPS-001); the support macro names the exact journey and the known limits.

**Feature-specific:**
- Registrar guide: period models, catalogue authoring and publication, offerings, capacity and overrides, workload, waitlist.
- Learner guide (later profile): browse, draft, register, add/drop/swap/withdraw, waitlist.
- Runbooks: release reservations, reconcile a commit, recompute projections, supersede a manifest.
- Migration note: legacy counters and JSON prerequisites are deprecated.

---

## Blueprint Reconciliation

**BLUEPRINT.md spans behind this feature** (all `ACCEPTED`, `owner_decision` none): BP-SPAN-0811 (line 4269, chapter 19 Course Registration and Management), 0813 (4282, Semester Structure), 0818 (4320, Prerequisites Check), 0820 (4334, Prerequisites Check), 0824 (4362, Registration Process), 0826 (4373, Add/Drop Period), 0828 (4383, Waitlists), 0830 (4398, Lecturer Assignment), 0832 (4411, Lecturer Assignment), 0834 and 0836 (4425 and 4432, Section Management); candidates BP-CAND-0503 to BP-CAND-0512; the five tertiary catalogue requirements are carried by BP-CAND-0503, 0506, 0510, 0512 and BP-TERTIARY-DECISION-CATALOGUE-BOUNDARIES-001.

**Contradictions and resolutions**

| # | Conflict | Resolution |
|---|----------|------------|
| 1 | BLUEPRINT line 4411 area shows "four courses or twelve credits" as an example workload limit and line 5309 an example learner taking four courses. | Resolved: examples only per BP-CAND-0511; the effective-dated workload rule is versioned policy (FR-017). |
| 2 | BLUEPRINT line 4334 rejects hard-coded `grade NOT IN ('F','E')`; the live `university_courses.prerequisites` is unversioned JSON and the grade lists differ across modules. | Resolved: prerequisites are versioned rule rows over immutable achievements (FR-006, FR-020). |
| 3 | BLUEPRINT references an `enrolled_count` style counter; line 4362 calls it a checked projection. The live `course_offerings` uses `max_enrollment` and `current_enrollment` counters as authority. | Resolved: counters are projections; reservations are truth (FR-007). |
| 4 | BLUEPRINT presents waitlist as "separately activated candidate". | Resolved: separate operation (FR-015), disabled by default. |
| 5 | Live `POST /university/course-offerings` states offerings have no school key and require tenant-wide authority; ADR-006 requires leaf-school predicates. | Resolved by migration plan; routes stay disabled until done. |
| 6 | The plan reuses the school class-placement code for enrolment; tertiary course registration has different semantics (sections, capacity, windows). | OPEN: aggregate reconciliation decision, a successor to `DECISION::BP-BLUEPRINT-0505-001` (which approves the requirement but not implementation or activation); engineering lead with domain review, before migration. |
| 7 | The release profile has school enrolment only and excludes tertiary. | Resolved: all rows disabled (LB-04). |
| 8 | Credit, load, window, waitlist and period-model values for any tertiary institution. | OPEN: institution/owner decision, LB-07 pattern; blocks enablement. |

---

## Acceptance Criteria (Gherkin)

Anchors named in the Test Coverage Map are `JEST-CASE <file>::<describe> <it>` strings (Jest full name = describe path and test name joined by one space). Every scenario below cites its PRODUCT_SPEC acceptance id and requirement id; control prerequisites are written as verification-gate behaviour.

### US-88.1 — Registration policy stays distinct from timetable, attendance, progression and examination

J158/J159 AC1 (FR-001, FR-009; PROVISIONAL). With no publication the
institution cannot use the corresponding rule. A named, stepped-up school
drafter records load kinds and integer limits, optional accommodation authority,
or late drop/swap terms (notation and explicit notice/refund decisions).
A different named publisher reviews the newest unchanged draft. Only publication
adds a reader version. New evaluations use the highest effective version from
the UTC start date, never before publication; a late permission must match it.
No existing decision changes. Both families are institution-wide, not scoped
by programme or period. History is paged newest first. Each act records reason,
actor and intent. Refuse stale or changed intents; recheck acting school, live
grant and session after locking even on replay. No other outcome is approved.

#### Scenario: Registration approved alone claims no timetable, attendance, progression or examination coverage (BP-BLUEPRINT-0503-AC-001 / BP-BLUEPRINT-0503-001)
*   **Given** registration approved while timetable, progression and examinations remain unapproved
*   **And** a registration proposal with an independent mapping removed
*   **When** coverage and activation are evaluated
*   **Then** each separate family and operation keeps its trace and independent activation boundary
*   **And** the proposal cannot claim coverage for the omitted outcome
*   **And** this classification control emits no registration, timetable, attendance, progression or examination effect

---

### US-88.2 — Academic periods are an effective-dated model, not an inference from institution type

#### Scenario: J094-AC1 — School calendar publication (BM-348, PROVISIONAL)
*   **Given** a live school grant `tertiary.academic_period.draft` or `tertiary.academic_period.publish`, either holder can read that school's versions and drafts from Academic periods.
*   **When** the drafter saves a version and a different publisher proves a second factor and publishes that exact draft
*   **Then** the transaction appends history and maintains one semester by tenant, institution and period key, including on supersession. Reject an ambiguous academic year and inclusive date overlap with another published period of the same model. No role label, support session, other tenant or sibling school admits.
*   **J094-AC2** Registration sources, windows and grade terms treat a semester without a link to the same tenant and school as absent.
*   **J094-AC3** Only the newest unchanged draft for that school and period may be published. Recheck authority in the transaction. Missing or ambiguous year refuses before any write and allows retry with the same intent.
*   **J094-AC4** Derive the key from the selected academic year and period name. Keep the same intent through retries and reverted edits in the same school.
*   **J094-R2 (PROVISIONAL)** Dean sections read only the acting school’s linked semester. Publication and replay require live session assurance after the school lock. A missing draft releases the request key.

#### Scenario: Switching from semesters to blocks keeps history and infers no dates (BP-BLUEPRINT-0504-AC-001 / BP-BLUEPRINT-0504-001)
*   **Given** a profile switching from semesters to blocks across an effective date
*   **And** an approved period version with registration, add/drop, break, exam and result-publication intervals in the school timezone
*   **When** periods are created, read and a calendar date is published
*   **Then** existing historical periods retain their model and future periods use the approved version
*   **And** invalid ordering under the selected model is rejected and prior versions are preserved
*   **And** no dates are inferred from semester or trimester labels
*   **And** publishing a calendar date does not publish results or bypass result approval

---

### US-88.3 — Registration validates authority, membership, prerequisites, load, timetable and atomic capacity together

#### Scenario: Last seat reserved concurrently while a prerequisite result is corrected (BP-BLUEPRINT-0505-AC-001 / BP-BLUEPRINT-0505-001)
*   **Given** one remaining seat
*   **And** two actors and a prerequisite result being corrected
*   **When** both register concurrently
*   **Then** a commit occurs only if the single authoritative snapshot and atomic capacity remain valid
*   **And** otherwise an explicit conflict is returned

#### Scenario: Each registration predicate mutated alone refuses before reservation (BP-BLUEPRINT-0505-FRESH014-AC-001 / BP-BLUEPRINT-0505-001)
*   **Given** a valid registration fixture with current actor and membership, window, rule and evidence versions, all declared load kinds, accommodation, timetable and capacity
*   **When** each predicate is mutated separately: wrong subject or school, ended or future membership, closed window, unmet prerequisite or co-requisite, invalid waiver or equivalency, incompatible repeat or progression rule, each credit, contact, practical or placement load bound, stale or unauthorised accommodation, unauthorised timetable collision
*   **Then** each refuses before reservation or commit
*   **And** restoring the exact predicate restores the valid result
*   **And** the fixture names its actual load kinds and accommodation authority rather than assuming universal values

#### Scenario: Version change between validation and commit while two actors compete for the last seat (BP-BLUEPRINT-0505-FRESH014-AC-002 / BP-BLUEPRINT-0505-001)
*   **Given** a catalogue, achievement, timetable or membership version change between validation and commit
*   **And** two actors competing for the last seat
*   **When** both commit
*   **Then** only one result commits against the admitted consistent snapshot or an explicit conflict is returned
*   **And** no stale check is combined with newer capacity or evidence

---

### US-88.4 — Prerequisites come from immutable catalogue and achievement versions with explainable outcomes

#### Scenario: Transfer equivalency corrected during prerequisite evaluation keeps exact evidence (BP-BLUEPRINT-0506-AC-001 / BP-BLUEPRINT-0506-001)
*   **Given** a transfer equivalency corrected while prerequisites are being evaluated
*   **When** the prerequisite decision is produced
*   **Then** the decision retains the exact catalogue and achievement evidence and rule version
*   **And** a safe unmet-rule or appeal outcome is shown
*   **And** no unscoped code lookup or hard-coded grade list decides

---

### US-88.5 — Registration commits idempotently with truthful per-course and fee outcomes

#### Scenario: Several courses with one capacity conflict and a fee rule return truthful per-course state (BP-BLUEPRINT-0507-AC-001 / BP-BLUEPRINT-0507-001)
*   **Given** several courses where one has a capacity conflict
*   **And** a fee rule requiring an obligation
*   **When** the registration is submitted
*   **Then** per-course state is truthful
*   **And** a separate exact-money obligation is created only as the approved fee policy requires
*   **And** no paid status is invented

#### Scenario: All-or-none intent with a full course commits nothing; the corrected intent commits atomically (BP-BLUEPRINT-0507-FRESH015-AC-001 / BP-BLUEPRINT-0507-001)
*   **Given** courses A and B with capacity and C full
*   **And** one all-or-none registration intent
*   **When** the intent is submitted, a C seat is released and a separately authorised corrected intent is submitted, then the response is lost
*   **Then** C returns a capacity conflict and A and B are reported not committed
*   **And** zero enrolments, reservations, obligations and delivery effects commit
*   **And** the corrected intent commits all three atomically with exactly their declared capacity and conditional fee identities
*   **And** the lost response reconciles that same committed set

---

### US-88.6 — Add, drop, swap, withdraw and correct are distinct versioned transitions

#### Scenario: Late swap with stale capacity and an approved accommodation applies the exact policy atomically (BP-BLUEPRINT-0508-AC-001 / BP-BLUEPRINT-0508-001)
*   **Given** a swap requested after a deadline with stale capacity
*   **And** an approved accommodation and an override policy
*   **When** the swap is processed
*   **Then** the exact transition and override policy is applied atomically
*   **And** notice and refund decisions are retained separately
*   **And** no state leaves the learner with both or neither seat unless the policy says so

#### Scenario: Add succeeds under its fixture and refuses on wrong authority, stale base, closed window or capacity change (BP-BLUEPRINT-0508-ADD-AC-001 / BP-BLUEPRINT-0508-ADD-001)
*   **Given** a valid add fixture
*   **And** wrong authority, stale base, closed window and concurrent capacity change cases
*   **When** add is requested and retried
*   **Then** a valid add preserves prior membership and history
*   **And** each refusal or conflict leaves no partial capacity or money effect
*   **And** retry returns the same transition identity
*   **And** notice and finance effects remain separately authorised

#### Scenario: Correct succeeds under its fixture and refuses on the same adverse cases (BP-BLUEPRINT-0508-CORRECT-AC-001 / BP-BLUEPRINT-0508-CORRECT-001)
*   **Given** a valid correct fixture
*   **And** wrong authority, stale base, closed window and concurrent capacity change
*   **When** correct is requested and retried
*   **Then** a valid correct preserves prior membership and history
*   **And** adverse cases refuse or conflict without partial effects
*   **And** retry returns the same transition identity
*   **And** notice and finance remain separately authorised

#### Scenario: Drop succeeds under its fixture and refuses on the same adverse cases (BP-BLUEPRINT-0508-DROP-AC-001 / BP-BLUEPRINT-0508-DROP-001)
*   **Given** a valid drop fixture
*   **And** wrong authority, stale base, closed window and concurrent capacity change
*   **When** drop is requested and retried
*   **Then** a valid drop preserves prior membership and history
*   **And** adverse cases refuse or conflict without partial effects
*   **And** retry returns the same transition identity
*   **And** notice and finance remain separately authorised

#### Scenario: Swap succeeds under its fixture and refuses on the same adverse cases (BP-BLUEPRINT-0508-SWAP-AC-001 / BP-BLUEPRINT-0508-SWAP-001)
*   **Given** a valid swap fixture
*   **And** wrong authority, stale base, closed window and concurrent capacity change
*   **When** swap is requested and retried
*   **Then** a valid swap preserves prior membership and history
*   **And** adverse cases refuse or conflict without partial capacity or money effects
*   **And** retry returns the same transition identity
*   **And** notice and finance remain separately authorised

#### Scenario: Withdraw succeeds under its fixture, keeps history and refuses the same adverse cases (BP-BLUEPRINT-0508-WITHDRAW-AC-001 / BP-BLUEPRINT-0508-WITHDRAW-001)
*   **Given** a valid withdraw fixture
*   **And** a graded enrolment
*   **And** wrong authority, stale base, closed window and concurrent capacity change
*   **When** withdraw is requested and retried
*   **Then** a valid withdraw preserves prior membership and history and never erases a graded enrolment
*   **And** adverse cases refuse or conflict without partial effects
*   **And** retry returns the same transition identity
*   **And** notice and finance remain separately authorised

---

### US-88.7 — Waitlist offers are bounded and atomic

#### Scenario: Two workers observing one released seat create at most one bounded offer (BP-BLUEPRINT-0509-AC-001 / BP-BLUEPRINT-0509-001)
*   **Given** one released seat observed by two workers
*   **And** a notification failure
*   **When** both attempt to create an offer
*   **Then** at most one time-bound waitlist offer exists
*   **And** remaining positions are preserved after the notification failure
*   **And** no automatic enrolment occurs

---

### US-88.8 — Offerings are published with effective staff authority, bounded capacity and explicit section policy

#### Scenario: Coordinator without a teaching assignment publishes; stale assignment or invalid override refuses only the affected transition (BP-BLUEPRINT-0510-AC-001 / BP-BLUEPRINT-0510-001)
*   **Given** a current academic coordinator with offering-create authority and no teaching assignment
*   **And** each assigned lecturer satisfying qualification and workload rules separately
*   **And** a department title alone, a stale assignment, an invalid capacity override or an unadmitted delivery provider
*   **When** publication is attempted
*   **Then** the coordinator can publish the exact catalogue, programme and period offering
*   **And** each failing condition refuses only the affected transition before publication
*   **And** no override exceeds physical safety capacity

#### Scenario: Racing lecturer assignments at a workload limit enforce the effective rule (BP-BLUEPRINT-0511-AC-001 / BP-BLUEPRINT-0511-001)
*   **Given** lecturer assignments racing at a workload limit
*   **And** a lecturer with several effective assignments
*   **When** assignments are made, ended or corrected and the workload projection is read by an authorised viewer, another school and an unauthorised viewer
*   **Then** the effective rule is enforced across assignments and a versioned authorised override is required (no example four-course limit)
*   **And** the projection reports exact course count, teaching-credit total and weekly contact hours with rule and source versions
*   **And** ending or correcting an assignment changes the current projection without rewriting historical workload
*   **And** another school or an unauthorised viewer sees neither rows nor totals

#### Scenario: Learner section choice is denied under administrator placement and allocated once under choice policy (BP-BLUEPRINT-0512-AC-001 / BP-BLUEPRINT-0512-001)
*   **Given** two valid sections of one offering
*   **And** a profile requiring administrator placement and a separate profile with explicit learner choice
*   **When** a learner requests section choice, the response is lost, and policy or capacity changes before commit
*   **Then** under administrator placement the transition is denied and the configured allocation path is preserved
*   **And** under learner choice the learner selects one available section and receives its exact versioned result
*   **And** duplicate response loss does not allocate twice
*   **And** only the authorised allocator can place under cohort or administrator placement
*   **And** a changed policy or capacity before commit gives a typed refusal or conflict

---

### US-88.9 — Catalogue is authored as immutable versions and published as a reviewed closure

#### Scenario: Distinct programme drafts are created without default titles, durations, credits or scales (BP-TERTIARY-PROGRAMME-VERSION-AC-001 / BP-TERTIARY-PROGRAMME-VERSION-001)
*   **Given** distinct undergraduate, postgraduate and competency-based draft programmes under explicit isolated policy fixtures
*   **And** an empty authorised catalogue with independent component versions authored first
*   **When** programme versions are created, replayed and superseded concurrently
*   **Then** no diploma title, duration, credit minimum, regulator or grading scale becomes a default
*   **And** wrong-leaf components, missing rule provenance, incompatible units, invalid effective interval, stale base and concurrent supersession refuse or conflict
*   **And** retry preserves one draft and an enrolled learner keeps the original published version
*   **And** a programme referencing authored components has no programme and course circular dependency
*   **And** a flat-parent or credit-only programme needs no unrelated faculty or competency mode while omitting a required parent or component refuses

#### Scenario: Course drafts refuse duplicates, unknown references, cycles and stale bases (BP-TERTIARY-COURSE-VERSION-AC-001 / BP-TERTIARY-COURSE-VERSION-001)
*   **Given** a valid course draft with a policy-defined code namespace, exact units and rule references
*   **And** a duplicate identity, a cross-school or unknown prerequisite, a prohibited cycle, a permitted co-requisite, a stale base and a conflicting revision
*   **When** course versions are created, replayed and superseded
*   **Then** the valid draft retains its namespace, units and rule references
*   **And** each failing case refuses before commit and cycles are distinguished from permitted co-requisites
*   **And** response-loss replay returns the same version
*   **And** a changed rule cannot alter an existing offering, registration or published achievement
*   **And** an A-F or numeric-grade example supplies no prerequisite rule
*   **And** a new course version does not rewrite an existing programme component association

#### Scenario: Valid reviewed closure publishes atomically; anything else refuses without a partial catalogue (BP-TERTIARY-CATALOGUE-PUBLISH-AC-001 / BP-TERTIARY-CATALOGUE-PUBLISH-001)
*   **Given** a complete reviewed catalogue snapshot with an effective interval and approval policy
*   **And** a missing or unreviewed component, a wrong leaf, an incompatible rule version, stale publisher authority, an inconsistent dependency and concurrent supersession
*   **And** a permitted flat department model without faculty, a credit-only programme and a competency programme with its units
*   **When** publication is attempted, a crash is injected before commit, and the response is lost after commit
*   **Then** publication succeeds only with the exact required closure and refuses atomically otherwise
*   **And** a crash before commit exposes no partial catalogue and loss after commit reconciles the same manifest
*   **And** the manifest cannot auto-enrol, award or enable an unadmitted operation and previous learner, offering and result references stay
*   **And** draft-edit authority alone cannot publish and changing any referenced reviewed version invalidates the attempt

---

### US-88.10 — Learners browse the published catalogue and keep a server-side draft without reserving seats

#### Scenario: Browse paginates and filters by policy categories; hidden offerings affect nothing (BP-TERTIARY-OFFERING-BROWSE-AC-001 / BP-TERTIARY-OFFERING-BROWSE-001)
*   **Given** a valid learner browsing more than one page with configured category and stage filters
*   **And** unpublished, wrong-programme, wrong-school or unauthorised offerings
*   **When** the learner browses, membership is revoked and the query or cursor changes
*   **Then** the configured categories are filtered without being treated as universal
*   **And** hidden offerings affect neither rows nor counts
*   **And** revoked membership or a changed query or cursor refuses or restarts explicitly
*   **And** empty, unavailable and stale results stay distinct
*   **And** eligibility and capacity previews are advisory and do not reserve a seat or commit a registration

#### Scenario: Server draft keeps selections, shows load and conflicts, and reserves nothing (BP-TERTIARY-REGISTRATION-DRAFT-AC-001 / BP-TERTIARY-REGISTRATION-DRAFT-001)
*   **Given** an explicit learner-choice fixture
*   **And** a wrong learner or school, a forbidden choice mode, a stale draft base and concurrent replacement
*   **When** the learner selects and removes offerings, loses a response, replaces and discards the draft, then submits
*   **Then** the exact load and timetable-conflict preview is shown and one server draft is retained after the lost response
*   **And** refusals and conflicts never lose the prior draft
*   **And** no draft action reserves capacity or creates fees or messages
*   **And** final submit uses the registration commit and revalidates catalogue, authority, load, timetable and capacity
*   **And** unsupported offline persistence is not implied
*   **And** a draft retains the exact selected section but allocates no seat until the independent commit

### FR-025 — University course writer

- **FR-025-AC1** Given a person holding only the stored `university.course.draft` grant at a school, when they draft a course for a department of that school and edit it, then one draft is kept and no course exists yet; a person without the grant, another school's holder, a support session and a role label are refused, and another school's department is not found.
- **FR-025-AC2** Given a draft, when a different person holding `university.course.publish` publishes it, then the course is published; the drafter or an editor of that draft is refused.
- **FR-025-AC3** Given a published or existing course, when a new version is drafted, then the course is unchanged until the version is published, the earlier version is kept and the course id does not change.
- **FR-025-AC4** Given a published course, when it is retired, then its sections and enrolments are kept, it leaves the course figure and it accepts no new version or section.
- **FR-025-AC5** Given a live course or open draft with a code, when the same school drafts that code, then it is refused; another school may use it, and a retired course frees it.
- **FR-025-AC6** Given published, draft, retired and legacy courses, when any course figure is read, then it counts published, not retired courses once each, and drafts and retired are their own figures.
- **FR-025-AC7** Given a holder of either grant, when they open the portal, then the menu offers "Course catalogue", departments and courses are chosen from lists, and a person without either grant sees no entry.
- **FR-025-AC8** Given a department with course versions, when it is deleted, then the delete is refused with their number and nothing is deleted; a department with none is still deleted.
- **FR-025-AC9** Given an open draft whose department has moved to another school, when it is edited or published, then it is refused as moved and nothing changes.
- **FR-025-AC10** Given a draft of a new course, when its author discards it, then it is recorded and removed, its code is free and it no longer blocks deleting the department; no one else may discard it, and a new version of an existing course is not discarded.
- **FR-025-AC11** Discard preserves a terminal tenant intent receipt. Concurrent retries produce at most one draft and creation audit. After discard the same intent must report that the draft was discarded, without allocating another course. Only the initiating author sees Discard.
- **FR-025-AC12** Publication, discard and retirement must predicate each write on the current school. An open draft from another school blocks retirement without naming that school or showing draft contents.
- **FR-025-AC13** (PROVISIONAL J103) From the menu, a named `academic.structure.manage` holder with a second factor can list, create and rename faculties and departments of their own operational school and end an empty department. No person, course, history or programme may be detached. No role label, support session, other school or other tenant admits. Refusal consumes no intent; repeating an accepted request creates no duplicate. A drafter can then select the department and a different publisher can publish the listed course.
- **FR-025-AC14** (PROVISIONAL J103) Every course and structure write takes the tenant's structure lock and, behind it, reads the caller's live duty and the unit's present school again. Given a duty that ended or a unit that moved school while the request waited, then nothing is written, and the same request key works once the cause is gone. A request id stands for its content: other content under it, or another intent under one request key, is refused.
- **FR-025-AC15** (PROVISIONAL J103) The answer of a rename or a move names no dean and no chair. The stored answer of a repeated request is given only while the record belongs to a school where the caller still holds the duty; a discarded draft answers that it was discarded.
- **FR-025-AC16** (PROVISIONAL J103, feature 62 FR-006..008) The institution rules port is answered by the stored grants. Given a holder of `university.curriculum_rule.version` with a second factor, when they draft a programme of a department of their school, then the person that school named for `institution.programme`, never the drafter, publishes it.

---

## Test Coverage Map

One row per `ac_map` entry of every graph task; machine-readable twin: `features/anchors/BPB-TERTIARY-REGISTRATION.json`. The graph write-path set is closed: D3 and D4 anchors are cases to be added to the nearest declared spec file, and a new source file outside the declared paths needs a graph amendment rather than an ad hoc file. State: `trace` = requirement-trace specification case; `new` = case to be authored in the declared file. No anchor reuses an existing test: a reused test must already prove its full AC at the right surface, and the nearby existing tests prove only adjacent behaviour, so they are listed below the table as regression guards, never as AC evidence.

| Scenario | Task | Requirement | AC | Executable anchor | State |
|----------|------|-------------|----|-------------------|-------|
| Registration approved alone claims no timetable, attendance, progression or examination coverage | D1 | `BP-BLUEPRINT-0503-001` | `BP-BLUEPRINT-0503-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Switching from semesters to blocks keeps history and infers no dates | D1 | `BP-BLUEPRINT-0504-001` | `BP-BLUEPRINT-0504-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Last seat reserved concurrently while a prerequisite result is corrected | D1 | `BP-BLUEPRINT-0505-001` | `BP-BLUEPRINT-0505-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Each registration predicate mutated alone refuses before reservation | D1 | `BP-BLUEPRINT-0505-001` | `BP-BLUEPRINT-0505-FRESH014-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Version change between validation and commit while two actors compete for the last seat | D1 | `BP-BLUEPRINT-0505-001` | `BP-BLUEPRINT-0505-FRESH014-AC-002` | `SPEC-CASE requirement-trace` | trace |
| Transfer equivalency corrected during prerequisite evaluation keeps exact evidence | D1 | `BP-BLUEPRINT-0506-001` | `BP-BLUEPRINT-0506-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Several courses with one capacity conflict and a fee rule return truthful per-course state | D1 | `BP-BLUEPRINT-0507-001` | `BP-BLUEPRINT-0507-AC-001` | `SPEC-CASE requirement-trace` | trace |
| All-or-none intent with a full course commits nothing; the corrected intent commits atomically | D1 | `BP-BLUEPRINT-0507-001` | `BP-BLUEPRINT-0507-FRESH015-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Late swap with stale capacity and an approved accommodation applies the exact policy atomically | D1 | `BP-BLUEPRINT-0508-001` | `BP-BLUEPRINT-0508-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Add succeeds under its fixture and refuses on wrong authority, stale base, closed window or capacity change | D1 | `BP-BLUEPRINT-0508-ADD-001` | `BP-BLUEPRINT-0508-ADD-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Correct succeeds under its fixture and refuses on the same adverse cases | D1 | `BP-BLUEPRINT-0508-CORRECT-001` | `BP-BLUEPRINT-0508-CORRECT-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Drop succeeds under its fixture and refuses on the same adverse cases | D1 | `BP-BLUEPRINT-0508-DROP-001` | `BP-BLUEPRINT-0508-DROP-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Swap succeeds under its fixture and refuses on the same adverse cases | D1 | `BP-BLUEPRINT-0508-SWAP-001` | `BP-BLUEPRINT-0508-SWAP-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Withdraw succeeds under its fixture, keeps history and refuses the same adverse cases | D1 | `BP-BLUEPRINT-0508-WITHDRAW-001` | `BP-BLUEPRINT-0508-WITHDRAW-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Two workers observing one released seat create at most one bounded offer | D1 | `BP-BLUEPRINT-0509-001` | `BP-BLUEPRINT-0509-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Coordinator without a teaching assignment publishes; stale assignment or invalid override refuses only the affected transition | D1 | `BP-BLUEPRINT-0510-001` | `BP-BLUEPRINT-0510-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Racing lecturer assignments at a workload limit enforce the effective rule | D1 | `BP-BLUEPRINT-0511-001` | `BP-BLUEPRINT-0511-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Learner section choice is denied under administrator placement and allocated once under choice policy | D1 | `BP-BLUEPRINT-0512-001` | `BP-BLUEPRINT-0512-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Distinct programme drafts are created without default titles, durations, credits or scales | D1 | `BP-TERTIARY-PROGRAMME-VERSION-001` | `BP-TERTIARY-PROGRAMME-VERSION-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Course drafts refuse duplicates, unknown references, cycles and stale bases | D1 | `BP-TERTIARY-COURSE-VERSION-001` | `BP-TERTIARY-COURSE-VERSION-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Valid reviewed closure publishes atomically; anything else refuses without a partial catalogue | D1 | `BP-TERTIARY-CATALOGUE-PUBLISH-001` | `BP-TERTIARY-CATALOGUE-PUBLISH-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Browse paginates and filters by policy categories; hidden offerings affect nothing | D1 | `BP-TERTIARY-OFFERING-BROWSE-001` | `BP-TERTIARY-OFFERING-BROWSE-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Server draft keeps selections, shows load and conflicts, and reserves nothing | D1 | `BP-TERTIARY-REGISTRATION-DRAFT-001` | `BP-TERTIARY-REGISTRATION-DRAFT-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Registration approved alone claims no timetable, attendance, progression or examination coverage | D2 | `BP-BLUEPRINT-0503-001` | `BP-BLUEPRINT-0503-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-registration-policy-helper.spec.ts::BPB-TERTIARY-REGISTRATION policy BP-BLUEPRINT-0503-AC-001 Registration approved alone claims no timetable, attendance, progression or examination coverage` | new |
| Switching from semesters to blocks keeps history and infers no dates | D2 | `BP-BLUEPRINT-0504-001` | `BP-BLUEPRINT-0504-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-registration-policy-helper.spec.ts::BPB-TERTIARY-REGISTRATION policy BP-BLUEPRINT-0504-AC-001 Switching from semesters to blocks keeps history and infers no dates` | new |
| Last seat reserved concurrently while a prerequisite result is corrected | D2 | `BP-BLUEPRINT-0505-001` | `BP-BLUEPRINT-0505-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-registration-policy-helper.spec.ts::BPB-TERTIARY-REGISTRATION policy BP-BLUEPRINT-0505-AC-001 Last seat reserved concurrently while a prerequisite result is corrected` | new |
| Each registration predicate mutated alone refuses before reservation | D2 | `BP-BLUEPRINT-0505-001` | `BP-BLUEPRINT-0505-FRESH014-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-registration-policy-helper.spec.ts::BPB-TERTIARY-REGISTRATION policy BP-BLUEPRINT-0505-FRESH014-AC-001 Each registration predicate mutated alone refuses before reservation` | new |
| Version change between validation and commit while two actors compete for the last seat | D2 | `BP-BLUEPRINT-0505-001` | `BP-BLUEPRINT-0505-FRESH014-AC-002` | `JEST-CASE backend/src/common/graph-tertiary-registration-policy-helper.spec.ts::BPB-TERTIARY-REGISTRATION policy BP-BLUEPRINT-0505-FRESH014-AC-002 Version change between validation and commit while two actors compete for the last seat` | new |
| Transfer equivalency corrected during prerequisite evaluation keeps exact evidence | D2 | `BP-BLUEPRINT-0506-001` | `BP-BLUEPRINT-0506-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-registration-policy-helper.spec.ts::BPB-TERTIARY-REGISTRATION policy BP-BLUEPRINT-0506-AC-001 Transfer equivalency corrected during prerequisite evaluation keeps exact evidence` | new |
| Several courses with one capacity conflict and a fee rule return truthful per-course state | D2 | `BP-BLUEPRINT-0507-001` | `BP-BLUEPRINT-0507-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-registration-policy-helper.spec.ts::BPB-TERTIARY-REGISTRATION policy BP-BLUEPRINT-0507-AC-001 Several courses with one capacity conflict and a fee rule return truthful per-course state` | new |
| All-or-none intent with a full course commits nothing; the corrected intent commits atomically | D2 | `BP-BLUEPRINT-0507-001` | `BP-BLUEPRINT-0507-FRESH015-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-registration-policy-helper.spec.ts::BPB-TERTIARY-REGISTRATION policy BP-BLUEPRINT-0507-FRESH015-AC-001 All-or-none intent with a full course commits nothing; the corrected intent commits atomically` | new |
| Late swap with stale capacity and an approved accommodation applies the exact policy atomically | D2 | `BP-BLUEPRINT-0508-001` | `BP-BLUEPRINT-0508-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-registration-policy-helper.spec.ts::BPB-TERTIARY-REGISTRATION policy BP-BLUEPRINT-0508-AC-001 Late swap with stale capacity and an approved accommodation applies the exact policy atomically` | new |
| Add succeeds under its fixture and refuses on wrong authority, stale base, closed window or capacity change | D2 | `BP-BLUEPRINT-0508-ADD-001` | `BP-BLUEPRINT-0508-ADD-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-registration-policy-helper.spec.ts::BPB-TERTIARY-REGISTRATION policy BP-BLUEPRINT-0508-ADD-AC-001 Add succeeds under its fixture and refuses on wrong authority, stale base, closed window or capacity change` | new |
| Correct succeeds under its fixture and refuses on the same adverse cases | D2 | `BP-BLUEPRINT-0508-CORRECT-001` | `BP-BLUEPRINT-0508-CORRECT-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-registration-policy-helper.spec.ts::BPB-TERTIARY-REGISTRATION policy BP-BLUEPRINT-0508-CORRECT-AC-001 Correct succeeds under its fixture and refuses on the same adverse cases` | new |
| Drop succeeds under its fixture and refuses on the same adverse cases | D2 | `BP-BLUEPRINT-0508-DROP-001` | `BP-BLUEPRINT-0508-DROP-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-registration-policy-helper.spec.ts::BPB-TERTIARY-REGISTRATION policy BP-BLUEPRINT-0508-DROP-AC-001 Drop succeeds under its fixture and refuses on the same adverse cases` | new |
| Swap succeeds under its fixture and refuses on the same adverse cases | D2 | `BP-BLUEPRINT-0508-SWAP-001` | `BP-BLUEPRINT-0508-SWAP-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-registration-policy-helper.spec.ts::BPB-TERTIARY-REGISTRATION policy BP-BLUEPRINT-0508-SWAP-AC-001 Swap succeeds under its fixture and refuses on the same adverse cases` | new |
| Withdraw succeeds under its fixture, keeps history and refuses the same adverse cases | D2 | `BP-BLUEPRINT-0508-WITHDRAW-001` | `BP-BLUEPRINT-0508-WITHDRAW-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-registration-policy-helper.spec.ts::BPB-TERTIARY-REGISTRATION policy BP-BLUEPRINT-0508-WITHDRAW-AC-001 Withdraw succeeds under its fixture, keeps history and refuses the same adverse cases` | new |
| Two workers observing one released seat create at most one bounded offer | D2 | `BP-BLUEPRINT-0509-001` | `BP-BLUEPRINT-0509-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-registration-policy-helper.spec.ts::BPB-TERTIARY-REGISTRATION policy BP-BLUEPRINT-0509-AC-001 Two workers observing one released seat create at most one bounded offer` | new |
| Coordinator without a teaching assignment publishes; stale assignment or invalid override refuses only the affected transition | D2 | `BP-BLUEPRINT-0510-001` | `BP-BLUEPRINT-0510-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-registration-policy-helper.spec.ts::BPB-TERTIARY-REGISTRATION policy BP-BLUEPRINT-0510-AC-001 Coordinator without a teaching assignment publishes; stale assignment or invalid override refuses only the affected transition` | new |
| Racing lecturer assignments at a workload limit enforce the effective rule | D2 | `BP-BLUEPRINT-0511-001` | `BP-BLUEPRINT-0511-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-registration-policy-helper.spec.ts::BPB-TERTIARY-REGISTRATION policy BP-BLUEPRINT-0511-AC-001 Racing lecturer assignments at a workload limit enforce the effective rule` | new |
| Learner section choice is denied under administrator placement and allocated once under choice policy | D2 | `BP-BLUEPRINT-0512-001` | `BP-BLUEPRINT-0512-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-registration-policy-helper.spec.ts::BPB-TERTIARY-REGISTRATION policy BP-BLUEPRINT-0512-AC-001 Learner section choice is denied under administrator placement and allocated once under choice policy` | new |
| Distinct programme drafts are created without default titles, durations, credits or scales | D2 | `BP-TERTIARY-PROGRAMME-VERSION-001` | `BP-TERTIARY-PROGRAMME-VERSION-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-registration-policy-helper.spec.ts::BPB-TERTIARY-REGISTRATION policy BP-TERTIARY-PROGRAMME-VERSION-AC-001 Distinct programme drafts are created without default titles, durations, credits or scales` | new |
| Course drafts refuse duplicates, unknown references, cycles and stale bases | D2 | `BP-TERTIARY-COURSE-VERSION-001` | `BP-TERTIARY-COURSE-VERSION-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-registration-policy-helper.spec.ts::BPB-TERTIARY-REGISTRATION policy BP-TERTIARY-COURSE-VERSION-AC-001 Course drafts refuse duplicates, unknown references, cycles and stale bases` | new |
| Valid reviewed closure publishes atomically; anything else refuses without a partial catalogue | D2 | `BP-TERTIARY-CATALOGUE-PUBLISH-001` | `BP-TERTIARY-CATALOGUE-PUBLISH-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-registration-policy-helper.spec.ts::BPB-TERTIARY-REGISTRATION policy BP-TERTIARY-CATALOGUE-PUBLISH-AC-001 Valid reviewed closure publishes atomically; anything else refuses without a partial catalogue` | new |
| Browse paginates and filters by policy categories; hidden offerings affect nothing | D2 | `BP-TERTIARY-OFFERING-BROWSE-001` | `BP-TERTIARY-OFFERING-BROWSE-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-registration-policy-helper.spec.ts::BPB-TERTIARY-REGISTRATION policy BP-TERTIARY-OFFERING-BROWSE-AC-001 Browse paginates and filters by policy categories; hidden offerings affect nothing` | new |
| Server draft keeps selections, shows load and conflicts, and reserves nothing | D2 | `BP-TERTIARY-REGISTRATION-DRAFT-001` | `BP-TERTIARY-REGISTRATION-DRAFT-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-registration-policy-helper.spec.ts::BPB-TERTIARY-REGISTRATION policy BP-TERTIARY-REGISTRATION-DRAFT-AC-001 Server draft keeps selections, shows load and conflicts, and reserves nothing` | new |
| Registration approved alone claims no timetable, attendance, progression or examination coverage | D3 | `BP-BLUEPRINT-0503-001` | `BP-BLUEPRINT-0503-AC-001` | `JEST-CASE backend/src/university/university-role-reachability.spec.ts::BPB-TERTIARY-REGISTRATION domain BP-BLUEPRINT-0503-AC-001 Registration approved alone claims no timetable, attendance, progression or examination coverage` | new |
| Switching from semesters to blocks keeps history and infers no dates | D3 | `BP-BLUEPRINT-0504-001` | `BP-BLUEPRINT-0504-AC-001` | `JEST-CASE backend/src/academic/terms.service.spec.ts::BPB-TERTIARY-REGISTRATION domain BP-BLUEPRINT-0504-AC-001 Switching from semesters to blocks keeps history and infers no dates` | new |
| Last seat reserved concurrently while a prerequisite result is corrected | D3 | `BP-BLUEPRINT-0505-001` | `BP-BLUEPRINT-0505-AC-001` | `JEST-CASE backend/src/academic/academic-enrollment-create.service.spec.ts::BPB-TERTIARY-REGISTRATION domain BP-BLUEPRINT-0505-AC-001 Last seat reserved concurrently while a prerequisite result is corrected` | new |
| Each registration predicate mutated alone refuses before reservation | D3 | `BP-BLUEPRINT-0505-001` | `BP-BLUEPRINT-0505-FRESH014-AC-001` | `JEST-CASE backend/src/academic/academic-enrollment-create.service.spec.ts::BPB-TERTIARY-REGISTRATION domain BP-BLUEPRINT-0505-FRESH014-AC-001 Each registration predicate mutated alone refuses before reservation` | new |
| Version change between validation and commit while two actors compete for the last seat | D3 | `BP-BLUEPRINT-0505-001` | `BP-BLUEPRINT-0505-FRESH014-AC-002` | `JEST-CASE backend/src/academic/academic-enrollment-create.service.spec.ts::BPB-TERTIARY-REGISTRATION domain BP-BLUEPRINT-0505-FRESH014-AC-002 Version change between validation and commit while two actors compete for the last seat` | new |
| Transfer equivalency corrected during prerequisite evaluation keeps exact evidence | D3 | `BP-BLUEPRINT-0506-001` | `BP-BLUEPRINT-0506-AC-001` | `JEST-CASE backend/src/academic/courses.service.spec.ts::BPB-TERTIARY-REGISTRATION domain BP-BLUEPRINT-0506-AC-001 Transfer equivalency corrected during prerequisite evaluation keeps exact evidence` | new |
| Several courses with one capacity conflict and a fee rule return truthful per-course state | D3 | `BP-BLUEPRINT-0507-001` | `BP-BLUEPRINT-0507-AC-001` | `JEST-CASE backend/src/academic/academic-enrollment-create.service.spec.ts::BPB-TERTIARY-REGISTRATION domain BP-BLUEPRINT-0507-AC-001 Several courses with one capacity conflict and a fee rule return truthful per-course state` | new |
| All-or-none intent with a full course commits nothing; the corrected intent commits atomically | D3 | `BP-BLUEPRINT-0507-001` | `BP-BLUEPRINT-0507-FRESH015-AC-001` | `JEST-CASE backend/src/academic/academic-enrollment-create.service.spec.ts::BPB-TERTIARY-REGISTRATION domain BP-BLUEPRINT-0507-FRESH015-AC-001 All-or-none intent with a full course commits nothing; the corrected intent commits atomically` | new |
| Late swap with stale capacity and an approved accommodation applies the exact policy atomically | D3 | `BP-BLUEPRINT-0508-001` | `BP-BLUEPRINT-0508-AC-001` | `JEST-CASE backend/src/academic/subjects-enrollments.service.spec.ts::BPB-TERTIARY-REGISTRATION domain BP-BLUEPRINT-0508-AC-001 Late swap with stale capacity and an approved accommodation applies the exact policy atomically` | new |
| Add succeeds under its fixture and refuses on wrong authority, stale base, closed window or capacity change | D3 | `BP-BLUEPRINT-0508-ADD-001` | `BP-BLUEPRINT-0508-ADD-AC-001` | `JEST-CASE backend/src/academic/subjects-enrollments.service.spec.ts::BPB-TERTIARY-REGISTRATION domain BP-BLUEPRINT-0508-ADD-AC-001 Add succeeds under its fixture and refuses on wrong authority, stale base, closed window or capacity change` | new |
| Correct succeeds under its fixture and refuses on the same adverse cases | D3 | `BP-BLUEPRINT-0508-CORRECT-001` | `BP-BLUEPRINT-0508-CORRECT-AC-001` | `JEST-CASE backend/src/academic/subjects-enrollments.service.spec.ts::BPB-TERTIARY-REGISTRATION domain BP-BLUEPRINT-0508-CORRECT-AC-001 Correct succeeds under its fixture and refuses on the same adverse cases` | new |
| Drop succeeds under its fixture and refuses on the same adverse cases | D3 | `BP-BLUEPRINT-0508-DROP-001` | `BP-BLUEPRINT-0508-DROP-AC-001` | `JEST-CASE backend/src/academic/subjects-enrollments.service.spec.ts::BPB-TERTIARY-REGISTRATION domain BP-BLUEPRINT-0508-DROP-AC-001 Drop succeeds under its fixture and refuses on the same adverse cases` | new |
| Swap succeeds under its fixture and refuses on the same adverse cases | D3 | `BP-BLUEPRINT-0508-SWAP-001` | `BP-BLUEPRINT-0508-SWAP-AC-001` | `JEST-CASE backend/src/academic/subjects-enrollments.service.spec.ts::BPB-TERTIARY-REGISTRATION domain BP-BLUEPRINT-0508-SWAP-AC-001 Swap succeeds under its fixture and refuses on the same adverse cases` | new |
| Withdraw succeeds under its fixture, keeps history and refuses the same adverse cases | D3 | `BP-BLUEPRINT-0508-WITHDRAW-001` | `BP-BLUEPRINT-0508-WITHDRAW-AC-001` | `JEST-CASE backend/src/academic/subjects-enrollments.controller.spec.ts::BPB-TERTIARY-REGISTRATION domain BP-BLUEPRINT-0508-WITHDRAW-AC-001 Withdraw succeeds under its fixture, keeps history and refuses the same adverse cases` | new |
| Two workers observing one released seat create at most one bounded offer | D3 | `BP-BLUEPRINT-0509-001` | `BP-BLUEPRINT-0509-AC-001` | `JEST-CASE backend/src/academic/student-course-enrollment-race.util.spec.ts::BPB-TERTIARY-REGISTRATION domain BP-BLUEPRINT-0509-AC-001 Two workers observing one released seat create at most one bounded offer` | new |
| Coordinator without a teaching assignment publishes; stale assignment or invalid override refuses only the affected transition | D3 | `BP-BLUEPRINT-0510-001` | `BP-BLUEPRINT-0510-AC-001` | `JEST-CASE backend/src/university/university-write.service.spec.ts::BPB-TERTIARY-REGISTRATION domain BP-BLUEPRINT-0510-AC-001 Coordinator without a teaching assignment publishes; stale assignment or invalid override refuses only the affected transition` | new |
| Racing lecturer assignments at a workload limit enforce the effective rule | D3 | `BP-BLUEPRINT-0511-001` | `BP-BLUEPRINT-0511-AC-001` | `JEST-CASE backend/src/university/university-write.service.spec.ts::BPB-TERTIARY-REGISTRATION domain BP-BLUEPRINT-0511-AC-001 Racing lecturer assignments at a workload limit enforce the effective rule` | new |
| Learner section choice is denied under administrator placement and allocated once under choice policy | D3 | `BP-BLUEPRINT-0512-001` | `BP-BLUEPRINT-0512-AC-001` | `JEST-CASE backend/src/university/university-chair-sections.service.spec.ts::BPB-TERTIARY-REGISTRATION domain BP-BLUEPRINT-0512-AC-001 Learner section choice is denied under administrator placement and allocated once under choice policy` | new |
| Distinct programme drafts are created without default titles, durations, credits or scales | D3 | `BP-TERTIARY-PROGRAMME-VERSION-001` | `BP-TERTIARY-PROGRAMME-VERSION-AC-001` | `JEST-CASE backend/src/academic/courses.service.spec.ts::BPB-TERTIARY-REGISTRATION domain BP-TERTIARY-PROGRAMME-VERSION-AC-001 Distinct programme drafts are created without default titles, durations, credits or scales` | new |
| Course drafts refuse duplicates, unknown references, cycles and stale bases | D3 | `BP-TERTIARY-COURSE-VERSION-001` | `BP-TERTIARY-COURSE-VERSION-AC-001` | `JEST-CASE backend/src/academic/programs.service.spec.ts::BPB-TERTIARY-REGISTRATION domain BP-TERTIARY-COURSE-VERSION-AC-001 Course drafts refuse duplicates, unknown references, cycles and stale bases` | new |
| Valid reviewed closure publishes atomically; anything else refuses without a partial catalogue | D3 | `BP-TERTIARY-CATALOGUE-PUBLISH-001` | `BP-TERTIARY-CATALOGUE-PUBLISH-AC-001` | `JEST-CASE backend/src/academic/programs.service.spec.ts::BPB-TERTIARY-REGISTRATION domain BP-TERTIARY-CATALOGUE-PUBLISH-AC-001 Valid reviewed closure publishes atomically; anything else refuses without a partial catalogue` | new |
| Browse paginates and filters by policy categories; hidden offerings affect nothing | D3 | `BP-TERTIARY-OFFERING-BROWSE-001` | `BP-TERTIARY-OFFERING-BROWSE-AC-001` | `JEST-CASE backend/src/university/university-courses-read.service.spec.ts::BPB-TERTIARY-REGISTRATION domain BP-TERTIARY-OFFERING-BROWSE-AC-001 Browse paginates and filters by policy categories; hidden offerings affect nothing` | new |
| Server draft keeps selections, shows load and conflicts, and reserves nothing | D3 | `BP-TERTIARY-REGISTRATION-DRAFT-001` | `BP-TERTIARY-REGISTRATION-DRAFT-AC-001` | `JEST-CASE backend/src/academic/program-enrollments.service.spec.ts::BPB-TERTIARY-REGISTRATION domain BP-TERTIARY-REGISTRATION-DRAFT-AC-001 Server draft keeps selections, shows load and conflicts, and reserves nothing` | new |
| Registration approved alone claims no timetable, attendance, progression or examination coverage | D4 | `BP-BLUEPRINT-0503-001` | `BP-BLUEPRINT-0503-AC-001` | `JEST-CASE backend/src/university/university.controller.spec.ts::BPB-TERTIARY-REGISTRATION surface BP-BLUEPRINT-0503-AC-001 Registration approved alone claims no timetable, attendance, progression or examination coverage` | new |
| Switching from semesters to blocks keeps history and infers no dates | D4 | `BP-BLUEPRINT-0504-001` | `BP-BLUEPRINT-0504-AC-001` | `JEST-CASE backend/src/academic/academic-years.service.spec.ts::BPB-TERTIARY-REGISTRATION surface BP-BLUEPRINT-0504-AC-001 Switching from semesters to blocks keeps history and infers no dates` | new |
| Last seat reserved concurrently while a prerequisite result is corrected | D4 | `BP-BLUEPRINT-0505-001` | `BP-BLUEPRINT-0505-AC-001` | `JEST-CASE backend/src/academic/student-course-enrollment-race.util.spec.ts::BPB-TERTIARY-REGISTRATION surface BP-BLUEPRINT-0505-AC-001 Last seat reserved concurrently while a prerequisite result is corrected` | new |
| Each registration predicate mutated alone refuses before reservation | D4 | `BP-BLUEPRINT-0505-001` | `BP-BLUEPRINT-0505-FRESH014-AC-001` | `JEST-CASE backend/src/academic/academic-enrollment-create.controller.spec.ts::BPB-TERTIARY-REGISTRATION surface BP-BLUEPRINT-0505-FRESH014-AC-001 Each registration predicate mutated alone refuses before reservation` | new |
| Version change between validation and commit while two actors compete for the last seat | D4 | `BP-BLUEPRINT-0505-001` | `BP-BLUEPRINT-0505-FRESH014-AC-002` | `JEST-CASE backend/src/academic/academic-enrollment-create.controller.spec.ts::BPB-TERTIARY-REGISTRATION surface BP-BLUEPRINT-0505-FRESH014-AC-002 Version change between validation and commit while two actors compete for the last seat` | new |
| Transfer equivalency corrected during prerequisite evaluation keeps exact evidence | D4 | `BP-BLUEPRINT-0506-001` | `BP-BLUEPRINT-0506-AC-001` | `JEST-CASE backend/src/university/university-courses-read.controller.spec.ts::BPB-TERTIARY-REGISTRATION surface BP-BLUEPRINT-0506-AC-001 Transfer equivalency corrected during prerequisite evaluation keeps exact evidence` | new |
| Several courses with one capacity conflict and a fee rule return truthful per-course state | D4 | `BP-BLUEPRINT-0507-001` | `BP-BLUEPRINT-0507-AC-001` | `JEST-CASE backend/src/academic/academic-enrollment-create.service.spec.ts::BPB-TERTIARY-REGISTRATION surface BP-BLUEPRINT-0507-AC-001 Several courses with one capacity conflict and a fee rule return truthful per-course state` | new |
| All-or-none intent with a full course commits nothing; the corrected intent commits atomically | D4 | `BP-BLUEPRINT-0507-001` | `BP-BLUEPRINT-0507-FRESH015-AC-001` | `JEST-CASE backend/src/academic/academic-enrollment-create.controller.spec.ts::BPB-TERTIARY-REGISTRATION surface BP-BLUEPRINT-0507-FRESH015-AC-001 All-or-none intent with a full course commits nothing; the corrected intent commits atomically` | new |
| Late swap with stale capacity and an approved accommodation applies the exact policy atomically | D4 | `BP-BLUEPRINT-0508-001` | `BP-BLUEPRINT-0508-AC-001` | `JEST-CASE backend/src/academic/subjects-enrollments.controller.spec.ts::BPB-TERTIARY-REGISTRATION surface BP-BLUEPRINT-0508-AC-001 Late swap with stale capacity and an approved accommodation applies the exact policy atomically` | new |
| Add succeeds under its fixture and refuses on wrong authority, stale base, closed window or capacity change | D4 | `BP-BLUEPRINT-0508-ADD-001` | `BP-BLUEPRINT-0508-ADD-AC-001` | `JEST-CASE backend/src/academic/student-course-enrollment-race.util.spec.ts::BPB-TERTIARY-REGISTRATION surface BP-BLUEPRINT-0508-ADD-AC-001 Add succeeds under its fixture and refuses on wrong authority, stale base, closed window or capacity change` | new |
| Correct succeeds under its fixture and refuses on the same adverse cases | D4 | `BP-BLUEPRINT-0508-CORRECT-001` | `BP-BLUEPRINT-0508-CORRECT-AC-001` | `JEST-CASE backend/src/academic/subjects-enrollments.controller.spec.ts::BPB-TERTIARY-REGISTRATION surface BP-BLUEPRINT-0508-CORRECT-AC-001 Correct succeeds under its fixture and refuses on the same adverse cases` | new |
| Drop succeeds under its fixture and refuses on the same adverse cases | D4 | `BP-BLUEPRINT-0508-DROP-001` | `BP-BLUEPRINT-0508-DROP-AC-001` | `JEST-CASE backend/src/academic/subjects-enrollments.controller.spec.ts::BPB-TERTIARY-REGISTRATION surface BP-BLUEPRINT-0508-DROP-AC-001 Drop succeeds under its fixture and refuses on the same adverse cases` | new |
| Swap succeeds under its fixture and refuses on the same adverse cases | D4 | `BP-BLUEPRINT-0508-SWAP-001` | `BP-BLUEPRINT-0508-SWAP-AC-001` | `JEST-CASE backend/src/academic/subjects-enrollments.controller.spec.ts::BPB-TERTIARY-REGISTRATION surface BP-BLUEPRINT-0508-SWAP-AC-001 Swap succeeds under its fixture and refuses on the same adverse cases` | new |
| Withdraw succeeds under its fixture, keeps history and refuses the same adverse cases | D4 | `BP-BLUEPRINT-0508-WITHDRAW-001` | `BP-BLUEPRINT-0508-WITHDRAW-AC-001` | `JEST-CASE backend/src/academic/subjects-enrollments.controller.spec.ts::BPB-TERTIARY-REGISTRATION surface BP-BLUEPRINT-0508-WITHDRAW-AC-001 Withdraw succeeds under its fixture, keeps history and refuses the same adverse cases` | new |
| Two workers observing one released seat create at most one bounded offer | D4 | `BP-BLUEPRINT-0509-001` | `BP-BLUEPRINT-0509-AC-001` | `JEST-CASE backend/src/academic/academic-enrollment-create.controller.spec.ts::BPB-TERTIARY-REGISTRATION surface BP-BLUEPRINT-0509-AC-001 Two workers observing one released seat create at most one bounded offer` | new |
| Coordinator without a teaching assignment publishes; stale assignment or invalid override refuses only the affected transition | D4 | `BP-BLUEPRINT-0510-001` | `BP-BLUEPRINT-0510-AC-001` | `JEST-CASE backend/src/university/university-write.controller.spec.ts::BPB-TERTIARY-REGISTRATION surface BP-BLUEPRINT-0510-AC-001 Coordinator without a teaching assignment publishes; stale assignment or invalid override refuses only the affected transition` | new |
| Racing lecturer assignments at a workload limit enforce the effective rule | D4 | `BP-BLUEPRINT-0511-001` | `BP-BLUEPRINT-0511-AC-001` | `JEST-CASE backend/src/university/university-write.controller.spec.ts::BPB-TERTIARY-REGISTRATION surface BP-BLUEPRINT-0511-AC-001 Racing lecturer assignments at a workload limit enforce the effective rule` | new |
| Learner section choice is denied under administrator placement and allocated once under choice policy | D4 | `BP-BLUEPRINT-0512-001` | `BP-BLUEPRINT-0512-AC-001` | `JEST-CASE backend/src/university/university-chair-sections.controller.spec.ts::BPB-TERTIARY-REGISTRATION surface BP-BLUEPRINT-0512-AC-001 Learner section choice is denied under administrator placement and allocated once under choice policy` | new |
| Distinct programme drafts are created without default titles, durations, credits or scales | D4 | `BP-TERTIARY-PROGRAMME-VERSION-001` | `BP-TERTIARY-PROGRAMME-VERSION-AC-001` | `JEST-CASE backend/src/academic/courses.service.spec.ts::BPB-TERTIARY-REGISTRATION surface BP-TERTIARY-PROGRAMME-VERSION-AC-001 Distinct programme drafts are created without default titles, durations, credits or scales` | new |
| Course drafts refuse duplicates, unknown references, cycles and stale bases | D4 | `BP-TERTIARY-COURSE-VERSION-001` | `BP-TERTIARY-COURSE-VERSION-AC-001` | `JEST-CASE backend/src/academic/courses.service.spec.ts::BPB-TERTIARY-REGISTRATION surface BP-TERTIARY-COURSE-VERSION-AC-001 Course drafts refuse duplicates, unknown references, cycles and stale bases` | new |
| Valid reviewed closure publishes atomically; anything else refuses without a partial catalogue | D4 | `BP-TERTIARY-CATALOGUE-PUBLISH-001` | `BP-TERTIARY-CATALOGUE-PUBLISH-AC-001` | `JEST-CASE backend/src/academic/courses.service.spec.ts::BPB-TERTIARY-REGISTRATION surface BP-TERTIARY-CATALOGUE-PUBLISH-AC-001 Valid reviewed closure publishes atomically; anything else refuses without a partial catalogue` | new |
| Browse paginates and filters by policy categories; hidden offerings affect nothing | D4 | `BP-TERTIARY-OFFERING-BROWSE-001` | `BP-TERTIARY-OFFERING-BROWSE-AC-001` | `JEST-CASE backend/src/university/university-courses-read.controller.spec.ts::BPB-TERTIARY-REGISTRATION surface BP-TERTIARY-OFFERING-BROWSE-AC-001 Browse paginates and filters by policy categories; hidden offerings affect nothing` | new |
| Server draft keeps selections, shows load and conflicts, and reserves nothing | D4 | `BP-TERTIARY-REGISTRATION-DRAFT-001` | `BP-TERTIARY-REGISTRATION-DRAFT-AC-001` | `JEST-CASE backend/src/academic/program-enrollments.controller.spec.ts::BPB-TERTIARY-REGISTRATION surface BP-TERTIARY-REGISTRATION-DRAFT-AC-001 Server draft keeps selections, shows load and conflicts, and reserves nothing` | new |
| Registration approved alone claims no timetable, attendance, progression or examination coverage | D5 | `BP-BLUEPRINT-0503-001` | `BP-BLUEPRINT-0503-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-registration-acceptance.spec.ts::BPB-TERTIARY-REGISTRATION acceptance BP-BLUEPRINT-0503-AC-001 Registration approved alone claims no timetable, attendance, progression or examination coverage` | new |
| Switching from semesters to blocks keeps history and infers no dates | D5 | `BP-BLUEPRINT-0504-001` | `BP-BLUEPRINT-0504-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-registration-acceptance.spec.ts::BPB-TERTIARY-REGISTRATION acceptance BP-BLUEPRINT-0504-AC-001 Switching from semesters to blocks keeps history and infers no dates` | new |
| Last seat reserved concurrently while a prerequisite result is corrected | D5 | `BP-BLUEPRINT-0505-001` | `BP-BLUEPRINT-0505-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-registration-acceptance.spec.ts::BPB-TERTIARY-REGISTRATION acceptance BP-BLUEPRINT-0505-AC-001 Last seat reserved concurrently while a prerequisite result is corrected` | new |
| Each registration predicate mutated alone refuses before reservation | D5 | `BP-BLUEPRINT-0505-001` | `BP-BLUEPRINT-0505-FRESH014-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-registration-acceptance.spec.ts::BPB-TERTIARY-REGISTRATION acceptance BP-BLUEPRINT-0505-FRESH014-AC-001 Each registration predicate mutated alone refuses before reservation` | new |
| Version change between validation and commit while two actors compete for the last seat | D5 | `BP-BLUEPRINT-0505-001` | `BP-BLUEPRINT-0505-FRESH014-AC-002` | `JEST-CASE backend/src/common/graph-tertiary-registration-acceptance.spec.ts::BPB-TERTIARY-REGISTRATION acceptance BP-BLUEPRINT-0505-FRESH014-AC-002 Version change between validation and commit while two actors compete for the last seat` | new |
| Transfer equivalency corrected during prerequisite evaluation keeps exact evidence | D5 | `BP-BLUEPRINT-0506-001` | `BP-BLUEPRINT-0506-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-registration-acceptance.spec.ts::BPB-TERTIARY-REGISTRATION acceptance BP-BLUEPRINT-0506-AC-001 Transfer equivalency corrected during prerequisite evaluation keeps exact evidence` | new |
| Several courses with one capacity conflict and a fee rule return truthful per-course state | D5 | `BP-BLUEPRINT-0507-001` | `BP-BLUEPRINT-0507-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-registration-acceptance.spec.ts::BPB-TERTIARY-REGISTRATION acceptance BP-BLUEPRINT-0507-AC-001 Several courses with one capacity conflict and a fee rule return truthful per-course state` | new |
| All-or-none intent with a full course commits nothing; the corrected intent commits atomically | D5 | `BP-BLUEPRINT-0507-001` | `BP-BLUEPRINT-0507-FRESH015-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-registration-acceptance.spec.ts::BPB-TERTIARY-REGISTRATION acceptance BP-BLUEPRINT-0507-FRESH015-AC-001 All-or-none intent with a full course commits nothing; the corrected intent commits atomically` | new |
| Late swap with stale capacity and an approved accommodation applies the exact policy atomically | D5 | `BP-BLUEPRINT-0508-001` | `BP-BLUEPRINT-0508-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-registration-acceptance.spec.ts::BPB-TERTIARY-REGISTRATION acceptance BP-BLUEPRINT-0508-AC-001 Late swap with stale capacity and an approved accommodation applies the exact policy atomically` | new |
| Add succeeds under its fixture and refuses on wrong authority, stale base, closed window or capacity change | D5 | `BP-BLUEPRINT-0508-ADD-001` | `BP-BLUEPRINT-0508-ADD-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-registration-acceptance.spec.ts::BPB-TERTIARY-REGISTRATION acceptance BP-BLUEPRINT-0508-ADD-AC-001 Add succeeds under its fixture and refuses on wrong authority, stale base, closed window or capacity change` | new |
| Correct succeeds under its fixture and refuses on the same adverse cases | D5 | `BP-BLUEPRINT-0508-CORRECT-001` | `BP-BLUEPRINT-0508-CORRECT-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-registration-acceptance.spec.ts::BPB-TERTIARY-REGISTRATION acceptance BP-BLUEPRINT-0508-CORRECT-AC-001 Correct succeeds under its fixture and refuses on the same adverse cases` | new |
| Drop succeeds under its fixture and refuses on the same adverse cases | D5 | `BP-BLUEPRINT-0508-DROP-001` | `BP-BLUEPRINT-0508-DROP-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-registration-acceptance.spec.ts::BPB-TERTIARY-REGISTRATION acceptance BP-BLUEPRINT-0508-DROP-AC-001 Drop succeeds under its fixture and refuses on the same adverse cases` | new |
| Swap succeeds under its fixture and refuses on the same adverse cases | D5 | `BP-BLUEPRINT-0508-SWAP-001` | `BP-BLUEPRINT-0508-SWAP-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-registration-acceptance.spec.ts::BPB-TERTIARY-REGISTRATION acceptance BP-BLUEPRINT-0508-SWAP-AC-001 Swap succeeds under its fixture and refuses on the same adverse cases` | new |
| Withdraw succeeds under its fixture, keeps history and refuses the same adverse cases | D5 | `BP-BLUEPRINT-0508-WITHDRAW-001` | `BP-BLUEPRINT-0508-WITHDRAW-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-registration-acceptance.spec.ts::BPB-TERTIARY-REGISTRATION acceptance BP-BLUEPRINT-0508-WITHDRAW-AC-001 Withdraw succeeds under its fixture, keeps history and refuses the same adverse cases` | new |
| Two workers observing one released seat create at most one bounded offer | D5 | `BP-BLUEPRINT-0509-001` | `BP-BLUEPRINT-0509-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-registration-acceptance.spec.ts::BPB-TERTIARY-REGISTRATION acceptance BP-BLUEPRINT-0509-AC-001 Two workers observing one released seat create at most one bounded offer` | new |
| Coordinator without a teaching assignment publishes; stale assignment or invalid override refuses only the affected transition | D5 | `BP-BLUEPRINT-0510-001` | `BP-BLUEPRINT-0510-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-registration-acceptance.spec.ts::BPB-TERTIARY-REGISTRATION acceptance BP-BLUEPRINT-0510-AC-001 Coordinator without a teaching assignment publishes; stale assignment or invalid override refuses only the affected transition` | new |
| Racing lecturer assignments at a workload limit enforce the effective rule | D5 | `BP-BLUEPRINT-0511-001` | `BP-BLUEPRINT-0511-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-registration-acceptance.spec.ts::BPB-TERTIARY-REGISTRATION acceptance BP-BLUEPRINT-0511-AC-001 Racing lecturer assignments at a workload limit enforce the effective rule` | new |
| Learner section choice is denied under administrator placement and allocated once under choice policy | D5 | `BP-BLUEPRINT-0512-001` | `BP-BLUEPRINT-0512-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-registration-acceptance.spec.ts::BPB-TERTIARY-REGISTRATION acceptance BP-BLUEPRINT-0512-AC-001 Learner section choice is denied under administrator placement and allocated once under choice policy` | new |
| Distinct programme drafts are created without default titles, durations, credits or scales | D5 | `BP-TERTIARY-PROGRAMME-VERSION-001` | `BP-TERTIARY-PROGRAMME-VERSION-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-registration-acceptance.spec.ts::BPB-TERTIARY-REGISTRATION acceptance BP-TERTIARY-PROGRAMME-VERSION-AC-001 Distinct programme drafts are created without default titles, durations, credits or scales` | new |
| Course drafts refuse duplicates, unknown references, cycles and stale bases | D5 | `BP-TERTIARY-COURSE-VERSION-001` | `BP-TERTIARY-COURSE-VERSION-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-registration-acceptance.spec.ts::BPB-TERTIARY-REGISTRATION acceptance BP-TERTIARY-COURSE-VERSION-AC-001 Course drafts refuse duplicates, unknown references, cycles and stale bases` | new |
| Valid reviewed closure publishes atomically; anything else refuses without a partial catalogue | D5 | `BP-TERTIARY-CATALOGUE-PUBLISH-001` | `BP-TERTIARY-CATALOGUE-PUBLISH-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-registration-acceptance.spec.ts::BPB-TERTIARY-REGISTRATION acceptance BP-TERTIARY-CATALOGUE-PUBLISH-AC-001 Valid reviewed closure publishes atomically; anything else refuses without a partial catalogue` | new |
| Browse paginates and filters by policy categories; hidden offerings affect nothing | D5 | `BP-TERTIARY-OFFERING-BROWSE-001` | `BP-TERTIARY-OFFERING-BROWSE-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-registration-acceptance.spec.ts::BPB-TERTIARY-REGISTRATION acceptance BP-TERTIARY-OFFERING-BROWSE-AC-001 Browse paginates and filters by policy categories; hidden offerings affect nothing` | new |
| Server draft keeps selections, shows load and conflicts, and reserves nothing | D5 | `BP-TERTIARY-REGISTRATION-DRAFT-001` | `BP-TERTIARY-REGISTRATION-DRAFT-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-registration-acceptance.spec.ts::BPB-TERTIARY-REGISTRATION acceptance BP-TERTIARY-REGISTRATION-DRAFT-AC-001 Server draft keeps selections, shows load and conflicts, and reserves nothing` | new |

**Adjacent existing tests (regression guards that must stay green; not anchors, because none proves its full AC):**

- D3 `BP-BLUEPRINT-0505-AC-001`: `JEST-CASE backend/src/academic/academic-enrollment-create.service.spec.ts::AcademicEnrollmentCreateService rejects enrolling into a class that is at full capacity`
- D3 `BP-BLUEPRINT-0507-AC-001`: `JEST-CASE backend/src/academic/academic-enrollment-create.service.spec.ts::AcademicEnrollmentCreateService allows enrolling when the class still has a free seat`
- D3 `BP-BLUEPRINT-0508-ADD-AC-001`: `JEST-CASE backend/src/academic/subjects-enrollments.service.spec.ts::SubjectsEnrollmentsService returns the existing active row and does NOT create a duplicate on retry`
- D3 `BP-BLUEPRINT-0508-WITHDRAW-AC-001`: `JEST-CASE backend/src/academic/subjects-enrollments.controller.spec.ts::SubjectsEnrollmentsController withdrawStudent (R5-06) REGRESSION: refuses to erase an enrollment carrying a grade`
- D3 `BP-BLUEPRINT-0510-AC-001`: `JEST-CASE backend/src/university/university-write.service.spec.ts::UniversityWriteService createCourseOffering throws NotFound when a supplied lecturer is not in tenant`
- D3 `BP-TERTIARY-PROGRAMME-VERSION-AC-001`: `JEST-CASE backend/src/academic/courses.service.spec.ts::CoursesService create should reject a program_id from another tenant (IDOR)`
- D4 `BP-BLUEPRINT-0505-AC-001`: `JEST-CASE backend/src/academic/student-course-enrollment-race.util.spec.ts::insertEnrollmentIdempotent (R45 — enrolment race) on P2002 returns the concurrent winner idempotently`
- D4 `BP-BLUEPRINT-0508-WITHDRAW-AC-001`: `JEST-CASE backend/src/academic/subjects-enrollments.controller.spec.ts::SubjectsEnrollmentsController withdrawStudent (R5-06) points the caller at the withdraw route that keeps history`

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement Feature 88 (BPB-TERTIARY-REGISTRATION) from @features/feature-88-tertiary-registration.md on branch `feature/88-tertiary-registration` (start from current `dev`; short-lived feature branch; PR to `dev` only).

Read first: CLAUDE.md, docs/architecture/MASTERPIECE_WORKFLOW.md, docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md (clauses cited above), docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md and this file's Release Status section.

Layer order (graph packages): D1 specification trace -> D2 pure policy helper + its spec -> D3 backend operations, DTOs (class-validator), Swagger, migrations, generated-contract refresh -> D4 portal / native surfaces and controller contract tests -> D5 acceptance spec that exercises every scenario end to end.
Map every Gherkin scenario to its anchors in the Test Coverage Map and the machine-readable twin features/anchors/BPB-TERTIARY-REGISTRATION.json; every anchor must exist under exactly that file and full name. Write each test first, watch it fail, then implement.
Edit only the files declared in the task write_paths. Never hand-edit generated files or supabase/config.toml. Route all business data through NestJS; predicate tenant, school and resource scope explicitly on every Prisma query (service_role bypasses RLS). Keep god-file caps (services 200 lines, controllers 150).
Verification: check `docker info`, then `node scripts/canonical-backend-verification.mjs run` followed immediately by `check`; run `bash scripts/ci-local-gates.sh`; prove each new guard with a mutation (revert, fail, restore, pass).
If routes, payloads, schema or product rules change, update the OpenAPI export, docs/architecture references and the living reference in the same PR.
Complete the Definition of Done. Do not implement behaviour that is not in this spec; where this spec says OPEN, stop at the decision id and ask the owner.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-TERTIARY-REGISTRATION.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPB-TERTIARY-REGISTRATION`: `backend/src/academic/tertiary-registration.controller.ts`, `backend/src/academic/tertiary-registration.helper.ts`, `backend/src/academic/dto/tertiary-registration.dto.ts`

---

## Definition of Done

- [ ] every anchor in the Test Coverage Map implemented and passing in its canonical check (`CANONICAL-SPECIFICATION-V1` for D1, `CANONICAL-BACKEND-V1` for D2/D4/D5, `CANONICAL-MULTISURFACE-V1` for D3)
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated through the pinned scripts (`cd backend && npm run swagger:export`), whole diff reviewed
- [ ] isolation / authorization negative tests pass (wrong tenant, wrong school leaf, wrong resource, stale role rank, revoked grant)
- [ ] UX states + accessibility verified (loading, empty, error, denied, conflict, offline/online-only); docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated; no claim beyond the Release Status section
- [ ] every new table keys its school scope on the ADR-006 leaf `organization_id` (no `schools.id` authorization column) and no new contract uses a bare `operation_id`
- [ ] provisional rate limits enforced with shared fail-closed counters; denial logs carry no learner or school identifiers

---

## Out of Scope

- Timetable authoring, room and staff scheduling for teaching (timetable lane `BPB-TERTIARY-TIMETABLE`); this feature consumes published timetable versions only.
- Attendance capture and decisions (features 85 and 86) and examination (feature 87).
- Admission, enrolment identity, progression, deferral and awards (feature 84).
- Fee schedules, invoices, payments and refunds (finance lanes); only conditional obligation identities are referenced.
- School-level (primary or secondary) class placement and subject enrolment behaviour (school academic lanes; list A/B rows in the release profile).
- Transcript and GPA computation (transcript and academic-record lanes).
- Learner and staff identity ceremonies (identity lanes).
- LMS content and gradebook (LMS lanes).

---

## Release Status

| Item | Status in FIRST_SCHOOL_PORTAL_V1 |
|------|----------------------------------|
| All 23 ac_map entries | Requirements are `FULL_SCOPE_PROPOSAL_UNAPPROVED`; **disabled**: the profile excludes tertiary institutions (LB-04 Option A). |
| School neighbours | `BP-ENROLMENT-CREATE-001`, `BP-ACADEMIC-*` (list A) and `BP-PROGRESSION-*` (list C) are school operations; `BP-TIMETABLE-*` are list B, deferred. None is enabled by this feature. |
| Legacy routes | `POST /university/course-offerings` and `POST /university/enrollments` are tenant-wide and unreachable under the release guard; knowing the URL does not bypass (`BP-RELEASE-AC-001`). |
| Waiting on owners | Tertiary institution-type decision (LB-04 reversal), academic period model and registration policy, aggregate reconciliation decision, legal matrix. |
| Post-launch | Entire lane. |

Allowed claim: none.

**Activation blockers from the register (generated).** 20 of the 20 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

**Guiding question:** if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? The answer below is conditional on the owner actions named in Release Status; nothing here may be called FIXED-NOT-LIVE without a named owner action.

### 1. Specification integrity

**Objective evidence that this spec is the correct, current, complete-enough expression of the intended outcome:**
- The 23 ac_map entries were read verbatim from `PRODUCT_SPEC.md`; BLUEPRINT.md spans 4269 to 4432 are `ACCEPTED`; PLAN criteria SOURCE-BP-CAND-0503 to -0512 supply signals and recovery text.
- The live Prisma models (`course_offerings`, `course_enrollments`, `student_course_enrollments`, `university_courses`) and routes were read to record counters-as-authority, unversioned JSON prerequisites, tenant-only scope and the missing waitlist, draft and transition model.
- Honest limit: no approved tertiary profile, period model or registration policy exists; no independent review has occurred.

**Falsifiers - evidence that would prove this specification wrong:**
- An institution's regulation requires a credit or load rule this spec forbids as a default: it must arrive as an approved versioned policy, or the FR set conflicts.
- Atomic reservation cannot meet the opening-spike load on the target hosting: the capacity design or the availability budget needs revision.
- Reusing the school class-placement aggregate proves sufficient after reconciliation: the new tables shrink to extensions.
- Catalogue closure validation is too slow for real catalogues: batching or incremental closure rules are needed.
- A pilot needs learner-initiated section swaps outside the add/drop model: a new transition kind is required with its own AC.

### 2. Implementation conformance

Traceability chain (requirement -> AC -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control):

| Requirement and AC | Decision | Implementation boundary | Independent evidence | Production signal | Recovery control |
|---|---|---|---|---|---|
| `0503-001`, `0504-001` | LB-04 (disabled); period-model decision (open) | academic periods; D2 family and period functions | D2/D5 isolation and period cases | `registration_conflict` | Disable only operations lacking policy |
| `0505-001`, `0506-001`, `0507-001` | plan decision ids; registration policy (to be supplied) | academic enrollment create and race util; D2 snapshot functions | predicate matrix and race cases | `capacity_invariant_failure` | Release expired reservations; reconcile set |
| `0508-001` and five sub-requirements | registration policy (to be supplied) | transition services; subjects enrollments | per-kind adverse matrix | `registration_transition_total` | Linked correction; appeal |
| `0509-001`, `0510-001`, `0511-001`, `0512-001` | waitlist and workload policies (to be supplied) | waitlist, offering, assignment, section services | concurrency and policy-path cases | `waitlist_offer_age` | Expire offers; override with authority |
| `BP-TERTIARY-PROGRAMME-VERSION-001`, `-COURSE-VERSION-001`, `-CATALOGUE-PUBLISH-001` | BP-TERTIARY-DECISION-CATALOGUE-BOUNDARIES-001 | catalogue services; programs/courses | closure, cycle and crash-injection cases | `catalogue_publications_total{result}` | Supersede manifest; keep original references |
| `BP-TERTIARY-OFFERING-BROWSE-001`, `-REGISTRATION-DRAFT-001` | OWNER-API-001 (pagination pattern) | browse and draft services | visibility and no-reservation cases | `draft_conflicts_total` | Restart cursor; replace draft |

**Detect:** the plan signals registration_conflict, waitlist_offer_age and capacity_invariant_failure plus the metrics above and the projection-mismatch check.

**Contain:** per-operation manifest rows, registration kill switch, emergency-disable key; release expired reservations.

**Reverse:** Vercel rollback; transitions append-only; correction and appeal paths; explicit partial-schedule recovery.

A disabled profile row, release guard or kill switch contains current risk but is not conformance evidence for the code behind it: dormant admitted code stays in audit scope until independently verified, removed from the artifact or placed out of scope by an authorised disposition (current-impact versus activation reachability).

### 3. Completion path

| State | What makes it true for this feature |
|---|---|
| IMPLEMENTED | All 115 anchors exist in declared files; migrations and D2 helper in code. |
| VERIFIED | Canonical backend battery green with mutation proofs; concurrency tests on real PostgreSQL. |
| CODE-CONVERGED | Zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H across registration paths. |
| RELEASE-READY | Only if a tertiary profile exists: approved period model and registration policy, load tests at the opening-spike size, device measurements, rehearsed runbooks. |
| PRODUCTION-COMPLETE | For a tertiary profile: deployed, critical journeys (browse, evaluate, submit, transition, waitlist offer) and the signals `registration_conflict`, `waitlist_offer_age` and `capacity_invariant_failure` (must be zero) healthy through a full registration period plus the 28-day observation window. For FIRST_SCHOOL_PORTAL_V1: the verified absence of every tertiary operation and of the legacy `/university/course-offerings` and `/university/enrollments` writes, with the denial proof green through the 28-day observation window counted from S3 (OWNER_DECISIONS_2026-10-07). |

**Owned follow-ups:**
- Engineering: aggregate reconciliation decision; deprecate counters and JSON prerequisites; add school keys.
- Owner and institution: period model, registration, waitlist and workload policies; tertiary profile decision.
- Counsel: legal matrix for learner and accommodation data.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
