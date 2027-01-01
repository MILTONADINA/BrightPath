# Feature: Institution Model

**Feature ID:** 62
**BrightPath feature:** BPB-INSTITUTION-MODEL
**Branch pattern:** `feature/62-institution-model`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Represent every operational institution - school, college, polytechnic, TVET or university - as one ADR-006 school leaf with versioned taxonomy, policy and academic structure, and keep network, merchant, communication, appointment and registration-preparation authority separate, so a taxonomy label never enables a suite or grants access.
**Graph tasks:** PRODUCT-D1-BPB-INSTITUTION-MODEL (spec) · PRODUCT-D2..D5-BPB-INSTITUTION-MODEL (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-09](feature-09-communication-moderation.md) `PRODUCT-D3-BPA-COMMUNICATION-MODERATION` (before this feature's D4/D5); [feature-31](feature-31-record-boundaries.md) `PRODUCT-D3-BPA-RECORD-BOUNDARIES` (before this feature's D4/D5); [feature-37](feature-37-tenant-isolation.md) `PRODUCT-D3-BPA-TENANT-ISOLATION` (before this feature's D4/D5); [feature-52](feature-52-api-cohort-export.md) `PRODUCT-D3-BPB-API-COHORT-EXPORT` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): graph `requires` edges (D3 of each proved before this feature's D4/D5): [Feature 09 — Communication moderation](feature-09-communication-moderation.md), [Feature 31 — Record boundaries](feature-31-record-boundaries.md), [Feature 37 — Tenant isolation](feature-37-tenant-isolation.md), [Feature 52 — API cohort export](feature-52-api-cohort-export.md), plus GRAPH-SETUP and BLUEPRINT-SEMANTICS; informational: [Feature 61 — Full-Platform Coverage Honesty](feature-61-full-platform-coverage.md) (counts families against this taxonomy); ADR-006 school-leaf scope; the grant/revocation rows (`BP-GRANT-ISSUE-001`, `BP-GRANT-NARROW-001`, `BP-GRANT-REVOKE-001`, `BP-REVOCATION-001`); finance features for merchant/payment rows; communications features for provider dispatch; the private-file lifecycle for evidence objects
**Related:** PRODUCT_SPEC `BP-BLUEPRINT-0493-001` .. `0502-001`, `BP-BLUEPRINT-0501-ASSIGNMENT/COMMUNICATION-COMPOSE/MERCHANT-CONFIGURE-001`, `BP-TERTIARY-FACULTY-VERSION-001`, `BP-TERTIARY-DEPARTMENT-VERSION-001`, `BP-TERTIARY-UNIT-APPOINT-001`, `BP-PROFESSIONAL-REGISTRATION-PREPARE-001`; BLUEPRINT.md tertiary/TVET/polytechnic/network chapters (candidates BP-CAND-0493..0502, 0499, 0710); ADR-006, ADR-007; owner decisions LB-04, LB-06-F07, LB-08; `FIRST_SCHOOL_PORTAL_V1.md` sections 1-3

---

## User Stories

### US-62.1: Taxonomy classifies; it never activates or approves
**As a** platform operator and release reviewer  
**I want to** keep tertiary, registration, exams, transcripts, research and TVET outcomes separately mapped, preserve source classification, and enable exact institution-profile operations instead of whole suites  
**So that** changing an institution's type or approving one workflow cannot turn on or approve anything else

**Priority:** P1  
**Independent test:** Change an institution to university or TVET: discovery, reads, exports, jobs and providers stay denied until each exact operation is admitted; approve registration: transcripts and exams stay unapproved  
**Acceptance scenarios:** see ### US-62.1 under Acceptance Criteria  
**Requirements:** BP-BLUEPRINT-0493-001, BP-BLUEPRINT-0494-001, BP-BLUEPRINT-0495-001

### US-62.2: One leaf per operational institution
**As a** tenant owner setting up a university, college or TVET institute  
**I want to** create the institution as an ADR-006 school leaf with versioned taxonomy data  
**So that** no new authorization leaf type appears and the same isolation and role rules apply to every institution type

**Priority:** P1  
**Independent test:** Create a university profile: `organizations.type` remains `school`, exactly one same-tenant `schools` row exists, and no new leaf type is introduced  
**Acceptance scenarios:** see ### US-62.2 under Acceptance Criteria  
**Requirements:** BP-BLUEPRINT-0496-001

### US-62.3: Policy by subject and relationship, not by institution type
**As a** registrar or school administrator  
**I want to** configure age, guardian, calendar, grading and attendance policy per institution without type stereotypes  
**So that** a minor in a tertiary profile and an adult without a guardian grant in a school profile are both handled by current policy

**Priority:** P1  
**Independent test:** Place a minor in a tertiary profile and an adult in a school profile; each follows the current subject and relationship policy  
**Acceptance scenarios:** see ### US-62.3 under Acceptance Criteria  
**Requirements:** BP-BLUEPRINT-0497-001

### US-62.4: Accreditor, regulator and programme rules are versioned
**As a** TVET or polytechnic academic officer  
**I want to** load competency vocabularies per accreditor, bind certification to the exact regulator and programme authority, and version polytechnic duration, credit, grading, practical and attachment rules  
**So that** there is no universal pass label, no default regulator and no example threshold used as a fallback

**Priority:** P1  
**Independent test:** Load two accreditors with different vocabularies, select a non-Kenyan regulator and a programme outside the example duration: versions are kept and no default is applied  
**Acceptance scenarios:** see ### US-62.4 under Acceptance Criteria  
**Requirements:** BP-BLUEPRINT-0498-001, BP-BLUEPRINT-0499-001, BP-BLUEPRINT-0500-001

### US-62.5: Network, assignment, communication and merchant authority are separate
**As a** group administrator, leaf administrator, communications author and finance owner  
**I want to** authorize network reporting, staff-to-leaf assignment, communication composition and merchant ownership as separate effective-dated transitions  
**So that** group directory presence, a staff assignment or a payment initiation never creates operational or financial authority

**Priority:** P1  
**Independent test:** Give a group-root administrator no leaf grant and ask for network reports, merchant accounts and a communication audience: only explicitly authorized scopes and currencies appear  
**Acceptance scenarios:** see ### US-62.5 under Acceptance Criteria  
**Requirements:** BP-BLUEPRINT-0501-001, BP-BLUEPRINT-0501-ASSIGNMENT-001, BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-001, BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-001

### US-62.6: Every tertiary record is predicated by tenant, school and resource
**As a** registrar and backend engineer  
**I want to** have each tertiary query and mutation carry the exact tenant, school and resource predicates  
**So that** the service-role path never lets a correct tenant reach another school's or resource's data

**Priority:** P1  
**Independent test:** Query and mutate a tertiary record with a correct tenant but another school or resource: denied by explicit predicates  
**Acceptance scenarios:** see ### US-62.6 under Acceptance Criteria  
**Requirements:** BP-BLUEPRINT-0502-001

### US-62.7: Faculty and department structure as immutable versions
**As a** authorized academic-structure editor  
**I want to** create immutable draft faculty and department versions inside one school leaf, and a linked superseding draft  
**So that** renames and moves keep historical programme and appointment references intact and create no authorization

**Priority:** P2  
**Independent test:** Create a faculty draft, retry after a lost response (same draft), supersede it concurrently (one ordered version or an explicit conflict); a department move keeps historical references  
**Acceptance scenarios:** see ### US-62.7 under Acceptance Criteria  
**Requirements:** BP-TERTIARY-FACULTY-VERSION-001, BP-TERTIARY-DEPARTMENT-VERSION-001

### US-62.8: Appointments are facts; registration preparation is not registration
**As a** registrar issuing an appointment and a learner or advisor preparing a registration case  
**I want to** record an effective-dated academic-office appointment bound to a valid staff assignment, and assemble a professional-registration preparation case from the exact regulator checklist  
**So that** an office title grants no role and a preparation case never claims submission, eligibility or a licence

**Priority:** P2  
**Independent test:** Appoint a dean without any grant (no protected operation allowed); end the office (office-dependent actions deny); prepare a case with expired evidence (item stays unsatisfied, no registration claimed)  
**Acceptance scenarios:** see ### US-62.8 under Acceptance Criteria  
**Requirements:** BP-TERTIARY-UNIT-APPOINT-001, BP-PROFESSIONAL-REGISTRATION-PREPARE-001

---

## Requirements

### Functional Requirements

- **FR-001** (BP-BLUEPRINT-0493-001): Tertiary, registration, exams, transcript, research and TVET competency outcomes MUST each have their own requirement rows, capability sets and approvals; approving one (for example a university registration workflow) MUST NOT approve or enable another by inheritance from the institution family.
- **FR-002** (BP-BLUEPRINT-0494-001): Every source classification (sketch, candidate, normative, example) MUST be preserved with its trace; labelling a table sketch "implemented" or a normative candidate "approved" without matrix evidence MUST be refused by classification/authority replay.
- **FR-003** (BP-BLUEPRINT-0495-001): Changing an institution's taxonomy value (school, college, polytechnic, TVET, university) MUST NOT enable any operation. Discovery, reads, exports, jobs and providers MUST stay denied unless each exact operation and its dependencies are admitted by the signed profile.
- **FR-004** (BP-BLUEPRINT-0496-001): Every operational institution of any type MUST be represented by exactly one `organizations` row of type `school` (the ADR-006 leaf) paired with exactly one same-tenant `schools` profile; a university, college, polytechnic or TVET profile MUST NOT introduce a new authorization leaf type, and taxonomy MUST live in versioned data on the leaf.
- **FR-005** (BP-BLUEPRINT-0497-001): Age, guardian, calendar, grading and attendance policy MUST be configured per institution and resolved from the subject's current relationship and policy, never from the institution type; a minor in a tertiary profile and an adult without a guardian grant in a school profile MUST both follow current policy.
- **FR-006** (BP-BLUEPRINT-0498-001): Competency vocabularies MUST be versioned per accreditor; two accreditors with different vocabularies MUST keep their exact versions, and missing evidence MUST NOT be translated into a universal pass label.
- **FR-007** (BP-BLUEPRINT-0499-001): Certification and theory/practical award decisions MUST be bound to the exact regulator and programme authority; no regulator (for example NITA), illustrated threshold or default theory/practical composition MAY enter a decision unless supplied by the selected authority version. The current rule "competent when theory and practical are both competent" MUST become a versioned composition rule.
- **FR-008** (BP-BLUEPRINT-0500-001): Polytechnic duration, credit, grading, practical and attachment rules MUST be versioned curriculum rules; a programme outside the example duration or grade scale MUST be governed by its own versioned rule, and example values MUST NEVER be fallback defaults.
- **FR-009** (BP-BLUEPRINT-0501-001): Network reporting, identity assignment, transfer, communication and merchant ownership MUST be authorized separately. A group-root administrator with no leaf grant MUST expose only explicitly authorized scopes and currencies in directories, merchant accounts and reports.
- **FR-010** (BP-BLUEPRINT-0501-ASSIGNMENT-001): A staff-to-leaf assignment MUST be one effective-dated authorized transition; group directory presence MUST NOT grant operational authority; with two leaf assignments and one revoked, only the still-current assignment permits its exact operation and neither grants access to a third leaf.
- **FR-011** (BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-001): A current authorized author MUST compose exact versioned content for one purpose; NestJS MUST derive each eligible recipient from effective scope, relationships and consent, and a client-supplied recipient list MUST be ignored. Composition and per-recipient provider dispatch MUST be distinct capabilities, and authority MUST be rechecked before provider effect.
- **FR-012** (BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-001): A thank-you or similar message queued under an enabled consented purpose and channel MUST be denied at dispatch when consent is withdrawn or the recipient changes; contribution amount or purpose MUST NOT appear in the message absent separately approved necessity; a manual receipt MUST NOT impersonate provider confirmation.
- **FR-013** (BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-001): A merchant owner/account/environment MUST be bound to one exact leaf and admitted provider operation by an independently authorized configuration transition; a group directory entry, staff assignment or payment initiation MUST NOT create that authority, and no provider or banking ownership fact is assumed.
- **FR-014** (BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-001): Substituting the account, environment or leaf, or racing revocation before activation, MUST leave only the reviewed binding effective; payment initiation MUST be bound to the exact verified merchant identity and school and MUST be denied for a group label, another leaf/account or a revoked binding; existing indeterminate effects MUST keep their original merchant identity for reconciliation.
- **FR-015** (BP-BLUEPRINT-0502-001): Every tertiary record read or mutation MUST explicitly predicate tenant, school leaf, resource and operation; a request with the correct tenant but another school or resource MUST be denied on the service-role path.
- **FR-016** (BP-TERTIARY-FACULTY-VERSION-001): A faculty (school-unit) version MUST be an immutable draft with stable identity and version inside one operational school leaf, or a linked superseding draft; cross-tenant or cross-leaf references, a group-root operational scope, a stale base and conflicting concurrent supersession MUST refuse or return an explicit version conflict; retry after response loss MUST return the same draft; a rename MUST NOT rewrite a published programme reference or grant its dean access; publication is a separate transition.
- **FR-017** (BP-TERTIARY-DEPARTMENT-VERSION-001): A department/trade version MUST follow the institution's academic-structure rules (a flat model may omit a faculty; a parented model accepts only its exact same-leaf version); cross-school parents, disallowed nesting, cycles, stale parents and conflicting concurrent changes MUST refuse before commit; a move or rename MUST preserve historical programme and appointment references; a department title MUST create no authority.
- **FR-018** (BP-TERTIARY-UNIT-APPOINT-001): An academic-office appointment MUST be one effective-dated, versioned fact bound to an exact published unit and a valid staff-to-leaf assignment under the selected qualification, conflict and continuity policy; it MUST create or change no grant. Office-dependent operations MUST recheck the office fact and interval at the protected boundary, so ending or expiring the office denies them even if stale grant data remains; required grant narrowing or revocation MUST use the separately authorized grant operations.
- **FR-019** (BP-PROFESSIONAL-REGISTRATION-PREPARE-001): A professional-registration preparation case MUST be versioned under the exact selected regulator, jurisdiction, route and effective checklist and bind only currently permitted qualification and placement evidence; it MUST produce only a clearly labelled preparation-readiness result and MUST NOT submit to a regulator, establish eligibility or registration, verify or grant a licence. Pending, expired, disputed or unverified evidence MUST NOT satisfy a required verified item; an uploaded certificate or elapsed dates MUST NOT establish a qualification or placement completion; correction MUST preserve prior case provenance and mark readiness stale.
- **FR-020** (BP-BLUEPRINT-0493-001, BP-BLUEPRINT-0494-001, BP-BLUEPRINT-0495-001, BP-BLUEPRINT-0496-001, BP-BLUEPRINT-0497-001, BP-BLUEPRINT-0498-001, BP-BLUEPRINT-0499-001, BP-BLUEPRINT-0500-001, BP-BLUEPRINT-0501-001, BP-BLUEPRINT-0502-001, BP-BLUEPRINT-0501-ASSIGNMENT-001, BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-001, BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-001, BP-TERTIARY-FACULTY-VERSION-001, BP-TERTIARY-DEPARTMENT-VERSION-001, BP-TERTIARY-UNIT-APPOINT-001, BP-PROFESSIONAL-REGISTRATION-PREPARE-001): Every query and write MUST predicate tenant, school-leaf `organization_id` and resource explicitly because Prisma uses `service_role` and bypasses RLS; role titles (dean, DVC, VC, registrar) and `organizations.type` MUST NOT be authority; every mutation MUST be DTO-validated, idempotent where effectful, audited atomically and paginated (max 100) where it lists.
- **FR-021** (BP-BLUEPRINT-0493-001, BP-BLUEPRINT-0494-001, BP-BLUEPRINT-0495-001, BP-BLUEPRINT-0496-001, BP-BLUEPRINT-0497-001, BP-BLUEPRINT-0498-001, BP-BLUEPRINT-0499-001, BP-BLUEPRINT-0500-001, BP-BLUEPRINT-0501-001, BP-BLUEPRINT-0502-001, BP-BLUEPRINT-0501-ASSIGNMENT-001, BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-001, BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-001, BP-TERTIARY-FACULTY-VERSION-001, BP-TERTIARY-DEPARTMENT-VERSION-001, BP-TERTIARY-UNIT-APPOINT-001, BP-PROFESSIONAL-REGISTRATION-PREPARE-001): In the draft `FIRST_SCHOOL_PORTAL_V1` (institution type is the owner decision LB-04; the proposal is one primary or secondary day school) pre-primary, college, polytechnic, TVET and university operations stay denied at the server unless the signed profile admits them, regardless of data in the tables.

### Governed school records: department membership, subject assignment, milestone definition

Engineering picks of 2026-12-22 (owner may overrule). These clauses carry no requirement-register row and enable nothing: every operation below stays refused in a release runtime until the catalogue admits it. All three records are **school data** (`tenant_id` plus school-leaf `organization_id`, both required). A department title or membership is a fact, not authority ([feature-13](feature-13-departments.md)); publishing one creates and changes no grant.

- **SR-001 (versions)**: A record is identified by tenant, school, family and a stable record key. It is a numbered series of immutable versions; a correction or an end is a new version that supersedes. Publication is a separate immutable fact. The database refuses UPDATE, DELETE and TRUNCATE of both.
- **SR-002 (who drafts)**: A version is drafted by an active staff member of that school who holds the drafting capability of the family: `department.manage` at that school for a department membership; the named school capability `staffing.subject_assignment.version.draft` for a subject assignment and `institution.milestone_definition.version.draft` for a milestone definition. For a subject assignment this replaces the earlier use of `department.manage`, which alone does not admit (PROVISIONAL 2026-12-31); a school grants the named capability to a person on the named-permissions screen, and publication still needs a school-named approver who is neither the drafter nor the person assigned. Only a live stored grant at the school the session acts in admits; a support session is refused (SR-009). Refusal codes `SCHOOL_RECORD.DRAFT_NOT_ALLOWED`, `SCHOOL_RECORD.NOT_SCHOOL_STAFF`.
- **SR-003 (who publishes)**: A version is published by a person the school named as approver for that family (`isNamedApprover(schoolId, family, personId)`, default refuses), never by its drafter and never by the staff member it concerns. Nobody drafts their own membership or assignment. Refusal codes `SCHOOL_RECORD.APPROVER_NOT_NAMED` (its message, the part a screen receives, tells the user to invite a person and name them as approver; the error envelope drops `details`), `SCHOOL_RECORD.SELF_PUBLISH`, `SCHOOL_RECORD.SELF_ASSIGNMENT`. A version older than a published one of the same key answers `SCHOOL_RECORD.STALE_VERSION`; a concurrent draft answers `SCHOOL_RECORD.VERSION_CONFLICT`.
- **SR-004 (version in force)**: For a record key the version in force at time T is the published version with the highest number whose `effective_from` and publication are at or before T. An ending version in force means the record is not held. A governed membership or assignment is held only while its staff member is active staff of the record's own school: a person moved to another school holds nothing under it. Readers use only the version in force; a draft or a future version changes nothing.
- **SR-005 (existing rows)**: Forward lifecycle only. No existing row is mapped, imported, rewritten or deleted. A record key that already has a row in `staff_departments`, `staff_subject_assignments` or (for milestones) `developmental_milestones` without a version series is refused with `SCHOOL_RECORD.EXISTING_ROW_UNRECONCILED` until the owner decides reconciliation, and a reader keeps using that row exactly as before. That refusal is answered only after the request's references are proven to belong to the school: a row of another school answers exactly as an absent one would.
- **SR-006 (milestones and child progress)**: The first publication of a milestone definition inserts one `developmental_milestones` row under the record key so that child progress can reference it; that row is never updated, and every reader takes name, domain, ages, indicators and retirement from the version in force. Progress can be recorded only against a definition in force and not retired, of the learner's own school. No age, domain or content is supplied by the platform, and no retention period, deletion or purge of child data is defined here.
- **SR-008 (ids)**: Every id is compared and stored in lower case, so another letter case names the same record. The key of a new definition is derived by the server, never chosen by the client; a row that already exists under an id is refused and never adopted, and a definition counts as governed only once a version of it is published.
- **SR-007 (routes)**: Every route validates a DTO; a write carries an `intent_id` and a replay returns the first result (a different payload under the same `intent_id` answers `SCHOOL_RECORD.INTENT_REUSED`); lists page at most 100; a school outside the caller's scope reads and writes nothing.

#### Acceptance criteria

- **SR-AC1**: Every reference to the three tables is listed in the evidence file with the conclusion that no production writer exists.
- **SR-AC2**: For each family draft, publish and supersede work; self-publish and an unnamed publisher are refused; a published version cannot be updated or deleted.
- **SR-AC3**: Each reader uses only the version in force and behaves as before when none is.
- **SR-AC4**: Another tenant or school reads and writes nothing.
- **SR-AC5**: Malformed input is refused, lists stop at 100, a replay applies once, a release runtime refuses every route.
- **SR-AC6**: The migration replays with row security enabled, client roles granted nothing and the append-only guard holding.
- **SR-AC7**: The upper-case form of an id is treated exactly as the lower-case form: same series, same refusal.
- **SR-AC8**: A client cannot take an existing row as a new record; a first publication never adopts one.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0493-001`, `BP-BLUEPRINT-0494-001`, `BP-BLUEPRINT-0495-001`, `BP-BLUEPRINT-0496-001`, `BP-BLUEPRINT-0497-001`, `BP-BLUEPRINT-0498-001`, `BP-BLUEPRINT-0499-001`, `BP-BLUEPRINT-0500-001`, `BP-BLUEPRINT-0501-001`, `BP-BLUEPRINT-0502-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-BLUEPRINT-0501-ASSIGNMENT-001`, `BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-001`, `BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-001`, `BP-TERTIARY-FACULTY-VERSION-001`, `BP-TERTIARY-DEPARTMENT-VERSION-001`, `BP-TERTIARY-UNIT-APPOINT-001`, `BP-PROFESSIONAL-REGISTRATION-PREPARE-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- ADR-006 is accepted: a tenant, a group root of type `group` (administrative only), one `school` leaf per operational school and one `schools` profile per leaf; a standalone tenant's root is itself the leaf (LB-06-F07).
- Institution taxonomy (school, college, polytechnic, TVET, university, postgraduate) is versioned data on the leaf, not an authorization type. The canonical type list is an open owner/engineering decision (see Feature 61).
- Regulators, accreditors, exam bodies, grading scales and credit systems are candidates until supplied by the selected authority version; none is a default (CLAUDE.md rule 7).
- Communication providers, merchant accounts and banking ownership are not assumed; they arrive through the provider-custody and finance features and their owner decisions.
- File evidence (certificates, placement proofs) uses the private file lifecycle, disabled in release 1; until then evidence references are typed.
- Existing Kenyan-centred surfaces (`institution/primary/kcpe-*`, `kcse-analytics`) remain as legacy routes behind the profile gate; this feature does not extend them.

---

## Edge Cases

- A tenant with a group root and two school leaves: a group administrator without leaf grants cannot read a student of either leaf; network directories list only authorized leaves.
- An institution changes taxonomy from college to university mid-year: historical records keep their versioned taxonomy; no operation turns on.
- Two leaves have the same faculty name: names are not identifiers; versions are keyed by leaf plus stable ids.
- A department moves under another faculty while a programme references it: the programme keeps its historical reference; the move is a new linked version.
- A staff member holds the dean office but their leaf assignment expired: office-dependent actions deny; unrelated teaching grants stay.
- Two concurrent supersessions of one faculty draft: one succeeds as the next ordered version, the other returns a version conflict.
- A merchant binding is revoked while a payment is in flight: the in-flight effect keeps its original merchant identity for reconciliation; new initiations deny.
- A communication author removes one leaf from the audience after queueing: excluded recipients never enter the dispatch set; authority is rechecked at dispatch.
- A learner prepares a registration case for a regulator whose checklist changed: the case is flagged stale until re-bound to the current checklist version.
- An accreditor retires a competency: old assessments keep their version; new ones cannot use it.
- A programme's duration is 18 months where the example said 24: the versioned rule governs; no fallback.

---

## Success Criteria

- **SC-001**: All 19 acceptance-criterion entries have anchors for D1..D5 (95 anchor rows); every Gherkin scenario passes.
- **SC-002**: For each institution type fixture (school, college, polytechnic, TVET, university) the number of enabled operations after a taxonomy change is zero until the profile lists them (exhaustive route probe).
- **SC-003**: Every institution fixture has exactly one `schools` row per leaf organization; a constraint prevents a second leaf type.
- **SC-004**: No decision in the test corpus uses an example regulator, threshold, duration or grade scale as a fallback (search-and-assert test).
- **SC-005**: A group-root administrator with no leaf grant receives no operational row from any institution, tertiary, TVET, merchant or communication route.
- **SC-006**: Ending an office appointment denies the office-dependent action in the next request in 100 percent of tests.

---

## Data Ownership & Isolation

| Rule | Requirement |
|------|-------------|
| **Scope** | Tenant + school-leaf `organization_id` + resource on every read and write (ADR-006). A group root is an administrative container, not an operational scope; a `TENANT`-scope grant must name the tenant-level capability explicitly and a null `organization_id` is never a wildcard. |
| **Taxonomy** | `organizations.type` and the versioned taxonomy are classification only; no authorization decision reads them. |
| **Staff-to-leaf assignment** | The only way a staff member operates in a leaf; effective-dated; revocation takes effect at the next protected boundary. |
| **Academic offices** | Dean, DVC, VC, registrar, department chair are academic facts (appointments). A role label such as `DEAN_ROLES` may route a screen but MUST NOT authorize data access; capability grants and the office fact are both rechecked. |
| **Communication** | Compose capability != dispatch capability; the audience is derived server-side from effective scope, relationships and consent. |
| **Merchant** | Configure capability is independent; held by the leaf finance owner, never by a group directory entry. |
| **Registration preparation** | Only the learner or an explicitly delegated advisor for that learner; another learner's evidence is refused. |
| **Direct object references** | Foreign tenant or school ids answer `404`; stale base versions answer `409`. |
| **Denial logging** | Operation id, denial class and hashed reference; no identifiers or payloads. |

---

## Key Entities

- **Organization (leaf)** and **school profile**: the ADR-006 pair; **taxonomy version**: institution type, level, accreditation data as versioned data.
- **Institution policy set**: age, guardian, calendar, grading and attendance policy per institution.
- **Accreditor / regulator authority version**: competency vocabulary, certification and composition rules, selected per programme.
- **Curriculum rule version**: duration, credit, grading, practical, attachment.
- **Staff assignment**: effective-dated staff-to-leaf transition.
- **Faculty / school-unit version**, **department / trade version**: immutable academic-structure drafts and publications.
- **Academic-office appointment**: effective-dated fact bound to unit and assignment.
- **Communication composition**: versioned content, purpose, server-derived audience.
- **Merchant binding**: verified owner/account/environment bound to one leaf and provider operation.
- **Registration-preparation case**: versioned case with checklist and evidence binding, readiness projection.

---

## API Requirements

Existing routes (`backend/src/organization`, `backend/src/university`, `backend/src/tvet`, `backend/src/institution`) are kept where compatible, notably `PATCH|PUT /organization/schools/:id`, `POST /organization/initialize`, `GET|POST /organization/:tenantId/config`, `GET|POST|PATCH|DELETE /university/faculties*`, `/university/departments*`, `/tvet/competency-units*`, `/tvet/assessments*`, `/tvet/attachments*`. New operations are proposed (operation ids assigned by LB-09). Lists `limit <= 100`; mutations carry `Idempotency-Key` plus `intent_id`.

| Method | Path | Purpose | Key errors |
|--------|------|---------|-----------|
| `POST` | `/organization/institutions` | create an institution as a leaf + `schools` profile in one transaction with taxonomy version | `409` duplicate intent with different body, `422 LEAF_TYPE_INVALID` |
| `POST` | `/organization/institutions/:id/taxonomy-versions` | append a taxonomy version (classification only) | `403` |
| `PUT` | `/organization/institutions/:id/policy` | versioned age/guardian/calendar/grading/attendance policy | `422 POLICY_INCOMPLETE` |
| `POST` | `/tvet/accreditors/:id/vocabulary-versions` | versioned competency vocabulary | `409` |
| `POST` | `/tvet/programmes/:id/certification-rule-versions` | bind regulator/programme authority and composition rule | `422 AUTHORITY_REQUIRED` |
| `POST` | `/university/programmes/:id/curriculum-rule-versions` | duration, credit, grading, practical, attachment | `422` |
| `POST` | `/organization/staff-assignments` / `.../:id/revocation` | effective-dated staff-to-leaf transition | `409`, `403` |
| `GET` | `/organization/network/reports` | group reporting with only authorized leaves and currencies | `limit<=100` |
| `POST` | `/organization/communication-compositions` | compose versioned content; audience derived server-side (controller lives in `backend/src/organization`, matching the declared anchor files) | `400 RECIPIENTS_NOT_ACCEPTED`, `403` |
| `POST` | `/organization/merchant-bindings` / `.../:id/revocation` | independently authorized binding (maker and approver must be different principals; controller in `backend/src/organization`) | `403`, `409`, `422 UNVERIFIED_OWNER` |
| `POST` | `/university/faculties/:id/versions` and `/university/departments/:id/versions` | immutable draft or superseding version | `409 VERSION_CONFLICT`, `422` |
| `POST` | `/university/appointments` / `.../:id/end` | effective-dated office fact | `422 QUALIFICATION_MISSING`, `409` |
| `POST` | `/university/professional-registration/cases` and `.../:id/evidence` | preparation case and evidence binding (controller in `backend/src/university`, matching the declared anchor files) | `403` other learner, `409`, `422` |
| `GET` | `/university/professional-registration/cases/:id/readiness` | labelled preparation-readiness projection | `404` |
| `GET` | `.../taxonomy-versions`, `.../policy` history, `/tvet/accreditors/:id/vocabulary-versions`, `/university/faculties/:id/versions`, `/university/departments/:id/versions`, `/university/appointments`, `/organization/staff-assignments`, `/organization/merchant-bindings` | version and fact history for each mutable collection above | cursor pagination `limit <= 100`, predicate before count; foreign ids `404` |

The legacy `/institution/primary/kcpe-*` and `/analytics/kcse/:year` routes stay behind the profile gate. DTOs reject `tenant_id`, recipient lists, provider credentials and unknown properties.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI v7): institution setup under `/portal/*` (tenant/school setup is a portal workflow); university pages `apps/portal/src/pages/university/*` (dean, department-chair, DVC, registrar, VC, lecturer dashboards) and TVET pages `apps/portal/src/pages/tvet/*`. Learner registration preparation is a later native/portal learner view.

- **Institution setup wizard**: type is a classification field with a plain note "Choosing a type does not turn on features"; shows the one leaf + school profile it creates; denied state for group-root without leaf grant.
- **Policy editor**: age, guardian, calendar, grading, attendance with version history; incomplete policy shows which element is missing.
- **TVET / polytechnic**: accreditor vocabulary version selector, regulator/programme authority selector, composition rule display; no default regulator pre-selected.
- **Academic structure (university)**: faculty and department drafts with "Publish" as a separate action; version history; conflict banner on concurrent change.
- **Staff allocation / appointments**: appointment form shows "This does not grant access" and links to the grant screen.
- **Network reports (group)**: only authorized leaves/currencies, with a "Not shown: leaves you are not authorized for" note.
- **Registration preparation (learner/advisor)**: checklist with item states (Verified, Pending, Expired, Disputed, Missing) and the banner "Preparation only - this is not a registration or a licence".
- **States**: loading, empty, error, denied, online-only (portal; LB-18). Accessibility WCAG 2.2 AA; status by text.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Migrations under `supabase/migrations/`; RLS on; `tenant_id` + leaf `organization_id` on every table. Proposed tables:

| Table | Purpose and constraints |
|-------|-------------------------|
| `institution_taxonomy_versions` | per leaf: type, level, accreditation data; `unique(organization_id, version_no)`; immutable |
| `institution_policy_versions` | age/guardian/calendar/grading/attendance policy set; effective window; no overlap per leaf |
| `accreditor_vocabulary_versions`, `regulator_authority_versions`, `certification_rule_versions` | per authority; composition rule data (no code default) |
| `curriculum_rule_versions` | duration, credit, grading, practical, attachment per programme |
| `staff_leaf_assignments` | effective-dated; `effective_from < effective_to`; revocation row; CHECK leaf is a non-group organization of the same tenant |
| `faculty_versions`, `department_versions` | immutable drafts/publications; `unique(organization_id, stable_id, version_no)`; same-leaf parent FK; cycle check trigger; `supersedes_id` |
| `academic_office_appointments` | office fact: unit version, staff assignment, interval, policy ref; no grant columns |
| `communication_compositions`, `communication_audience_snapshots` | content version, purpose, derived audience; dispatch is separate |
| `merchant_bindings` | verified owner/account/environment, leaf, provider operation, state, effective window; independent approver CHECK |
| `registration_preparation_cases`, `registration_checklist_items`, `registration_evidence_bindings` | case version, checklist version, evidence refs with verified/pending/expired/disputed states |

Existing data: `organizations` keeps `type` (`group`|`school`), `schools.organization_id` stays `UNIQUE` (leaf pairing, `schools_organization_id_leaf_key`); `schools.type` default `'k12'`, `level`, `accreditation_*` become projections of the latest taxonomy version; `faculties`/`departments`/`course_offerings` gain version tables and keep legacy rows read-only; `competency_assessments` composition `competent` rule moves to `certification_rule_versions`. Backfill is idempotent in batches of 500; every migration is reversible until the contract step; no hard delete.

---

## Security, Privacy & Offline

- **Threats**: group-root or role-title users reading leaf data; taxonomy change enabling features; cross-school IDOR on faculty, programme or competency ids; privilege by office title; merchant substitution to divert payments; client-chosen communication recipients; forged or expired evidence in registration preparation; defaulting to a Kenyan regulator or exam body in another country; stale grants outliving an office.
- **PII classes**: staff identity and appointments (employment data), learner qualification and placement evidence (student record), regulator case data, merchant/banking references (restricted financial), communication audiences (contact data).
- **Audit events** (atomic): `institution.created`, `taxonomy.version.appended`, `policy.version.published`, `staff_assignment.created|revoked`, `faculty.version.created|published`, `department.version.created|moved`, `appointment.recorded|ended`, `merchant.binding.configured|revoked`, `communication.composed|audience.rechecked`, `registration.case.created|superseded|stale`.
- **Offline**: online-only. No offline-capable portion; institution, authority and appointment changes need current server state and revocation (LB-18).
- **Signals** (source candidates): `institution_policy_missing`, `leaf_scope_denied`, `cross_school_projection_denied`. Recovery: preserve full scope, withhold unsupported availability and route the earliest missing requirement or policy node.

---

## Non-Functional Requirements

| Area | Requirement |
|------|-------------|
| **Performance (p95)** | Planning values, not approved thresholds (UX_SPEC section 9; frozen from LB-33 measurement as profile evidence, UX-BUDGET-AC-001): institution create under 1 s (transaction with two rows); policy publish under 300 ms; faculty/department version under 300 ms; network report page (100 rows) under 800 ms; registration readiness projection under 500 ms. |
| **Data budget** | Planning values (same status): setup and structure route chunks <= 40 KB gzipped beyond the shared shell; registration checklist <= 15 KB; measured on the profile's representative low-end Android phone and network. |
| **Scale** | A group tenant: up to 50 leaves; a university leaf: up to 20 faculties, 200 departments, 5,000 programme/module rows, 30,000 learners; versions append (bounded history per entity, paged). |
| **Availability / RPO / RTO** | Setup and structure are low-frequency; acknowledged commits are durable in the primary database (a durability statement, not a platform RPO) (platform backup evidence, LB-32); assignment/revocation checks run on every protected call and add no more than 10 ms p95 (planning value; indexed lookups). Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent. |
| **Localisation** | Country, calendar, grading and language per institution policy; local currencies on merchant and reports; names with long/multi-part forms; RTL readiness. |
| **Accessibility** | WCAG 2.2 AA. |
| **Retention** | Versions and appointments are retained (history is the point); learner registration cases follow student-record retention (LB-08). |

---

## Observability & Operations

- **Logs**: redacted structured logs with operation id, leaf hash, version ids, outcome; no names or evidence details.
- **Metrics**: `institution_policy_missing_total`, `leaf_scope_denied_total`, `cross_school_projection_denied_total`, `taxonomy_change_total`, `appointment_active_total`, `merchant_binding_denied_total`, `registration_case_stale_total`, `version_conflict_total`.
- **Alerts / SLO**: page on any taxonomy change followed by a newly reachable route (threshold: one occurrence; it must be zero); ticket on `cross_school_projection_denied_total` above its 7-day baseline (the multiplier and on-call owner are OPEN under OWNER-OPS-001; recommended default: 5x the trailing 7-day hourly mean, minimum 20 per hour); SLO signal: boundary recheck latency p95 <= 10 ms (planning value).
- **Audit**: events above, searchable.
- **Runbook**: "Taxonomy change did not enable features (expected)", "Group admin cannot see a leaf (expected, grant it)", "Merchant binding revoked mid-payment", "Office ended but access remains (check grant)".
- **Support tooling**: read-only effective-scope explainer for operators (where a permission came from, LMS lesson 1.1); no content access.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Idempotency / reconciliation / recovery |
|---------|-----------|------------------------|-----------------------------------------|
| Lost response creating an institution | Retry with same `intent_id` | Same institution returned | One leaf + one `schools` row (transaction) |
| Partial write between leaf and profile | Transaction rollback | Setup fails cleanly | Retry; no orphan leaf |
| Concurrent faculty supersession | Base-version compare-and-set | One succeeds, other `409` | Reload and retry |
| Revoked assignment mid-flow | Boundary recheck | `403` typed | Reassign |
| Office ended while action in flight | Office fact recheck at the boundary | Action denied | Appointment correction is a new fact |
| Merchant binding revoked before activation | Binding state check | Initiation denied | In-flight effects reconcile under original identity |
| Audience changes after queueing | Recheck at dispatch | Excluded recipients not sent | Recompose if needed |
| Evidence expires after readiness | Readiness invalidated | Case marked stale | Re-bind evidence; prior provenance kept |
| Provider outage at dispatch | Delivery pending | Composition stays; delivery pending | Retry by key; never recompose |

---

## Rollout, Migration & Feature Flags

- **Release-profile gating**: only a primary/secondary day school with one leaf is in `FIRST_SCHOOL_PORTAL_V1`; every other institution type and every operation here other than leaf creation in `BP-TENANT-PROVISION-001` is absent from the profile. Production routes stay denied by `ReleaseAdmissionGuard`.
- **Migration order (expand/contract)**: (1) create version tables; (2) backfill taxonomy versions from `schools.type/level/accreditation_*`; (3) backfill staff assignments from existing staff-organization rows; (4) dual-write faculty/department drafts; (5) switch reads to latest published versions; (6) freeze legacy columns. Reversible until (6); organization/schools pairing is verified by a pre-flight query that reports orphans before any constraint is added.
- **Data import**: existing university and TVET rows are converted by backfill; no external import.
- **Flag / kill-switch**: profile rows per operation; merchant binding and communication compose have independent rows.
- **Rollback**: read from legacy columns (kept in sync until step 6); versions are never deleted.

---

## Dependencies, Risks & Open Questions

| Risk | Mitigation |
|------|------------|
| Kenyan defaults (KCPE/KCSE, NITA-style composition) embedded in code | Versioned authority rules; search-and-assert test for example defaults; legacy routes behind the gate |
| Role-title routing (`DEAN_ROLES`) mistaken for authority | Capability + office-fact recheck; `university-role-reachability` tests |
| Backfill of leaf pairing finds orphans | Pre-flight report; fix data before adding constraints |
| Very large write-path set (organization 81, university 75, institution 66, tvet 64 files) | Anchors target the focused specs named in the map; no unrelated file edits |
| Group-root semantics differ per customer | ADR-006 point 2/9: no cascade without a new ADR |

**Upstream**: ADR-006, grant rows, finance/communication/provider features, file lifecycle. **Downstream**: Feature 61 counts against this taxonomy; conduct, assets and LMS features use the leaf scope.

**Open questions**
1. OPEN: canonical institution type list and whether polytechnic/college are types or sub-types - engineering lead with owner (LB-04), before D2. Recommended default: a closed, versioned enum (`PRE_PRIMARY`, `PRIMARY`, `SECONDARY`, `COLLEGE`, `POLYTECHNIC`, `TVET`, `UNIVERSITY`) stored as taxonomy data with an optional free-text local label, never read by authorization code.
2. OPEN: which regulators/accreditors does the first non-school deployment use? - owner (LB-04-FACTS/LB-08), before any tertiary/TVET profile is proposed; recommended default: none seeded; each authority version is entered as reviewed data with its source document reference.
3. Does a university tenant use one leaf per campus or per faculty? - owner topology decision; assumed per campus (operational school).
4. OPEN: how does consent for communication audiences get captured? - counsel via the LB-08 consent model, before `BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-001` is proposed for any profile; recommended default: purpose- and channel-specific consent records owned by the communication features (Feature 09), read at audience derivation and again at dispatch.
5. OPEN: is professional registration preparation wanted for the first tertiary profile? - owner, at the first tertiary profile proposal; recommended default: no, keep the row disabled until a named regulator checklist exists.

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-08-MATRIX-QUESTIONS** (DECIDED-PENDING-EVIDENCE). Jurisdiction-specific legal questions raised across specs: lawful basis and minors' data (04, 06, 07, 21, 50), consent/assent for health data and statutory emergency notification (07), confidentiality exceptions and mandatory reporting (10, 60), cross-border processing (11), employment notice/consultation/appeal and lawful applicant fields (16, 17, 29, 32), communication and marketing-mail consent (09, 47, 62), guardian custody and recipient verification (38), mentee age and guardian rules, guest minors, media consent for minors (45, 46, 48), recording lawful basis (72), device-loss exposure wording (69), irreversible-disclosure wording (74), webhook payload data classes (76), IP/user-agent pseudonymisation (78), valuation/tax treatment (18, 19, 44), conduct jurisdiction rules (60). **Decided value:** Default binding until counsel's matrix answers each: the dependent operation stays disabled and absent; no field beyond the minimum list of LB-06-F01 is collected; BrightPath never reports to an authority automatically (07); no minor is discoverable, mentored, photographed into published media or admitted as an event guest; no consent is inferred from legacy flags (is_contactable, can_pickup); no marketing mail; no recording; no payload beyond the minimised event schema leaves BrightPath; IP and user-agent are pseudonymised at write; BrightPath computes no tax. Each answer enters as a versioned matrix row that the policy-version gate reads. Evidence that changes it: the corresponding matrix row.
- **LB-04-FACTS** (OWNER-ONLY). Which real school pilots first and in which country (11, 28 Q1, 29 Q1, 62 Q2, 74, 49 Q2, 24)? **Decided value:** Owner-only fact: name the school's country by 2026-10-16 and its legal identity by 2026-10-23. Everything else (timezone, currency, language, jurisdiction, regulator) derives from it or comes from the principal. Until then no production cohort, and LB-07, LB-08, LB-29 and the cohort fields cannot finish. Stays open, owner-only.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-61-1** (DECIDED). Canonical list of the 54 African country codes and per-country regulator facts. **Decided value:** The census uses ISO 3166-1 alpha-2 codes for the 54 UN member states in Africa as versioned PLATFORM_CATALOGUE data (entities outside that list are added only by a recorded decision); regulator facts are entered per country only as reviewed data with a source document reference, none seeded. A missing list fails the census helper.
- **O-62-1** (DECIDED). Canonical institution type list; polytechnic/college types or sub-types (61 Q2, 62 Q1). **Decided value:** Closed, versioned enum PRE_PRIMARY, PRIMARY, SECONDARY, COLLEGE, POLYTECHNIC, TVET, UNIVERSITY stored as taxonomy data with an optional free-text local label; COLLEGE and POLYTECHNIC are distinct types; never read by authorization code.
- **O-62-3** (DECIDED). Does a university tenant use one leaf per campus or per faculty? **Decided value:** One leaf per operational campus; faculties are organisational data, not authorization leaves (ADR-006 decision 9 forbids implied nesting).
- **O-62-4** (DECIDED-PENDING-EVIDENCE). How is consent for communication audiences captured? **Decided value:** Purpose- and channel-specific consent records owned by feature 09, read at audience derivation and again at dispatch; the legal basis per country comes from counsel. Evidence that changes it: counsel's LB-08 consent model.
- **O-62-5** (DECIDED). Professional registration preparation in the first tertiary profile? **Decided value:** No; the row stays disabled until a named regulator checklist exists.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.

### Named grants for the institution-model routes (PROVISIONAL 2026-12-29, roadmap item 44)

- **ITEM44-ROUTE-GRANTS** (PROVISIONAL, owner to confirm). No sentence above names who holds these acts and each act is inside one school, so the school administrator MAY grant each capability below to a staff member of that school under feature 30 FR-080 to FR-086. Each `/institution-model/*` route MUST admit only a person who holds its capability at the named school through the one reader of feature 30 FR-072; a role label MUST NOT admit, and an impersonated request MUST be refused. A capability marked REQUIRED is answered only after the current session proved a second factor. None of these is a role default, and listing one admits no operation to a release. The school the capability is checked at MUST be taken from the same source the route's handler declares (the query of the two `GET` routes, the body of the five `POST` routes), never from a choice made on the request method: a request whose query and body name different schools MUST be decided on the school the handler runs for, on every method the framework serves the route on (a `GET` route also answers `HEAD`).

| Route | Capability | Second factor | Requirement |
|-------|------------|---------------|-------------|
| `POST /institution-model/source-claims` | `institution_model.source_claim.record` | NONE | BP-BLUEPRINT-0494-001 |
| `GET /institution-model/source-claims/replay` | `institution_model.source_claim.replay` | NONE | BP-BLUEPRINT-0494-001 |
| `POST /institution-model/outcome-approvals` | `institution_model.outcome_approval.record` | REQUIRED | BP-BLUEPRINT-0493-001 |
| `GET /institution-model/outcomes/{outcome}/access` | `institution_model.outcome_access.read` | NONE | BP-BLUEPRINT-0493-001 |
| `POST /institution-model/message-consents` | `institution_model.message_consent.record` | REQUIRED | BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-001 |
| `POST /institution-model/thank-you-messages` | `institution_model.thank_you.queue` | NONE | BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-001 |
| `POST /institution-model/thank-you-messages/{id}/dispatch` | `institution_model.thank_you.dispatch` | REQUIRED | BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-001 |

### Named grants for the institution level reads (PROVISIONAL 2026-12-30, roadmap item 44)

- **ITEM44-LEVEL-GRANTS** (PROVISIONAL, owner to confirm). No sentence names who holds the school-wide reads of the `/institution/<level>/*` routes, so the school administrator MAY grant each capability below to a staff member of that school under feature 30 FR-080 to FR-086. A route below MUST also admit, beside its existing role door, a person who holds its capability through the one reader of feature 30 FR-072 (FR-072c). A person admitted by the grant MUST be answered only with records of the schools that hold the capability (and records that name no school), MUST NOT need a `user_roles` row, and MUST NOT thereby reach any other route. An impersonated request MUST get nothing from a grant. The level admission of feature 61 FR-003 stays in front: a level the profile has not admitted answers `RELEASE.OPERATION.DISABLED` to a holder too. None of these is a role default, and listing one admits no operation to a release. No register row names a level read, so these four capabilities name no requirement id (requirement id needed) and no release profile lists them.

| Route | Capability | Second factor |
|-------|------------|---------------|
| `GET /institution/pre-primary/stats` | `institution.pre_primary.read` | NONE |
| `GET /institution/primary/stats` | `institution.primary.read` | NONE |
| `GET /institution/primary/homework` | `institution.primary.read` | NONE |
| `GET /institution/junior-secondary/stats` | `institution.junior_secondary.read` | NONE |
| `GET /institution/secondary/stats` | `institution.secondary.read` | NONE |
| `GET /institution/secondary/form-streams` | `institution.secondary.read` | NONE |
| `GET /institution/secondary/form-rankings` | `institution.secondary.read` | NONE |
| `GET /institution/secondary/subject-combinations` | `institution.secondary.read` | NONE |


### Named grants for the organization-module authorities (PROVISIONAL 2026-12-30, roadmap item 44)

- **ITEM44-ORG-AUTHORITIES** (PROVISIONAL, owner to confirm). The authorities of FR-009, FR-010, FR-011, FR-013 and FR-014 are each held through a named school grant of the same id as the operation, issued by the school administrator under feature 30 FR-080 to FR-086 and decided by the one reader of feature 30 FR-072. A role label MUST NOT admit and an impersonated request MUST be refused. A capability marked REQUIRED is answered only after the current session proved a second factor. Composing and dispatching also need the current staff assignment of FR-010, and the dispatch recheck of the author MUST use the author's own grant. A network report or merchant-binding list MUST cover only the leaf schools where the caller holds the read capability. No provider operation is admitted by this clause, none of these is a role default, and listing one admits no operation to a release.

| Route | Capability | Second factor |
|-------|------------|---------------|
| `GET /organization/network/reports` | `institution-model.network-report.read` | NONE |
| `POST /organization/staff-assignments` | `institution-model.staff-assignment.create` | REQUIRED |
| `GET /organization/staff-assignments` | `institution-model.staff-assignment.read` | NONE |
| `POST /organization/staff-assignments/{id}/revocation` | `institution-model.staff-assignment.revoke` | REQUIRED |
| `POST /organization/communication-compositions` and `GET .../{id}/audience` | `institution-model.communication.compose` | NONE |
| `POST /organization/communication-compositions/{id}/dispatches` | `institution-model.communication.dispatch` | REQUIRED |
| `POST /organization/merchant-bindings` | `institution-model.merchant-binding.propose` | REQUIRED |
| `POST /organization/merchant-bindings/{id}/approval` | `institution-model.merchant-binding.approve` | REQUIRED |
| `POST /organization/merchant-bindings/{id}/revocation` | `institution-model.merchant-binding.revoke` | REQUIRED |
| `GET /organization/merchant-bindings` | `institution-model.merchant-binding.read` | NONE |

---

## Testing Strategy & Quality Gates

Anchor mix for this feature: JEST-CASE x72, SPEC-CASE x19, VITEST-CASE x4.

| Layer | Plan for this feature |
|---|---|
| Unit (Jest, mocked Prisma) | Policy helper (`graph-institution-model-policy-helper.spec.ts`): taxonomy-never-enables, leaf-pairing invariant, office-fact recheck, merchant binding verification, communication audience derivation, registration readiness rules, example-default search-and-assert. Services in organization, university, tvet and institution with mocked Prisma. |
| Integration (real PostgreSQL via the canonical Docker battery) | Real PostgreSQL: leaf pairing constraints (`schools_organization_id_leaf_key`, non-group leaf CHECK), version uniqueness and cycle trigger on departments, effective-window overlap constraints, RLS on every new table, pre-flight orphan query; concurrency tests for faculty supersession and office replacement. |
| Contract (OpenAPI + generated TypeScript/Dart clients) | OpenAPI for institution, policy, vocabulary, rule, assignment, composition, merchant, faculty/department, appointment and registration operations; DTOs reject `tenant_id`, recipient lists, credentials and unknown properties; both client projections regenerated. |
| End-to-end (Playwright, portal) | Playwright (portal): institution setup wizard shows the "type does not enable features" note; faculty draft conflict banner; appointment form states it grants nothing; group-root user without leaf grant sees the locked network view. |
| Device (Flutter integration_test) | Not applicable: portal-only, online-only; native registration preparation is a later learner view. |
| Load / performance (k6) | k6: 100 concurrent policy reads and 20 concurrent assignment/revocation checks per second for 5 minutes: p95 under 300 ms; boundary recheck adds under 10 ms p95. |

**Security and isolation negative cases (each is a required test):**

- Cross-tenant and cross-school faculty, department, programme, competency, appointment and merchant ids answer `404`.
- A group-root administrator with no leaf grant receives no operational row from any route.
- A role title (dean, DVC, VC, registrar) without capability + office fact is denied.
- A taxonomy change leaves reachable routes unchanged.
- Client-supplied communication recipients are ignored and merchant substitution is denied.
- Another learner's evidence in a registration case is refused.

**Mutation proofs (revert, watch fail, restore, watch pass):**

- Let taxonomy enable a route and watch the 0495 anchor fail; restore.
- Drop the same-tenant leaf CHECK and watch the 0496 anchor fail; restore.
- Skip the office-fact recheck and watch the appointment anchor fail; restore.
- Default the regulator to an example and watch the 0499 anchor fail; restore.
- Accept a client recipient list and watch the compose anchor fail; restore.

Standard gates for every task of this feature: `docker info` first (a dead daemon makes a run exit 0 with an empty log), then `node scripts/canonical-backend-verification.mjs run` followed immediately by `check`; coverage gate 99/99/99/81 (lines/statements/functions/branches); `bash scripts/ci-local-gates.sh` including the `tsc` gate (ts-jest is transpile-only); god-file caps (backend services <= 200 lines, controllers <= 150, portal source <= 300, Flutter lib <= 200; specs exempt, extract `-helper.ts` files instead); `backend/openapi.json` freshness (`cd backend && npm run swagger:export`) and regenerated TypeScript/Dart projections; semgrep invariants ratchet (`scripts/semgrep-invariants-ratchet.sh`, finding count may not exceed `.semgrep-baseline`); portal `pnpm --filter @brightpath/portal test`; Flutter `flutter test` with `FLUTTER_SUPPRESS_ANALYTICS=true`. Every guard is proven by a mutation proof (revert the guard, watch the anchor fail, restore, watch it pass) and recorded in `scripts/masterpiece/state.json` with the clause id (`spec_clauses`).

---

## DevSecOps & Supply Chain

**STRIDE per operation group**

| Threat | Scenario | Control |
|---|---|---|
| Spoofing | A user claims a dean/DVC role to read data | Capability grant + office fact + staff assignment from the verified principal; role label not authority |
| Tampering | Version rows edited; merchant binding swapped | Immutable versions; independent approver on merchant binding; audit |
| Repudiation | Appointer denies an appointment or binding | Atomic audit with actor, capability, version |
| Information disclosure | Group admin sees leaf data; cross-school faculty read | Leaf predicates; `404` on foreign ids; authorized-leaf-only reports |
| Denial of service | Huge audience composition or report scraping | Page <= 100; audience size bound; throttle class |
| Elevation of privilege | Taxonomy change or appointment grants access | Taxonomy and appointment grant nothing; grant operations separate |

**OWASP API Top 10 / ASVS mapping**

- API1 BOLA on faculty/department/programme/appointment/binding ids.
- API3 property-level authorization: no client `tenant_id`, no recipient list, no credential fields.
- API5 function-level authorization: per-operation capability.
- API6 sensitive business flows: merchant binding and communication compose are separately authorized and idempotent.
- API9 inventory: new operations in OpenAPI and route classification.

- OWASP API Top 10 mapping for this feature is given per row; ASVS V4 (access control), V5 (validation), V7 (error handling and logging) and V13 (API) are the controlling chapters.

**SAST / DAST / semgrep:** Semgrep: authorization code reading `organizations.type` or a role label as an access decision fails; Prisma reads on tertiary tables without the leaf predicate fail; example regulator strings (e.g. NITA) in decision code fail. Baseline must not grow.

**Secrets:** Merchant and provider credentials stay in the provider-custody lane (OPS-KEYS-001); never in binding rows, audit payloads or logs; only verified references are stored.

**Dependencies and SBOM:** No new runtime dependency planned. Any country/regulator data package needs licence, maintenance, CVE review and a pinned lockfile entry; default is reviewed fixtures. SBOM unchanged.

**Least privilege:** `service_role` queries carry explicit tenant + leaf + resource predicates; migrations create RLS for non-bypass roles; no `anon` grants.

---

## Code Quality & Consistency

**Layering.** controller -> service -> helper in each module (`organization-*`, `university-*`, `tvet-*`, `institution/services/*`); new helpers `institution-leaf-pairing.helper.ts`, `office-fact.guard.ts`, `merchant-binding.helper.ts`, `registration-readiness.helper.ts`.

**Reuse (named modules).**

- `organization-tenant-root.guard.ts` and `organization-init-authz.guard.ts` for root/leaf checks
- `organization-school-write.service.ts` for the leaf + profile transaction
- `university-authorization-context.helper.ts` and `university-role-reachability.spec.ts` for role reachability
- `tvet-instructor-scope.helper.ts` and `tvet-resource-organization-scope.spec.ts` for leaf predicates
- `principal-transfer-transition.helper.ts` for effective-dated transitions
- portal `pages/university/*`, `pages/tvet/*`

**Naming and errors.** Registered error codes (`LEAF_TYPE_INVALID`, `POLICY_INCOMPLETE`, `AUTHORITY_REQUIRED`, `VERSION_CONFLICT`, `QUALIFICATION_MISSING`, `UNVERIFIED_OWNER`); version and `supersedes_id` naming as in sibling features; "appointment" never "role".

**File-size caps.** Services <= 200 lines, controllers <= 150: the organization (81), university (75), institution (66) and tvet (64) modules are large - add helper files, do not grow existing services.

**Generated code.** Prisma client, OpenAPI and projections via pinned scripts only; `apps/portal/src/integrations/supabase/*` untouched.

**Sibling consistency.** Same version/supersession vocabulary as Features 59 and 65; same human-review wording as Features 60 and 63.

---

## UX Content, Design System & Accessibility

**Design system.** Portal MUI v7 `Stepper`, `Table`, `Tabs`, `Chip`, `Alert`, `Dialog`; no Tailwind; version history uses `Timeline`-style lists with text labels.

**Information architecture.** Settings -> Institution (type, policy, versions); Academic structure (Faculties, Departments, Appointments); TVET (Accreditors, Programmes, Rules); Network (Reports, Communications, Merchants) for group administrators only.

**Copy and microcopy (plain language, say what to do).**

| Situation | Text |
|---|---|
| Type note | Choosing a type does not turn on features. Each feature is enabled for your school separately. |
| Appointment note | An appointment records who holds an office. It does not give access. Grant access separately. |
| Version conflict | Someone else changed this at the same time. Reload to see the latest version. |
| Policy incomplete | Add the missing item before this can be used: {item}. |
| Readiness banner | Preparation only. This is not a registration or a licence. |
| Network note | Some schools are not shown because you are not authorized for them. |

**Localisation / RTL readiness.** Country, calendar, grading and language per institution policy; local currencies on merchant and reports; long and multi-part names; RTL readiness through logical properties; terminology per jurisdiction (not Kenyan-only).

**Responsive and low-bandwidth.** Pages <= 40 KB gzipped; version history paged; no images by default.

**WCAG 2.2 AA checks and how they are tested.**

| Check | How tested |
|---|---|
| Keyboard operation of wizard, tabs and version dialogs | Vitest + testing-library; Playwright |
| Status and checklist states conveyed as text | Axe + manual NVDA pass |
| Contrast >= 4.5:1 | Axe color-contrast |
| Locked/withheld rows announced with reason | Screen-reader test |
| Focus management in conflict banners | testing-library focus test |

---

## Compliance & Data Governance

**Data classes and minimisation.**

| Class | Examples in this feature | Minimisation rule |
|---|---|---|
| Staff employment data | appointments, assignments | Minimum fields; no HR detail copied |
| Student record | qualification and placement evidence in registration cases | Only evidence the learner/advisor is permitted to bind; minimum disclosure |
| Financial restricted | merchant owner/account/environment references | References only; no credentials or bank numbers |
| Communication audience | recipient contact derived at dispatch | Derived per send; consent rechecked; not stored beyond the snapshot window |
| Regulatory data | checklists and authority versions | Public rule data; versioned |

**Lawful basis and consent.** School as controller; lawful basis and consent for communications and learner evidence per jurisdiction in the LB-08 matrix (open); regulator facts are inputs supplied by the owner, not assumed.

**Retention and deletion.** Version history retained (history is the record); registration cases per student-record schedule; communication audience snapshots short-lived (school value, none invented); merchant bindings per accounting retention.

**Subject access / export.** Staff and learner access/correction through the school process; versions are corrected forward; erasure subject to legal duty (LB-08).

**Cross-border transfer.** Hosting region per LB-28; regulator submission is not performed by the platform; communication and payment providers receive only the minimum per-send data and need processor agreements before activation.

**Processors.** Hosting (Vercel, Supabase); any enabled communication or payment provider.

**Audit trail.** Atomic audit events listed in Security.

All values that need a legal or policy decision are tracked in owner decision LB-08 (legal matrix) and are not invented here.

---

## Documentation & Support

- Swagger for all new operations with examples of version conflict and denial codes.
- Tenant owner guide: creating an institution leaf and what type does and does not do.
- Registrar guide: faculty/department versions, appointments, grants.
- TVET officer guide: accreditor vocabularies, authority and composition rules.
- Group administrator guide: network reports and authorized scope.
- Learner/advisor guide: registration preparation and what it is not.
- Runbooks: taxonomy change expectations, group admin access, merchant binding revoked mid-payment, office ended but access remains; release notes; support route: school administrator, then platform support with scope explainer only.

---

## Blueprint Reconciliation

BLUEPRINT.md tertiary, TVET, polytechnic and network material (candidates BP-CAND-0493..0502, 0499 and 0710) describes institution families, taxonomy, policy, accreditors, regulators and group directories as roadmap, not implemented capability. All are reconciled as `ACCEPTED` future specifications; atomic carriers (`BP-TERTIARY-*`, `BP-PROFESSIONAL-REGISTRATION-PREPARE-001`) have individual requirement/AC owners. Profile cells `BP_GLOBAL_AC_001..012` remain `PENDING` for these rows.

| Requirement | Kind | Candidate(s) | BLUEPRINT.md source | Disposition |
|---|---|---|---|---|
| `BP-BLUEPRINT-0493-001` | control prerequisite | BP-CAND-0493 | L3986 18. Tertiary Education Institution Model | DECISION::BP-BLUEPRINT-0493-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0494-001` | control prerequisite | BP-CAND-0494 | L3993 18. Tertiary Education Institution Model | DECISION::BP-BLUEPRINT-0494-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0495-001` | control prerequisite | BP-CAND-0495 | L4013 Unified Platform Architecture | DECISION::BP-BLUEPRINT-0495-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0496-001` | control prerequisite | BP-CAND-0496 | L4025 Institution Type Determination; L4049 Structure | DECISION::BP-BLUEPRINT-0496-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0497-001` | control prerequisite | BP-CAND-0497 | L4034 Institution Type Determination | DECISION::BP-BLUEPRINT-0497-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0498-001` | control prerequisite | BP-CAND-0498 | L4112 Illustrative candidate capabilities (not | DECISION::BP-BLUEPRINT-0498-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0499-001` | control prerequisite | BP-CAND-0499 | L4131 Illustrative candidate capabilities (not | DECISION::BP-BLUEPRINT-0499-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0500-001` | control prerequisite | BP-CAND-0500 | L4164 Illustrative candidate capabilities (not; L4170 Illustrative candidate capabilities (not | DECISION::BP-BLUEPRINT-0500-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0501-001` | control prerequisite | BP-CAND-0501 | L4242 Use Case: Education Group with Multiple | DECISION::BP-BLUEPRINT-0501-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0501-ASSIGNMENT-001` | atomic requirement | BP-CAND-0501 | L4242 Use Case: Education Group with Multiple | DECISION::BP-BLUEPRINT-0501-ASSIGNMENT-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-001` | atomic requirement | BP-CAND-0501, BP-CAND-0710 | L4242 Use Case: Education Group with Multiple ; L7089 Contribution Workflow | DECISION::BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-001` | atomic requirement | BP-CAND-0501 | L4242 Use Case: Education Group with Multiple | DECISION::BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0502-001` | control prerequisite | BP-CAND-0502 | L4257 Use Case: Education Group with Multiple | DECISION::BP-BLUEPRINT-0502-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-TERTIARY-FACULTY-VERSION-001` | atomic requirement | BP-CAND-0496 | L4025 Institution Type Determination; L4049 Structure | DECISION::BP-TERTIARY-FACULTY-VERSION-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-TERTIARY-DEPARTMENT-VERSION-001` | atomic requirement | BP-CAND-0496 | L4025 Institution Type Determination; L4049 Structure | DECISION::BP-TERTIARY-DEPARTMENT-VERSION-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-TERTIARY-UNIT-APPOINT-001` | atomic requirement | BP-CAND-0501 | L4242 Use Case: Education Group with Multiple | DECISION::BP-TERTIARY-UNIT-APPOINT-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-PROFESSIONAL-REGISTRATION-PREPARE-001` | atomic requirement | BP-CAND-0499 | L4131 Illustrative candidate capabilities (not | DECISION::BP-PROFESSIONAL-REGISTRATION-PREPARE-001 / APPROVED_REQUIREMENT (future specification) |

**Contradictions and resolutions**

| # | Blueprint statement | Contradicts | Resolution |
|---|---------------------|-------------|------------|
| 1 | Organizations are the school domain (sections 2.2/3.1) and `schools` are operational units under optional groups (3.4). | Same document, two models. | Resolved by ADR-006 (accepted 2026-09-04): one leaf organization + one `schools` profile; group root is administrative only. This feature implements that. |
| 2 | Institution type drives suites (school/university/TVET). | PRODUCT_SPEC 0495: type never enables operations. | Resolved: PRODUCT_SPEC governs; taxonomy is classification only. |
| 3 | Example regulator (NITA), durations and grade scales appear as illustrations. | PRODUCT_SPEC 0499/0500: examples are never defaults. | Resolved: versioned authority and curriculum rules; no fallback. |
| 4 | Office titles (dean, DVC, VC) imply capabilities in dashboards. | PRODUCT_SPEC `BP-TERTIARY-UNIT-APPOINT-001`: an appointment grants nothing. | Resolved: appointment fact + separate grants; `DEAN_ROLES` style route roles do not authorize data. |
| 5 | Group administrators can view the network. | ADR-006 and 0501: a group root with no leaf grant sees only authorized scopes. | Resolved: explicit grants; network reports return authorized leaves only. |
| 6 | Network communications and merchant accounts configured centrally. | 0501 atomic rows: compose and merchant configuration are independent authorities per leaf. | Resolved: separate operations and capabilities. |
| 7 | University/TVET/polytechnic described as supported contexts. | Release profile: one primary/secondary day school only. | Resolved by scope: other types stay denied in V1. |
| 8 | Professional registration is mentioned as an outcome. | Preparation must not claim submission or eligibility. | Resolved: labelled readiness projection only. OPEN part: regulator checklist sources are not supplied - decision ids LB-04-FACTS, LB-08. |

---

## Acceptance Criteria (Gherkin)

### US-62.1 — Taxonomy classifies; it never activates or approves

#### Scenario: Approving registration does not approve research, transcript, exams or TVET
*Acceptance criteria:* BP-BLUEPRINT-0493-AC-001

*   **Given** a university registration workflow is approved
*   **When** research, transcript, exams and TVET competency are inspected
*   **Then** each remains separately mapped with its own approval
*   **And** none inherits approval from the institution family

#### Scenario: Classification cannot be promoted without matrix evidence
*Acceptance criteria:* BP-BLUEPRINT-0494-AC-001

*   **Given** a table sketch and a normative candidate with their source classification
*   **When** the sketch is labelled implemented or the candidate approved without matrix evidence
*   **And** classification and authority replay runs
*   **Then** the promotion is refused
*   **And** the source trace is kept

#### Scenario: Changing institution type enables nothing
*Acceptance criteria:* BP-BLUEPRINT-0495-AC-001

*   **Given** an institution whose taxonomy is changed to university or TVET
*   **When** discovery, reads, exports, jobs and providers are probed
*   **Then** all stay denied unless each exact operation and dependency is admitted by the profile

---

### US-62.2 — One leaf per operational institution

#### Scenario: A university is still one school leaf
*Acceptance criteria:* BP-BLUEPRINT-0496-AC-001

*   **Given** a tenant creating a university profile
*   **When** the institution is created
*   **Then** `organizations.type` stays `school`
*   **And** exactly one same-tenant `schools` row is paired
*   **And** no new authorization leaf type is introduced

---

### US-62.3 — Policy by subject and relationship, not by institution type

#### Scenario: Policy follows the subject, not the institution type
*Acceptance criteria:* BP-BLUEPRINT-0497-AC-001

*   **Given** a minor enrolled in a tertiary profile
*   **And** an adult without a guardian grant in a school profile
*   **When** guardian, age and attendance rules are resolved
*   **Then** current subject and relationship policy applies in both cases
*   **And** no taxonomy stereotype is used

---

### US-62.4 — Accreditor, regulator and programme rules are versioned

#### Scenario: Two accreditors keep two competency vocabularies
*Acceptance criteria:* BP-BLUEPRINT-0498-AC-001

*   **Given** accreditor A and accreditor B with different competency vocabularies
*   **When** both are loaded and assessments are recorded
*   **Then** exact versions are preserved
*   **And** missing evidence is not translated into a universal pass label

#### Scenario: Certification binds to the selected regulator, not a Kenyan default
*Acceptance criteria:* BP-BLUEPRINT-0499-AC-001

*   **Given** a non-Kenyan regulator and a different theory/practical composition
*   **When** a certification decision is made
*   **Then** no NITA default or illustrated threshold enters the decision
*   **And** the selected authority version's composition rule is used

#### Scenario: Polytechnic programmes outside the example are governed by their own rules
*Acceptance criteria:* BP-BLUEPRINT-0500-AC-001

*   **Given** a programme whose duration and grade scale differ from the example
*   **When** curriculum rules are configured and applied
*   **Then** the versioned curriculum rule governs
*   **And** example values are never fallback defaults

---

### US-62.5 — Network, assignment, communication and merchant authority are separate

#### Scenario: A group-root admin without a leaf grant sees only authorized scopes
*Acceptance criteria:* BP-BLUEPRINT-0501-AC-001

*   **Given** a group-root administrator with no leaf grant
*   **When** network directories, merchant accounts and reports are requested
*   **Then** only explicitly authorized scopes and currencies are exposed

#### Scenario: Only the still-current staff assignment permits its operation
*Acceptance criteria:* BP-BLUEPRINT-0501-ASSIGNMENT-AC-001

*   **Given** a staff member with leaf assignments to schools A and B
*   **And** the assignment to A is revoked
*   **When** a request is raced in each school
*   **Then** only the still-current assignment permits its exact operation
*   **And** neither assignment grants access to a third leaf

#### Scenario: The server derives the audience and rechecks authority before dispatch
*Acceptance criteria:* BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-AC-001

*   **Given** an author composing permitted content for two independently authorized leaves
*   **When** the server-derived audience is inspected
*   **And** one leaf or relationship is removed, or client recipient ids are substituted, before queueing
*   **And** authority changes later
*   **Then** excluded recipients and protected content cannot enter the dispatch set
*   **And** the later authority change is rechecked before provider effect

#### Scenario: A withdrawn consent or changed recipient denies a queued thank-you
*Acceptance criteria:* BP-BLUEPRINT-0710-FRESH023-AC-002

*   **Given** a thank-you queued under an enabled consented purpose and channel
*   **When** consent is withdrawn or the recipient is changed before effect
*   **Then** stale dispatch is denied
*   **And** contribution amount and purpose are not placed in the message absent separately approved necessity
*   **And** a manual receipt never impersonates provider confirmation

#### Scenario: Only the reviewed merchant binding becomes effective
*Acceptance criteria:* BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-AC-001

*   **Given** one verified leaf merchant configured under its approved fixture
*   **When** the account, environment or leaf is substituted, or revocation is raced before activation
*   **Then** only the reviewed binding becomes effective
*   **And** unresolved effects keep the prior exact merchant identity for reconciliation
*   **And** no provider or banking ownership facts are assumed

#### Scenario: Payment initiation is bound to the exact verified merchant
*Acceptance criteria:* BP-BLUEPRINT-0501-FRESH013-AC-002

*   **Given** an admitted configuration binding a verified merchant owner, account, environment and school
*   **When** the group label, another leaf or account, or a revoked binding is substituted before effect
*   **Then** initiation is denied
*   **And** existing indeterminate effects keep their original merchant identity
*   **And** a staff assignment or network label cannot authorize the merchant binding

---

### US-62.6 — Every tertiary record is predicated by tenant, school and resource

#### Scenario: Correct tenant but another school or resource is denied
*Acceptance criteria:* BP-BLUEPRINT-0502-AC-001

*   **Given** a tertiary record in school B and a caller authorized only for school A in the same tenant
*   **When** the record is queried or mutated
*   **Then** the service-role path explicitly predicates all applicable scopes and denies

---

### US-62.7 — Faculty and department structure as immutable versions

#### Scenario: Faculty drafts are idempotent, versioned and grant nothing
*Acceptance criteria:* BP-TERTIARY-FACULTY-VERSION-AC-001

*   **Given** a valid scoped editor for one school leaf
*   **When** a faculty draft is created and retried after response loss
*   **And** cross-tenant or cross-leaf references, a group-root scope, a stale base or concurrent supersession are attempted
*   **And** the faculty is renamed
*   **Then** one draft with stable identity and version is retained
*   **And** the invalid attempts refuse or return an explicit version conflict
*   **And** an existing published programme reference is not rewritten and the dean gets no access
*   **And** publication remains a separate transition

#### Scenario: Department versions follow the structure model and preserve references
*Acceptance criteria:* BP-TERTIARY-DEPARTMENT-VERSION-AC-001

*   **Given** a flat department model and a parented model
*   **When** a department is created with and without a faculty
*   **And** a cross-school parent, disallowed nesting, cycle, stale parent or conflicting change is attempted
*   **And** the department is moved or renamed
*   **Then** the flat model may omit a faculty and the parented model accepts only its exact same-leaf version
*   **And** invalid attempts refuse before commit
*   **And** retry returns one draft
*   **And** historical programme and appointment references are preserved and a title creates no authority

---

### US-62.8 — Appointments are facts; registration preparation is not registration

#### Scenario: An appointment is a fact that grants nothing and is rechecked
*Acceptance criteria:* BP-TERTIARY-UNIT-APPOINT-AC-001

*   **Given** an eligible staff member with a valid staff-to-leaf assignment and an exact published unit
*   **When** the appointment is recorded, replayed after response loss and replaced concurrently
*   **And** the office ends or expires while stale grant data remains
*   **Then** one versioned fact exists and concurrent replacement returns one ordered version or an explicit conflict
*   **And** wrong school/unit, expired assignment, missing qualification or conflicted authority refuses
*   **And** without a separately issued grant the appointment permits no protected operation
*   **And** a current authorized grantor may independently issue only the exact unit and purpose actions through the separate grant-issue operation
*   **And** office-dependent actions deny after the office ends while unrelated teaching grants and history remain
*   **And** grant narrowing or revocation uses its own authorized operation

#### Scenario: Registration preparation never claims submission, eligibility or a licence
*Acceptance criteria:* BP-PROFESSIONAL-REGISTRATION-PREPARE-AC-001

*   **Given** an approved professional route with an exact regulator checklist
*   **And** an authorized learner or delegated advisor
*   **When** a preparation case is assembled with missing, expired or disputed evidence, another learner's evidence, a stale checklist, a wrong regulator, jurisdiction or route, a substituted learner or school, a revoked delegation, an uploaded certificate or elapsed placement dates
*   **And** the evidence changes before the readiness commit, and the case is retried, edited concurrently, corrected or later invalidated
*   **Then** missing, expired or disputed items stay explicit and another learner's evidence is refused
*   **And** retry returns the same case and concurrent edits return an explicit version conflict
*   **And** a complete permitted case yields only a labelled preparation-readiness result naming the checklist and source versions
*   **And** a wrong regulator, jurisdiction or route, a stale checklist, a substituted learner or school, a revoked delegation or evidence changed before the commit refuses or invalidates the projection
*   **And** unverified evidence, an uploaded certificate or elapsed dates cannot satisfy a required verified item
*   **And** supersession and invalidation keep prior provenance and mark readiness stale; no external registration status changes

---

---

## Test Coverage Map

This map has 95 rows: each of the 19 PRODUCT_SPEC acceptance-criterion entries (ac_map) appears once per graph task D1..D5, exactly matching `features/anchors/BPB-INSTITUTION-MODEL.json`. D1 rows are `SPEC-CASE requirement-trace` (specification task). D2 rows are policy-helper cases, D3 rows are service/domain cases, D4 rows are controller/DTO or surface cases, D5 rows are acceptance cases. "Case status" says whether the named case already exists in the live repository ("existing case") or must be written ("new case, declared file" = added to an already declared spec file; "new case, new file" = the file itself is new and listed under `new_paths`). No test in the live repository was found that fully proves a criterion unless a row says "existing case".

| Scenario | Task | Requirement | AC | Executable anchor | Case status |
|----------|------|-------------|----|-------------------|-------------|
| Approving registration does not approve research, transcript, exams or TVET | D1 | `BP-BLUEPRINT-0493-001` | `BP-BLUEPRINT-0493-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Classification cannot be promoted without matrix evidence | D1 | `BP-BLUEPRINT-0494-001` | `BP-BLUEPRINT-0494-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Changing institution type enables nothing | D1 | `BP-BLUEPRINT-0495-001` | `BP-BLUEPRINT-0495-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| A university is still one school leaf | D1 | `BP-BLUEPRINT-0496-001` | `BP-BLUEPRINT-0496-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Policy follows the subject, not the institution type | D1 | `BP-BLUEPRINT-0497-001` | `BP-BLUEPRINT-0497-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Two accreditors keep two competency vocabularies | D1 | `BP-BLUEPRINT-0498-001` | `BP-BLUEPRINT-0498-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Certification binds to the selected regulator, not a Kenyan default | D1 | `BP-BLUEPRINT-0499-001` | `BP-BLUEPRINT-0499-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Polytechnic programmes outside the example are governed by their own rules | D1 | `BP-BLUEPRINT-0500-001` | `BP-BLUEPRINT-0500-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| A group-root admin without a leaf grant sees only authorized scopes | D1 | `BP-BLUEPRINT-0501-001` | `BP-BLUEPRINT-0501-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Only the still-current staff assignment permits its operation | D1 | `BP-BLUEPRINT-0501-ASSIGNMENT-001` | `BP-BLUEPRINT-0501-ASSIGNMENT-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| The server derives the audience and rechecks authority before dispatch | D1 | `BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-001` | `BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| A withdrawn consent or changed recipient denies a queued thank-you | D1 | `BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-001` | `BP-BLUEPRINT-0710-FRESH023-AC-002` | `SPEC-CASE requirement-trace` | spec trace |
| Only the reviewed merchant binding becomes effective | D1 | `BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-001` | `BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Payment initiation is bound to the exact verified merchant | D1 | `BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-001` | `BP-BLUEPRINT-0501-FRESH013-AC-002` | `SPEC-CASE requirement-trace` | spec trace |
| Correct tenant but another school or resource is denied | D1 | `BP-BLUEPRINT-0502-001` | `BP-BLUEPRINT-0502-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Faculty drafts are idempotent, versioned and grant nothing | D1 | `BP-TERTIARY-FACULTY-VERSION-001` | `BP-TERTIARY-FACULTY-VERSION-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Department versions follow the structure model and preserve references | D1 | `BP-TERTIARY-DEPARTMENT-VERSION-001` | `BP-TERTIARY-DEPARTMENT-VERSION-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| An appointment is a fact that grants nothing and is rechecked | D1 | `BP-TERTIARY-UNIT-APPOINT-001` | `BP-TERTIARY-UNIT-APPOINT-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Registration preparation never claims submission, eligibility or a licence | D1 | `BP-PROFESSIONAL-REGISTRATION-PREPARE-001` | `BP-PROFESSIONAL-REGISTRATION-PREPARE-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Approving registration does not approve research, transcript, exams or TVET | D2 | `BP-BLUEPRINT-0493-001` | `BP-BLUEPRINT-0493-AC-001` | `JEST-CASE backend/src/common/graph-institution-model-policy-helper.spec.ts::graph institution-model policy BP-BLUEPRINT-0493-AC-001: Approving registration does not approve research, transcript, exams or TVET` | new case, new file |
| Classification cannot be promoted without matrix evidence | D2 | `BP-BLUEPRINT-0494-001` | `BP-BLUEPRINT-0494-AC-001` | `JEST-CASE backend/src/common/graph-institution-model-policy-helper.spec.ts::graph institution-model policy BP-BLUEPRINT-0494-AC-001: Classification cannot be promoted without matrix evidence` | new case, new file |
| Changing institution type enables nothing | D2 | `BP-BLUEPRINT-0495-001` | `BP-BLUEPRINT-0495-AC-001` | `JEST-CASE backend/src/common/graph-institution-model-policy-helper.spec.ts::graph institution-model policy BP-BLUEPRINT-0495-AC-001: Changing institution type enables nothing` | new case, new file |
| A university is still one school leaf | D2 | `BP-BLUEPRINT-0496-001` | `BP-BLUEPRINT-0496-AC-001` | `JEST-CASE backend/src/common/graph-institution-model-policy-helper.spec.ts::graph institution-model policy BP-BLUEPRINT-0496-AC-001: A university is still one school leaf` | new case, new file |
| Policy follows the subject, not the institution type | D2 | `BP-BLUEPRINT-0497-001` | `BP-BLUEPRINT-0497-AC-001` | `JEST-CASE backend/src/common/graph-institution-model-policy-helper.spec.ts::graph institution-model policy BP-BLUEPRINT-0497-AC-001: Policy follows the subject, not the institution type` | new case, new file |
| Two accreditors keep two competency vocabularies | D2 | `BP-BLUEPRINT-0498-001` | `BP-BLUEPRINT-0498-AC-001` | `JEST-CASE backend/src/common/graph-institution-model-policy-helper.spec.ts::graph institution-model policy BP-BLUEPRINT-0498-AC-001: Two accreditors keep two competency vocabularies` | new case, new file |
| Certification binds to the selected regulator, not a Kenyan default | D2 | `BP-BLUEPRINT-0499-001` | `BP-BLUEPRINT-0499-AC-001` | `JEST-CASE backend/src/common/graph-institution-model-policy-helper.spec.ts::graph institution-model policy BP-BLUEPRINT-0499-AC-001: Certification binds to the selected regulator, not a Kenyan default` | new case, new file |
| Polytechnic programmes outside the example are governed by their own rules | D2 | `BP-BLUEPRINT-0500-001` | `BP-BLUEPRINT-0500-AC-001` | `JEST-CASE backend/src/common/graph-institution-model-policy-helper.spec.ts::graph institution-model policy BP-BLUEPRINT-0500-AC-001: Polytechnic programmes outside the example are governed by their own rules` | new case, new file |
| A group-root admin without a leaf grant sees only authorized scopes | D2 | `BP-BLUEPRINT-0501-001` | `BP-BLUEPRINT-0501-AC-001` | `JEST-CASE backend/src/common/graph-institution-model-policy-helper.spec.ts::graph institution-model policy BP-BLUEPRINT-0501-AC-001: A group-root admin without a leaf grant sees only authorized scopes` | new case, new file |
| Only the still-current staff assignment permits its operation | D2 | `BP-BLUEPRINT-0501-ASSIGNMENT-001` | `BP-BLUEPRINT-0501-ASSIGNMENT-AC-001` | `JEST-CASE backend/src/common/graph-institution-model-policy-helper.spec.ts::graph institution-model policy BP-BLUEPRINT-0501-ASSIGNMENT-AC-001: Only the still-current staff assignment permits its operation` | new case, new file |
| The server derives the audience and rechecks authority before dispatch | D2 | `BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-001` | `BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-AC-001` | `JEST-CASE backend/src/common/graph-institution-model-policy-helper.spec.ts::graph institution-model policy BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-AC-001: The server derives the audience and rechecks authority before dispatch` | new case, new file |
| A withdrawn consent or changed recipient denies a queued thank-you | D2 | `BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-001` | `BP-BLUEPRINT-0710-FRESH023-AC-002` | `JEST-CASE backend/src/common/graph-institution-model-policy-helper.spec.ts::graph institution-model policy BP-BLUEPRINT-0710-FRESH023-AC-002: A withdrawn consent or changed recipient denies a queued thank-you` | new case, new file |
| Only the reviewed merchant binding becomes effective | D2 | `BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-001` | `BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-AC-001` | `JEST-CASE backend/src/common/graph-institution-model-policy-helper.spec.ts::graph institution-model policy BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-AC-001: Only the reviewed merchant binding becomes effective` | new case, new file |
| Payment initiation is bound to the exact verified merchant | D2 | `BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-001` | `BP-BLUEPRINT-0501-FRESH013-AC-002` | `JEST-CASE backend/src/common/graph-institution-model-policy-helper.spec.ts::graph institution-model policy BP-BLUEPRINT-0501-FRESH013-AC-002: Payment initiation is bound to the exact verified merchant` | new case, new file |
| Correct tenant but another school or resource is denied | D2 | `BP-BLUEPRINT-0502-001` | `BP-BLUEPRINT-0502-AC-001` | `JEST-CASE backend/src/common/graph-institution-model-policy-helper.spec.ts::graph institution-model policy BP-BLUEPRINT-0502-AC-001: Correct tenant but another school or resource is denied` | new case, new file |
| Faculty drafts are idempotent, versioned and grant nothing | D2 | `BP-TERTIARY-FACULTY-VERSION-001` | `BP-TERTIARY-FACULTY-VERSION-AC-001` | `JEST-CASE backend/src/common/graph-institution-model-policy-helper.spec.ts::graph institution-model policy BP-TERTIARY-FACULTY-VERSION-AC-001: Faculty drafts are idempotent, versioned and grant nothing` | new case, new file |
| Department versions follow the structure model and preserve references | D2 | `BP-TERTIARY-DEPARTMENT-VERSION-001` | `BP-TERTIARY-DEPARTMENT-VERSION-AC-001` | `JEST-CASE backend/src/common/graph-institution-model-policy-helper.spec.ts::graph institution-model policy BP-TERTIARY-DEPARTMENT-VERSION-AC-001: Department versions follow the structure model and preserve references` | new case, new file |
| An appointment is a fact that grants nothing and is rechecked | D2 | `BP-TERTIARY-UNIT-APPOINT-001` | `BP-TERTIARY-UNIT-APPOINT-AC-001` | `JEST-CASE backend/src/common/graph-institution-model-policy-helper.spec.ts::graph institution-model policy BP-TERTIARY-UNIT-APPOINT-AC-001: An appointment is a fact that grants nothing and is rechecked` | new case, new file |
| Registration preparation never claims submission, eligibility or a licence | D2 | `BP-PROFESSIONAL-REGISTRATION-PREPARE-001` | `BP-PROFESSIONAL-REGISTRATION-PREPARE-AC-001` | `JEST-CASE backend/src/common/graph-institution-model-policy-helper.spec.ts::graph institution-model policy BP-PROFESSIONAL-REGISTRATION-PREPARE-AC-001: Registration preparation never claims submission, eligibility or a licence` | new case, new file |
| Approving registration does not approve research, transcript, exams or TVET | D3 | `BP-BLUEPRINT-0493-001` | `BP-BLUEPRINT-0493-AC-001` | `JEST-CASE backend/src/organization/organization-config.service.spec.ts::BP-BLUEPRINT-0493-001 BP-BLUEPRINT-0493-AC-001: Approving registration does not approve research, transcript, exams or TVET` | new case, declared file |
| Classification cannot be promoted without matrix evidence | D3 | `BP-BLUEPRINT-0494-001` | `BP-BLUEPRINT-0494-AC-001` | `JEST-CASE backend/src/organization/organization-config.service.spec.ts::BP-BLUEPRINT-0494-001 BP-BLUEPRINT-0494-AC-001: Classification cannot be promoted without matrix evidence` | new case, declared file |
| Changing institution type enables nothing | D3 | `BP-BLUEPRINT-0495-001` | `BP-BLUEPRINT-0495-AC-001` | `JEST-CASE backend/src/institution/institution.service.spec.ts::BP-BLUEPRINT-0495-001 BP-BLUEPRINT-0495-AC-001: Changing institution type enables nothing` | new case, declared file |
| A university is still one school leaf | D3 | `BP-BLUEPRINT-0496-001` | `BP-BLUEPRINT-0496-AC-001` | `JEST-CASE backend/src/organization/organization-school-write.service.spec.ts::BP-BLUEPRINT-0496-001 BP-BLUEPRINT-0496-AC-001: A university is still one school leaf` | new case, declared file |
| Policy follows the subject, not the institution type | D3 | `BP-BLUEPRINT-0497-001` | `BP-BLUEPRINT-0497-AC-001` | `JEST-CASE backend/src/institution/services/institution-scope-edge-cases.spec.ts::BP-BLUEPRINT-0497-001 BP-BLUEPRINT-0497-AC-001: Policy follows the subject, not the institution type` | new case, declared file |
| Two accreditors keep two competency vocabularies | D3 | `BP-BLUEPRINT-0498-001` | `BP-BLUEPRINT-0498-AC-001` | `JEST-CASE backend/src/tvet/tvet.service.spec.ts::BP-BLUEPRINT-0498-001 BP-BLUEPRINT-0498-AC-001: Two accreditors keep two competency vocabularies` | new case, declared file |
| Certification binds to the selected regulator, not a Kenyan default | D3 | `BP-BLUEPRINT-0499-001` | `BP-BLUEPRINT-0499-AC-001` | `JEST-CASE backend/src/tvet/tvet-edge-contracts.spec.ts::BP-BLUEPRINT-0499-001 BP-BLUEPRINT-0499-AC-001: Certification binds to the selected regulator, not a Kenyan default` | new case, declared file |
| Polytechnic programmes outside the example are governed by their own rules | D3 | `BP-BLUEPRINT-0500-001` | `BP-BLUEPRINT-0500-AC-001` | `JEST-CASE backend/src/university/university-write.service.spec.ts::BP-BLUEPRINT-0500-001 BP-BLUEPRINT-0500-AC-001: Polytechnic programmes outside the example are governed by their own rules` | new case, declared file |
| A group-root admin without a leaf grant sees only authorized scopes | D3 | `BP-BLUEPRINT-0501-001` | `BP-BLUEPRINT-0501-AC-001` | `JEST-CASE backend/src/organization/organization-detail.service.spec.ts::BP-BLUEPRINT-0501-001 BP-BLUEPRINT-0501-AC-001: A group-root admin without a leaf grant sees only authorized scopes` | new case, declared file |
| Only the still-current staff assignment permits its operation | D3 | `BP-BLUEPRINT-0501-ASSIGNMENT-001` | `BP-BLUEPRINT-0501-ASSIGNMENT-AC-001` | `JEST-CASE backend/src/organization/organization-transfer-write.service.spec.ts::BP-BLUEPRINT-0501-ASSIGNMENT-001 BP-BLUEPRINT-0501-ASSIGNMENT-AC-001: Only the still-current staff assignment permits its operation` | new case, declared file |
| The server derives the audience and rechecks authority before dispatch | D3 | `BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-001` | `BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-AC-001` | `JEST-CASE backend/src/organization/organization-communication-audience.spec.ts::BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-001 BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-AC-001: The server derives the audience and rechecks authority before dispatch` | new case, new file |
| A withdrawn consent or changed recipient denies a queued thank-you | D3 | `BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-001` | `BP-BLUEPRINT-0710-FRESH023-AC-002` | `JEST-CASE backend/src/organization/organization-communication-audience.spec.ts::BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-001 BP-BLUEPRINT-0710-FRESH023-AC-002: A withdrawn consent or changed recipient denies a queued thank-you` | new case, new file |
| Only the reviewed merchant binding becomes effective | D3 | `BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-001` | `BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-AC-001` | `JEST-CASE backend/src/organization/organization-merchant-binding.service.spec.ts::BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-001 BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-AC-001: Only the reviewed merchant binding becomes effective` | new case, new file |
| Payment initiation is bound to the exact verified merchant | D3 | `BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-001` | `BP-BLUEPRINT-0501-FRESH013-AC-002` | `JEST-CASE backend/src/organization/organization-merchant-binding.service.spec.ts::BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-001 BP-BLUEPRINT-0501-FRESH013-AC-002: Payment initiation is bound to the exact verified merchant` | new case, new file |
| Correct tenant but another school or resource is denied | D3 | `BP-BLUEPRINT-0502-001` | `BP-BLUEPRINT-0502-AC-001` | `JEST-CASE backend/src/university/university.service.spec.ts::BP-BLUEPRINT-0502-001 BP-BLUEPRINT-0502-AC-001: Correct tenant but another school or resource is denied` | new case, declared file |
| Faculty drafts are idempotent, versioned and grant nothing | D3 | `BP-TERTIARY-FACULTY-VERSION-001` | `BP-TERTIARY-FACULTY-VERSION-AC-001` | `JEST-CASE backend/src/university/university-structure-pages.service.spec.ts::BP-TERTIARY-FACULTY-VERSION-001 BP-TERTIARY-FACULTY-VERSION-AC-001: Faculty drafts are idempotent, versioned and grant nothing` | new case, declared file |
| Department versions follow the structure model and preserve references | D3 | `BP-TERTIARY-DEPARTMENT-VERSION-001` | `BP-TERTIARY-DEPARTMENT-VERSION-AC-001` | `JEST-CASE backend/src/university/university-department-delete-race.spec.ts::BP-TERTIARY-DEPARTMENT-VERSION-001 BP-TERTIARY-DEPARTMENT-VERSION-AC-001: Department versions follow the structure model and preserve references` | new case, declared file |
| An appointment is a fact that grants nothing and is rechecked | D3 | `BP-TERTIARY-UNIT-APPOINT-001` | `BP-TERTIARY-UNIT-APPOINT-AC-001` | `JEST-CASE backend/src/university/university-chair-program-coordinator.w010.spec.ts::BP-TERTIARY-UNIT-APPOINT-001 BP-TERTIARY-UNIT-APPOINT-AC-001: An appointment is a fact that grants nothing and is rechecked` | new case, declared file |
| Registration preparation never claims submission, eligibility or a licence | D3 | `BP-PROFESSIONAL-REGISTRATION-PREPARE-001` | `BP-PROFESSIONAL-REGISTRATION-PREPARE-AC-001` | `JEST-CASE backend/src/university/university-professional-registration.service.spec.ts::BP-PROFESSIONAL-REGISTRATION-PREPARE-001 BP-PROFESSIONAL-REGISTRATION-PREPARE-AC-001: Registration preparation never claims submission, eligibility or a licence` | new case, new file |
| Approving registration does not approve research, transcript, exams or TVET | D4 | `BP-BLUEPRINT-0493-001` | `BP-BLUEPRINT-0493-AC-001` | `JEST-CASE backend/src/organization/organization-config.controller.spec.ts::BP-BLUEPRINT-0493-001 BP-BLUEPRINT-0493-AC-001: Approving registration does not approve research, transcript, exams or TVET` | new case, declared file |
| Classification cannot be promoted without matrix evidence | D4 | `BP-BLUEPRINT-0494-001` | `BP-BLUEPRINT-0494-AC-001` | `JEST-CASE backend/src/organization/organization-config.controller.spec.ts::BP-BLUEPRINT-0494-001 BP-BLUEPRINT-0494-AC-001: Classification cannot be promoted without matrix evidence` | new case, declared file |
| Changing institution type enables nothing | D4 | `BP-BLUEPRINT-0495-001` | `BP-BLUEPRINT-0495-AC-001` | `JEST-CASE backend/src/institution/portal-route-role-alignment.spec.ts::BP-BLUEPRINT-0495-001 BP-BLUEPRINT-0495-AC-001: Changing institution type enables nothing` | new case, declared file |
| A university is still one school leaf | D4 | `BP-BLUEPRINT-0496-001` | `BP-BLUEPRINT-0496-AC-001` | `JEST-CASE backend/src/organization/organization-school.controller.spec.ts::BP-BLUEPRINT-0496-001 BP-BLUEPRINT-0496-AC-001: A university is still one school leaf` | new case, declared file |
| Policy follows the subject, not the institution type | D4 | `BP-BLUEPRINT-0497-001` | `BP-BLUEPRINT-0497-AC-001` | `JEST-CASE backend/src/institution/institution.controller.spec.ts::BP-BLUEPRINT-0497-001 BP-BLUEPRINT-0497-AC-001: Policy follows the subject, not the institution type` | new case, declared file |
| Two accreditors keep two competency vocabularies | D4 | `BP-BLUEPRINT-0498-001` | `BP-BLUEPRINT-0498-AC-001` | `VITEST-CASE apps/portal/src/pages/tvet/CompetencyUnits.test.tsx::CompetencyUnits BP-BLUEPRINT-0498-AC-001: Two accreditors keep two competency vocabularies` | new case, new file |
| Certification binds to the selected regulator, not a Kenyan default | D4 | `BP-BLUEPRINT-0499-001` | `BP-BLUEPRINT-0499-AC-001` | `VITEST-CASE apps/portal/src/pages/tvet/CompetencyAssessments.test.tsx::CompetencyAssessments BP-BLUEPRINT-0499-AC-001: Certification binds to the selected regulator, not a Kenyan default` | new case, new file |
| Polytechnic programmes outside the example are governed by their own rules | D4 | `BP-BLUEPRINT-0500-001` | `BP-BLUEPRINT-0500-AC-001` | `VITEST-CASE apps/portal/src/pages/university/department-chair/CourseOverviewTab.test.tsx::CourseOverviewTab BP-BLUEPRINT-0500-AC-001: Polytechnic programmes outside the example are governed by their own rules` | new case, new file |
| A group-root admin without a leaf grant sees only authorized scopes | D4 | `BP-BLUEPRINT-0501-001` | `BP-BLUEPRINT-0501-AC-001` | `JEST-CASE backend/src/organization/organization-detail.controller.spec.ts::BP-BLUEPRINT-0501-001 BP-BLUEPRINT-0501-AC-001: A group-root admin without a leaf grant sees only authorized scopes` | new case, declared file |
| Only the still-current staff assignment permits its operation | D4 | `BP-BLUEPRINT-0501-ASSIGNMENT-001` | `BP-BLUEPRINT-0501-ASSIGNMENT-AC-001` | `JEST-CASE backend/src/organization/organization.controller.spec.ts::BP-BLUEPRINT-0501-ASSIGNMENT-001 BP-BLUEPRINT-0501-ASSIGNMENT-AC-001: Only the still-current staff assignment permits its operation` | new case, declared file |
| The server derives the audience and rechecks authority before dispatch | D4 | `BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-001` | `BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-AC-001` | `JEST-CASE backend/src/organization/organization-communication-audience.controller.spec.ts::BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-001 BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-AC-001: The server derives the audience and rechecks authority before dispatch` | new case, new file |
| A withdrawn consent or changed recipient denies a queued thank-you | D4 | `BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-001` | `BP-BLUEPRINT-0710-FRESH023-AC-002` | `JEST-CASE backend/src/organization/organization-communication-audience.controller.spec.ts::BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-001 BP-BLUEPRINT-0710-FRESH023-AC-002: A withdrawn consent or changed recipient denies a queued thank-you` | new case, new file |
| Only the reviewed merchant binding becomes effective | D4 | `BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-001` | `BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-AC-001` | `JEST-CASE backend/src/organization/organization-merchant-binding.controller.spec.ts::BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-001 BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-AC-001: Only the reviewed merchant binding becomes effective` | new case, new file |
| Payment initiation is bound to the exact verified merchant | D4 | `BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-001` | `BP-BLUEPRINT-0501-FRESH013-AC-002` | `JEST-CASE backend/src/organization/organization-merchant-binding.controller.spec.ts::BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-001 BP-BLUEPRINT-0501-FRESH013-AC-002: Payment initiation is bound to the exact verified merchant` | new case, new file |
| Correct tenant but another school or resource is denied | D4 | `BP-BLUEPRINT-0502-001` | `BP-BLUEPRINT-0502-AC-001` | `JEST-CASE backend/src/university/university.controller.spec.ts::BP-BLUEPRINT-0502-001 BP-BLUEPRINT-0502-AC-001: Correct tenant but another school or resource is denied` | new case, declared file |
| Faculty drafts are idempotent, versioned and grant nothing | D4 | `BP-TERTIARY-FACULTY-VERSION-001` | `BP-TERTIARY-FACULTY-VERSION-AC-001` | `JEST-CASE backend/src/university/dto/faculty.dto.spec.ts::BP-TERTIARY-FACULTY-VERSION-001 BP-TERTIARY-FACULTY-VERSION-AC-001: Faculty drafts are idempotent, versioned and grant nothing` | new case, declared file |
| Department versions follow the structure model and preserve references | D4 | `BP-TERTIARY-DEPARTMENT-VERSION-001` | `BP-TERTIARY-DEPARTMENT-VERSION-AC-001` | `JEST-CASE backend/src/university/university.controller.spec.ts::BP-TERTIARY-DEPARTMENT-VERSION-001 BP-TERTIARY-DEPARTMENT-VERSION-AC-001: Department versions follow the structure model and preserve references` | new case, declared file |
| An appointment is a fact that grants nothing and is rechecked | D4 | `BP-TERTIARY-UNIT-APPOINT-001` | `BP-TERTIARY-UNIT-APPOINT-AC-001` | `VITEST-CASE apps/portal/src/pages/university/department-chair/StaffAllocationTab.test.tsx::StaffAllocationTab BP-TERTIARY-UNIT-APPOINT-AC-001: An appointment is a fact that grants nothing and is rechecked` | new case, new file |
| Registration preparation never claims submission, eligibility or a licence | D4 | `BP-PROFESSIONAL-REGISTRATION-PREPARE-001` | `BP-PROFESSIONAL-REGISTRATION-PREPARE-AC-001` | `JEST-CASE backend/src/university/university-professional-registration.controller.spec.ts::BP-PROFESSIONAL-REGISTRATION-PREPARE-001 BP-PROFESSIONAL-REGISTRATION-PREPARE-AC-001: Registration preparation never claims submission, eligibility or a licence` | new case, new file |
| Approving registration does not approve research, transcript, exams or TVET | D5 | `BP-BLUEPRINT-0493-001` | `BP-BLUEPRINT-0493-AC-001` | `JEST-CASE backend/src/common/graph-institution-model-acceptance.spec.ts::graph institution-model acceptance BP-BLUEPRINT-0493-AC-001: Approving registration does not approve research, transcript, exams or TVET` | new case, new file |
| Classification cannot be promoted without matrix evidence | D5 | `BP-BLUEPRINT-0494-001` | `BP-BLUEPRINT-0494-AC-001` | `JEST-CASE backend/src/common/graph-institution-model-acceptance.spec.ts::graph institution-model acceptance BP-BLUEPRINT-0494-AC-001: Classification cannot be promoted without matrix evidence` | new case, new file |
| Changing institution type enables nothing | D5 | `BP-BLUEPRINT-0495-001` | `BP-BLUEPRINT-0495-AC-001` | `JEST-CASE backend/src/common/graph-institution-model-acceptance.spec.ts::graph institution-model acceptance BP-BLUEPRINT-0495-AC-001: Changing institution type enables nothing` | new case, new file |
| A university is still one school leaf | D5 | `BP-BLUEPRINT-0496-001` | `BP-BLUEPRINT-0496-AC-001` | `JEST-CASE backend/src/common/graph-institution-model-acceptance.spec.ts::graph institution-model acceptance BP-BLUEPRINT-0496-AC-001: A university is still one school leaf` | new case, new file |
| Policy follows the subject, not the institution type | D5 | `BP-BLUEPRINT-0497-001` | `BP-BLUEPRINT-0497-AC-001` | `JEST-CASE backend/src/common/graph-institution-model-acceptance.spec.ts::graph institution-model acceptance BP-BLUEPRINT-0497-AC-001: Policy follows the subject, not the institution type` | new case, new file |
| Two accreditors keep two competency vocabularies | D5 | `BP-BLUEPRINT-0498-001` | `BP-BLUEPRINT-0498-AC-001` | `JEST-CASE backend/src/common/graph-institution-model-acceptance.spec.ts::graph institution-model acceptance BP-BLUEPRINT-0498-AC-001: Two accreditors keep two competency vocabularies` | new case, new file |
| Certification binds to the selected regulator, not a Kenyan default | D5 | `BP-BLUEPRINT-0499-001` | `BP-BLUEPRINT-0499-AC-001` | `JEST-CASE backend/src/common/graph-institution-model-acceptance.spec.ts::graph institution-model acceptance BP-BLUEPRINT-0499-AC-001: Certification binds to the selected regulator, not a Kenyan default` | new case, new file |
| Polytechnic programmes outside the example are governed by their own rules | D5 | `BP-BLUEPRINT-0500-001` | `BP-BLUEPRINT-0500-AC-001` | `JEST-CASE backend/src/common/graph-institution-model-acceptance.spec.ts::graph institution-model acceptance BP-BLUEPRINT-0500-AC-001: Polytechnic programmes outside the example are governed by their own rules` | new case, new file |
| A group-root admin without a leaf grant sees only authorized scopes | D5 | `BP-BLUEPRINT-0501-001` | `BP-BLUEPRINT-0501-AC-001` | `JEST-CASE backend/src/common/graph-institution-model-acceptance.spec.ts::graph institution-model acceptance BP-BLUEPRINT-0501-AC-001: A group-root admin without a leaf grant sees only authorized scopes` | new case, new file |
| Only the still-current staff assignment permits its operation | D5 | `BP-BLUEPRINT-0501-ASSIGNMENT-001` | `BP-BLUEPRINT-0501-ASSIGNMENT-AC-001` | `JEST-CASE backend/src/common/graph-institution-model-acceptance.spec.ts::graph institution-model acceptance BP-BLUEPRINT-0501-ASSIGNMENT-AC-001: Only the still-current staff assignment permits its operation` | new case, new file |
| The server derives the audience and rechecks authority before dispatch | D5 | `BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-001` | `BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-AC-001` | `JEST-CASE backend/src/common/graph-institution-model-acceptance.spec.ts::graph institution-model acceptance BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-AC-001: The server derives the audience and rechecks authority before dispatch` | new case, new file |
| A withdrawn consent or changed recipient denies a queued thank-you | D5 | `BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-001` | `BP-BLUEPRINT-0710-FRESH023-AC-002` | `JEST-CASE backend/src/common/graph-institution-model-acceptance.spec.ts::graph institution-model acceptance BP-BLUEPRINT-0710-FRESH023-AC-002: A withdrawn consent or changed recipient denies a queued thank-you` | new case, new file |
| Only the reviewed merchant binding becomes effective | D5 | `BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-001` | `BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-AC-001` | `JEST-CASE backend/src/common/graph-institution-model-acceptance.spec.ts::graph institution-model acceptance BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-AC-001: Only the reviewed merchant binding becomes effective` | new case, new file |
| Payment initiation is bound to the exact verified merchant | D5 | `BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-001` | `BP-BLUEPRINT-0501-FRESH013-AC-002` | `JEST-CASE backend/src/common/graph-institution-model-acceptance.spec.ts::graph institution-model acceptance BP-BLUEPRINT-0501-FRESH013-AC-002: Payment initiation is bound to the exact verified merchant` | new case, new file |
| Correct tenant but another school or resource is denied | D5 | `BP-BLUEPRINT-0502-001` | `BP-BLUEPRINT-0502-AC-001` | `JEST-CASE backend/src/common/graph-institution-model-acceptance.spec.ts::graph institution-model acceptance BP-BLUEPRINT-0502-AC-001: Correct tenant but another school or resource is denied` | new case, new file |
| Faculty drafts are idempotent, versioned and grant nothing | D5 | `BP-TERTIARY-FACULTY-VERSION-001` | `BP-TERTIARY-FACULTY-VERSION-AC-001` | `JEST-CASE backend/src/common/graph-institution-model-acceptance.spec.ts::graph institution-model acceptance BP-TERTIARY-FACULTY-VERSION-AC-001: Faculty drafts are idempotent, versioned and grant nothing` | new case, new file |
| Department versions follow the structure model and preserve references | D5 | `BP-TERTIARY-DEPARTMENT-VERSION-001` | `BP-TERTIARY-DEPARTMENT-VERSION-AC-001` | `JEST-CASE backend/src/common/graph-institution-model-acceptance.spec.ts::graph institution-model acceptance BP-TERTIARY-DEPARTMENT-VERSION-AC-001: Department versions follow the structure model and preserve references` | new case, new file |
| An appointment is a fact that grants nothing and is rechecked | D5 | `BP-TERTIARY-UNIT-APPOINT-001` | `BP-TERTIARY-UNIT-APPOINT-AC-001` | `JEST-CASE backend/src/common/graph-institution-model-acceptance.spec.ts::graph institution-model acceptance BP-TERTIARY-UNIT-APPOINT-AC-001: An appointment is a fact that grants nothing and is rechecked` | new case, new file |
| Registration preparation never claims submission, eligibility or a licence | D5 | `BP-PROFESSIONAL-REGISTRATION-PREPARE-001` | `BP-PROFESSIONAL-REGISTRATION-PREPARE-AC-001` | `JEST-CASE backend/src/common/graph-institution-model-acceptance.spec.ts::graph institution-model acceptance BP-PROFESSIONAL-REGISTRATION-PREPARE-AC-001: Registration preparation never claims submission, eligibility or a licence` | new case, new file |

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement Feature 62 (BPB-INSTITUTION-MODEL) from @features/feature-62-institution-model.md on branch `feature/62-institution-model`.

Scope: D2 policy helpers (taxonomy-never-enables rule, leaf pairing invariant, office-fact recheck, merchant binding verification, registration readiness rule), D3 services in organization, university, tvet and institution, D4 controllers/DTOs and portal pages, D5 acceptance. Do not introduce an authorization type, a default regulator or any example value as a fallback. Preserve ADR-006 pairing.

Map every Gherkin scenario in the Test Coverage Map to its anchor in features/anchors/BPB-INSTITUTION-MODEL.json; a case marked "new" is written in the named declared file (or the listed new path) with exactly the anchor case name.
Order: migrations and Prisma schema -> DTOs and policy helpers (D2) -> services (D3) -> controllers, portal and native surfaces (D4) -> acceptance cases (D5).
Run the canonical backend verification (docker info first, then `node scripts/canonical-backend-verification.mjs run` and `check`), regenerate backend/openapi.json plus the TypeScript and Dart projections through the pinned scripts, and update the living reference docs named in this file.
Do not implement behavior that is not in this spec. A disabled row must have no reachable success path in the active release profile.
```

**Reference updates for this feature:** `docs/architecture/ADR/ADR-006-SCHOOL-AUTHORIZATION-SCOPE.md` (implementation notes only; do not change the decision), `docs/architecture/RBAC.md`, `docs/architecture/ROUTE_CLASSIFICATION.md`, `backend/openapi.json` and generated clients.

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-INSTITUTION-MODEL.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPB-INSTITUTION-MODEL`: `backend/src/organization/organization-communication-audience.helper.ts`, `backend/src/organization/organization-merchant-binding.service.ts`, `backend/src/university/university-professional-registration.service.ts`, `backend/src/organization/institution-model.controller.ts`, `backend/src/organization/institution-model.helper.ts`, `backend/src/organization/dto/institution-model.dto.ts`
- `PRODUCT-D4-BPB-INSTITUTION-MODEL`: `backend/src/organization/organization-communication-audience.controller.ts`, `backend/src/organization/organization-merchant-binding.controller.ts`, `backend/src/university/university-professional-registration.controller.ts`

---

## Definition of Done

- [ ] every anchor in the Test Coverage Map implemented and passing in its canonical check (`CANONICAL-SPECIFICATION-V1` for D1, `CANONICAL-BACKEND-V1` or the surface recipe for D2-D5)
- [ ] migrations applied and reversible; Prisma schema, `backend/openapi.json` and generated TypeScript/Dart clients regenerated through the pinned scripts and the whole diff reviewed
- [ ] isolation / authorization negative tests pass (cross-tenant, cross-school, cross-resource, stale-grant, group-root-without-leaf)
- [ ] UX states (loading, empty, error, offline/online-only, denied) and accessibility verified on the surfaces this feature touches; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated and no surface claims a row the active profile has not enabled
- [ ] exhaustive route probe: after a taxonomy change no new route becomes reachable
- [ ] pre-flight orphan report for organization/schools pairing is clean before constraints are added
- [ ] search-and-assert test: no example regulator, duration, threshold or grade scale is used as a fallback
- [ ] ending an office appointment denies the office-dependent action on the next request

---

## Out of Scope

- Counting institution types and countries for full-platform completion: [Feature 61 — Full-Platform Coverage Honesty](feature-61-full-platform-coverage.md).
- Tertiary registration, add/drop, waitlist, exams, transcripts and research workflows: their own `BP-TERTIARY-*`, `BP-TRANSCRIPT-001`, `BP-RESEARCH-001` features.
- TVET competency assessment and industry attachment workflows beyond the versioned authority rules: `BP-TVET-COMPETENCY-001` feature.
- Provider dispatch of communications and payment initiation: communications and finance features.
- Grant issue, narrow and revoke operations: `BP-GRANT-*` features (this feature only requires the office-fact recheck).
- Regulator submission, licence verification and external registration status: not specified; never claimed.
- Pre-primary, primary, junior-secondary and secondary level-specific pedagogy modules in `backend/src/institution` beyond the profile gate.

---

## Release Status

| Row | State |
|-----|-------|
| `BP-BLUEPRINT-0496-001` (leaf representation) | The leaf pairing is the provisioning invariant that list A row 1 (`BP-TENANT-PROVISION-001`: tenant, group root, leaf school) relies on; `0496-001` itself is a control prerequisite, not a separately enabled operation. Nothing else here is enabled. |
| All other rows in this feature (`0493-0495`, `0497-0502`, `0501-*`, `BP-TERTIARY-*`, `BP-PROFESSIONAL-REGISTRATION-PREPARE-001`) | Not in list A, B or C of `FIRST_SCHOOL_PORTAL_V1` (primary/secondary day school only; college, polytechnic, TVET and university out). Disabled; routes absent or denied. |
| Waiting on owner decisions | Canonical type list and topology (LB-04, LB-06-F07), regulators and accreditors (LB-04-FACTS, LB-08), consent model for communications (LB-08), merchant ownership facts (OWNER-PROVIDER-001). |
| Post-launch | University and TVET profiles after Feature 61 census and per-family evidence; network features after multi-school profiles. |

**Activation blockers from the register (generated).** 17 of the 17 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer for this feature:

**1. Specification integrity** - evidence that this spec is the correct, current, complete-enough expression of the intended outcome, and what would prove it wrong.

- The 17 requirements (19 ACs) trace to BLUEPRINT.md tertiary/TVET/polytechnic/network candidates and to ADR-006 (accepted 2026-09-04) which settles the leaf model the Blueprint described two ways; the atomic `BP-TERTIARY-*` and registration rows each have their own owner and AC.
- Live schema and code were read: `schools.organization_id` unique leaf pairing exists, `schools.type` defaults to `k12`, university routes are role-title based (`DEAN_ROLES`, `DVC_ROLES`), TVET competency composition is hard-coded, KCPE/KCSE routes are Kenyan-specific; each is mapped to a clause.
- The release profile limits V1 to one primary/secondary day school, so only the leaf pairing is relied on in release 1; everything else is honestly disabled.

*Falsifiers (any of these returns the work to the earliest affected phase and repairs the clause before code is made green):*

- A university customer needs several operational units under one campus that ADR-006 cannot represent as leaves.
- Regulators in a target country require institution types that do not fit the proposed taxonomy versioning.
- The owner decides group roots must hold operational authority (contradicting ADR-006).
- A search finds a decision path that still reads `organizations.type` or a role label as authority.

**2. Implementation conformance** - requirement -> AC -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control:

| Requirement | AC | Decision | Implementation boundary | Independent evidence | Production signal | Recovery control |
|---|---|---|---|---|---|---|
| `BP-BLUEPRINT-0493-001` | `BP-BLUEPRINT-0493-AC-001` | DECISION::BP-BLUEPRINT-0493-001 | PRODUCT-D2..D5-BPB-INSTITUTION-MODEL | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | institution_policy_missing, leaf_scope_denied and cross_school_projection_denied | Disable only operations lacking the exact policy, retain institution/assignment history and correct profile mappings without rewriting authority topology. |
| `BP-BLUEPRINT-0494-001` | `BP-BLUEPRINT-0494-AC-001` | DECISION::BP-BLUEPRINT-0494-001 | PRODUCT-D2..D5-BPB-INSTITUTION-MODEL | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | institution_policy_missing, leaf_scope_denied and cross_school_projection_denied | Disable only operations lacking the exact policy, retain institution/assignment history and correct profile mappings without rewriting authority topology. |
| `BP-BLUEPRINT-0495-001` | `BP-BLUEPRINT-0495-AC-001` | DECISION::BP-BLUEPRINT-0495-001 | PRODUCT-D2..D5-BPB-INSTITUTION-MODEL | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | institution_policy_missing, leaf_scope_denied and cross_school_projection_denied | Disable only operations lacking the exact policy, retain institution/assignment history and correct profile mappings without rewriting authority topology. |
| `BP-BLUEPRINT-0496-001` | `BP-BLUEPRINT-0496-AC-001` | DECISION::BP-BLUEPRINT-0496-001 | PRODUCT-D2..D5-BPB-INSTITUTION-MODEL | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | institution_policy_missing, leaf_scope_denied and cross_school_projection_denied | Disable only operations lacking the exact policy, retain institution/assignment history and correct profile mappings without rewriting authority topology. |
| `BP-BLUEPRINT-0497-001` | `BP-BLUEPRINT-0497-AC-001` | DECISION::BP-BLUEPRINT-0497-001 | PRODUCT-D2..D5-BPB-INSTITUTION-MODEL | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | institution_policy_missing, leaf_scope_denied and cross_school_projection_denied | Disable only operations lacking the exact policy, retain institution/assignment history and correct profile mappings without rewriting authority topology. |
| `BP-BLUEPRINT-0498-001` | `BP-BLUEPRINT-0498-AC-001` | DECISION::BP-BLUEPRINT-0498-001 | PRODUCT-D2..D5-BPB-INSTITUTION-MODEL | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | institution_policy_missing, leaf_scope_denied and cross_school_projection_denied | Disable only operations lacking the exact policy, retain institution/assignment history and correct profile mappings without rewriting authority topology. |
| `BP-BLUEPRINT-0499-001` | `BP-BLUEPRINT-0499-AC-001` | DECISION::BP-BLUEPRINT-0499-001 | PRODUCT-D2..D5-BPB-INSTITUTION-MODEL | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | institution_policy_missing, leaf_scope_denied and cross_school_projection_denied | Disable only operations lacking the exact policy, retain institution/assignment history and correct profile mappings without rewriting authority topology. |
| `BP-BLUEPRINT-0500-001` | `BP-BLUEPRINT-0500-AC-001` | DECISION::BP-BLUEPRINT-0500-001 | PRODUCT-D2..D5-BPB-INSTITUTION-MODEL | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | institution_policy_missing, leaf_scope_denied and cross_school_projection_denied | Disable only operations lacking the exact policy, retain institution/assignment history and correct profile mappings without rewriting authority topology. |
| `BP-BLUEPRINT-0501-001` | `BP-BLUEPRINT-0501-AC-001` | DECISION::BP-BLUEPRINT-0501-001 | PRODUCT-D2..D5-BPB-INSTITUTION-MODEL | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | institution_policy_missing, leaf_scope_denied and cross_school_projection_denied | Disable only operations lacking the exact policy, retain institution/assignment history and correct profile mappings without rewriting authority topology. |
| `BP-BLUEPRINT-0501-ASSIGNMENT-001` | `BP-BLUEPRINT-0501-ASSIGNMENT-AC-001` | DECISION::BP-BLUEPRINT-0501-ASSIGNMENT-001 | PRODUCT-D2..D5-BPB-INSTITUTION-MODEL | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | institution_policy_missing, leaf_scope_denied and cross_school_projection_denied | Disable only operations lacking the exact policy, retain institution/assignment history and correct profile mappings without rewriting authority topology. |
| `BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-001` | `BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-AC-001`, `BP-BLUEPRINT-0710-FRESH023-AC-002` | DECISION::BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-001 | PRODUCT-D2..D5-BPB-INSTITUTION-MODEL | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | institution_policy_missing, leaf_scope_denied and cross_school_projection_denied | Disable only operations lacking the exact policy, retain institution/assignment history and correct profile mappings without rewriting authority topology. |
| `BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-001` | `BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-AC-001`, `BP-BLUEPRINT-0501-FRESH013-AC-002` | DECISION::BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-001 | PRODUCT-D2..D5-BPB-INSTITUTION-MODEL | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | institution_policy_missing, leaf_scope_denied and cross_school_projection_denied | Disable only operations lacking the exact policy, retain institution/assignment history and correct profile mappings without rewriting authority topology. |
| `BP-BLUEPRINT-0502-001` | `BP-BLUEPRINT-0502-AC-001` | DECISION::BP-BLUEPRINT-0502-001 | PRODUCT-D2..D5-BPB-INSTITUTION-MODEL | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | institution_policy_missing, leaf_scope_denied and cross_school_projection_denied | Disable only operations lacking the exact policy, retain institution/assignment history and correct profile mappings without rewriting authority topology. |
| `BP-TERTIARY-FACULTY-VERSION-001` | `BP-TERTIARY-FACULTY-VERSION-AC-001` | DECISION::BP-TERTIARY-FACULTY-VERSION-001 | PRODUCT-D2..D5-BPB-INSTITUTION-MODEL | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | institution_policy_missing, leaf_scope_denied and cross_school_projection_denied | Disable only operations lacking the exact policy, retain institution/assignment history and correct profile mappings without rewriting authority topology. |
| `BP-TERTIARY-DEPARTMENT-VERSION-001` | `BP-TERTIARY-DEPARTMENT-VERSION-AC-001` | DECISION::BP-TERTIARY-DEPARTMENT-VERSION-001 | PRODUCT-D2..D5-BPB-INSTITUTION-MODEL | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | institution_policy_missing, leaf_scope_denied and cross_school_projection_denied | Disable only operations lacking the exact policy, retain institution/assignment history and correct profile mappings without rewriting authority topology. |
| `BP-TERTIARY-UNIT-APPOINT-001` | `BP-TERTIARY-UNIT-APPOINT-AC-001` | DECISION::BP-TERTIARY-UNIT-APPOINT-001 | PRODUCT-D2..D5-BPB-INSTITUTION-MODEL | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | institution_policy_missing, leaf_scope_denied and cross_school_projection_denied | Disable only operations lacking the exact policy, retain institution/assignment history and correct profile mappings without rewriting authority topology. |
| `BP-PROFESSIONAL-REGISTRATION-PREPARE-001` | `BP-PROFESSIONAL-REGISTRATION-PREPARE-AC-001` | DECISION::BP-PROFESSIONAL-REGISTRATION-PREPARE-001 | PRODUCT-D2..D5-BPB-INSTITUTION-MODEL | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | institution_policy_missing, leaf_scope_denied and cross_school_projection_denied | Disable only operations lacking the exact policy, retain institution/assignment history and correct profile mappings without rewriting authority topology. |

*Detect:* Anchors D2-D5, exhaustive route probe after taxonomy change, `cross_school_projection_denied` spike alert, semgrep rules on type/role reads and example defaults.

*Contain:* Per-operation profile rows; merchant binding and communication compose have independent rows; taxonomy has no runtime effect.

*Reverse:* Read legacy columns (dual-written until contract); versions and appointments are append-only and never deleted; end an appointment or binding by a new fact.

**3. Completion path**

| State | What makes it true for this feature |
|---|---|
| IMPLEMENTED | Version tables, assignment/appointment/binding/composition/registration services and controllers merged; legacy role-title authorization removed from decisions. |
| VERIFIED | 95 anchors pass with recorded mutation proofs (taxonomy enable, leaf CHECK, office recheck, default regulator, recipient list). |
| CODE-CONVERGED | The INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H. |
| RELEASE-READY | A profile enabling a non-school institution type is approved after the independent review, with regulator facts, topology and consent decisions supplied. |
| PRODUCTION-COMPLETE | A term of live use of the first non-school profile (or, for release 1, the leaf pairing only) with zero cross-school projections and every authority resolved from versions. |

*Critical journeys and SLO signals:* Critical journeys: create institution, publish structure version, record appointment, bind merchant; signals `institution_policy_missing`, `leaf_scope_denied`, `cross_school_projection_denied`.

*Observation window:* for release 1, the 28-day first-school window (S3 to S3+28 with paper dual-running, OWNER-OPS-001-ONCALL); for the first non-school profile, 28 days from its go-live, and extending that to one school term is an OPEN recommendation for that profile's owner, not an approved value.

*Owned follow-ups:* Per-family tertiary/TVET features, regulator integrations, network features. Owner: engineering lead; owner for regulator facts.

*FIXED-NOT-LIVE rule:* nothing in this feature may be reported fixed-but-not-live without a named owner action; the owner actions are: canonical type list and topology (LB-04, LB-06-F07), regulators/accreditors (LB-04-FACTS, LB-08), communications consent (LB-08), merchant ownership (OWNER-PROVIDER-001).

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

---

## Addendum 2026-12-29: the way in to the staff and school records screen

PROVISIONAL (owner decides before main). No clause here has a requirement-register row and none enables an operation in a release runtime.

- **SR-009** (acting school): The drafting authority of SR-002 is the live stored school grant held at the school the session acts in. A grant at another school, a session with no single acting school, a role label and a support session admit nothing. A nomination at a school other than a known acting school does not publish there.
- **SR-010** (way in): The navigation projection MUST answer the family's version-list operation id to a person the acting school named as approver for `staff_department`, `staff_subject_assignment` or `developmental_milestone`. Holders of a drafting capability are answered that capability.
- **SR-011** (pickers): The screen chooses staff, departments and subjects from `GET /school-records/choices`, which answers only id, display name and position, only of the acting school (subjects: see SR-015), at most 100 per page, to a holder of a drafting capability or a named approver of a family that uses the list. `GET /staff` is not widened.
- **SR-013** (search and paging): The choices read takes a name search `q` (at most 100 characters; every word of it, up to five, must appear, ignoring case, in the person's first or last name or in the name of the department or subject), pages by keyset on the row id (`cursor` is the last id answered; rows after it follow), and takes at most 100 `ids` to name rows already on screen. Search, cursor and ids only narrow: the tenant and the school stay the server's, on every page. The picker searches on the server and offers the next page.
- **SR-014** (review): The version lists MUST carry, on each draft, the drafter's staff name at that school and the published version it would follow. `/records/staff` MUST show the whole draft against that version and MUST open on the first family the person may read. PROVISIONAL: a class or academic year carried over from an earlier version is shown only as set or changed.
- **SR-015** (subjects of a school): A subject written by one school's own subject version is not offered to, or assigned at, another school. PROVISIONAL: a subject no school's version wrote is the tenant's and is offered to every school of it.
- **Known limit:** a person whose school grants or role rows name more than one school has no single acting school (`backend/src/auth/leaf-school-resolution.helper.ts`), so drafting, the choices read and the menu entry refuse them (SR-009).
- **SR-012** (screen): `/records/staff` shows the versions of department memberships, subject assignments and milestone definitions with draft, change, end and publish acts and the server's typed refusal, and opens from the sidebar for the people of SR-009 and SR-010.

Acceptance:

- **SR-AC9**: A grant holder drafts at the acting school and is refused at any other; without the grant the draft is refused.
- **SR-AC10**: A person who is only a named approver sees the menu entry, lists and publishes another person's draft, and is refused their own.
- **SR-AC11**: The choices answer no row of another school and no field beyond id, display name and position; a support session and a person without authority are refused.
- **SR-AC13**: With more people at the school than one page, a name search and the next page each reach a person the first page does not hold; no search, cursor or id answers a person of another school.
- **SR-AC14**: A draft is listed with its drafter and the version in force, and the screen shows every field of both.
- **SR-AC15**: Another school's derived subject is neither offered by the choices read nor accepted by a draft.

## Who holds the institution set-up duties (P5-44, PROVISIONAL 2026-12-31, CTO default 21)

The empty role map `INSTITUTION_SETUP_GRANTS` is retired; a role label admits nobody.

- Appending and reading taxonomy versions, publishing and reading policy versions and the operation-access probe are named school capabilities (`institution_model.taxonomy_version.append`/`.read`, `institution_model.policy_version.publish`/`.read`, `institution_model.operation_access.read`), given by the school's administrator. Append and publish need a proven second factor. A grant counts only at its own school; a support session is refused.
- Creating an institution creates a school leaf, so it is the recorded tenant owner's `school.create` act with that act's step-up (US-62.2).
- Outside a release-restricted runtime these set-up operations run for a PRIMARY or SECONDARY classification. A classification that adds a tier dependency stays refused (FR-003). In a release-restricted runtime every route stays not enabled until the catalogue admits it (FR-021).
- Publishing a policy or a classification takes two people (next section). No reader of a published policy version exists yet.

## Two people publish a policy or a classification (PROVISIONAL 2027-01-01)

One holder saves a draft; another publishes it. The direct publish and append routes are gone. Draft and publish use the same capability (`institution_model.policy_version.publish`, `institution_model.taxonomy_version.append`), each with a proven second factor. `base_version_no` is the version the draft was written against; `0` is accepted only while no version exists.

**Acceptance scenarios**

- **IS-AC1**: Given two holders at one school, when one drafts and the other publishes the draft number they read, then one new version exists, naming who drafted and who published.
- **IS-AC2**: Given the person who drafted, or who saved any draft since the last published version, when they publish, then it is refused and no version exists.
- **IS-AC3**: Given a newer draft was saved after the reviewer read one, when the reviewer publishes the number they read, then it answers a conflict; only the newest draft is published or offered.
- **IS-AC4**: Given the grant ends or the second factor runs out while a publication waits for the lock, then it is refused, nothing is written and the same key can be used again.
- **IS-AC5**: Given a published or drafted answer stored under an Idempotency-Key, when it is repeated after the grant ended, then the stored answer is not returned.
- **IS-AC6**: Given an intent already used, when it arrives again with other content or from another person, then it is refused.
- **IS-AC7**: Given no grant, a role label only, another school, another tenant, a support session or no second factor, then draft and publish are refused and nothing is written.

## A school made by sign-up starts classified (PROVISIONAL 2027-01-01)

- **IS-AC8**: Given a standalone school sign-up, then the transaction that makes the school also writes version 1 of its classification from the school type chosen, with source `school founding`. Chosen values map: kindergarten, preschool, pre_primary to `PRE_PRIMARY`; primary to `PRIMARY`; secondary to `SECONDARY`; college to `COLLEGE`; university to `UNIVERSITY`; vocational to `TVET`. A value with no single meaning (tertiary, middle, postgraduate, k12, other) records nothing; a holder drafts it. No value chosen means the sign-up default, secondary. A group sign-up records nothing.
- **IS-AC9**: Given a school made before this rule, then it has no version; a holder drafts the first with `base_version_no` 0 and another publishes it.
