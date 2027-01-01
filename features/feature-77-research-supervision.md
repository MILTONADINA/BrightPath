# Feature: Research Supervision, Examination and Capstone Authority

**Feature ID:** 77
**BrightPath feature:** BPB-RESEARCH-SUPERVISION
**Branch pattern:** `feature/77-research-supervision`
**Status:** Draft
**Created:** 2026-10-09
**Input:** University research proposals, supervisor assignment, ethics and safety gating, draft custody, thesis examination, corrections, approval, publication provenance and capstone projects are separate, versioned authorities that never imply one another, never default to example numbers, and never let a delivery or label failure manufacture an academic outcome
**Graph tasks:** PRODUCT-D1-BPB-RESEARCH-SUPERVISION (spec) · PRODUCT-D2..D5-BPB-RESEARCH-SUPERVISION (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): no cross-feature edge; always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): graph prerequisites BLUEPRINT-SEMANTICS and GRAPH-SETUP; cohort-profile and tertiary-model features for programme rules (not yet enabled); [73 Provider custody](feature-73-provider-custody.md) for the quarantine-first file lifecycle used for drafts; communication features for consented reminders
**Related:** BP-BLUEPRINT-0595-001 to BP-BLUEPRINT-0609-001 (candidates BP-CAND-0595 to BP-CAND-0609); candidate families BP-RESEARCH-001, BP-TVET-COMPETENCY-001, BP-TERTIARY-MODEL-001, BP-TRANSCRIPT-001; INV-AUTHZ-001, INV-AUTHZ-018, INV-AUTHZ-023, INV-CONC-002, INV-CONC-008, INV-CONC-019, INV-TRUTH-015, INV-TIME-001, INV-TENANCY-001, INV-TENANCY-002, INV-AUTHZ-028; ADR-006

---

## User Stories

### US-77.1: Separate research authorities
**As a** registrar
**I want** research ethics, examination, competency accreditation and placement-safety authority kept distinct
**So that** an approved proposal never authorizes data collection, IP disclosure, supervision, examination or an employer or accreditor attestation

**Priority:** P1
**Independent test:** Approve a proposal, then attempt unsafe field collection and a competency award; each is denied for lack of its own current authority and the pending state names the missing decision
**Acceptance scenarios:** see US-77.1 under Acceptance Criteria

### US-77.2: Versioned proposals and conflict-checked supervisors
**As a** department chair
**I want** every proposal version kept and supervisors assigned only when qualified, conflict-free and within capacity
**So that** supervision approval binds the examined proposal version and no race can overload a supervisor

**Priority:** P1
**Independent test:** Assign a supervisor lacking current qualification or with a conflict: the proposal exists as a version but supervision approval fails; race two assignments at the capacity limit: exactly one succeeds
**Acceptance scenarios:** see US-77.2 under Acceptance Criteria

### US-77.3: Reasoned proposal review
**As a** research panel member
**I want** to approve, require revision, reject or refer a specific proposal version for ethics review with minimum reasoned feedback
**So that** the student can appeal or correct without disclosing more than needed and without implying permission to collect data

**Priority:** P1
**Independent test:** Return feedback to an unauthorized audience or issue an unexplained refusal: both are denied; a valid panel decision binds the exact version and keeps the original outcome after correction
**Acceptance scenarios:** see US-77.3 under Acceptance Criteria

### US-77.4: Collection stops outside current ethics and safety approval
**As an** ethics officer
**I want** revoked or suspended approval to stop new collection before it happens, and progress check-ins recorded at the programme's frequency
**So that** human, animal, sensitive-data, hazardous-work or external-site activity never continues outside its effective approval

**Priority:** P1
**Independent test:** Revoke ethics permission between a draft progress save and a new collection; the new collection fails before effect
**Acceptance scenarios:** see US-77.4 under Acceptance Criteria

### US-77.5: Draft bytes and research data stay partitioned
**As a** student researcher
**I want** thesis drafts held as authorized, versioned, scanned objects with retention and IP classification, and collaborators denied raw participant data
**So that** sharing a draft never shares the underlying research data and every revision keeps its byte lineage

**Priority:** P1
**Independent test:** Grant a collaborator draft access, then request participant data; the purpose partition denies it and revisions retain lineage
**Acceptance scenarios:** see US-77.5 under Acceptance Criteria

### US-77.6: Idempotent thesis submission and examiner control
**As a** student and as a registrar
**I want** one idempotent submission of exact bytes, conflict-checked examiner appointment, and durable review and viva states
**So that** retries never duplicate a version, changing an examiner never swaps the examined bytes, and a lost receipt stays visibly pending

**Priority:** P1
**Independent test:** Retry an exact submission after response loss and swap examiner identities; one examined version remains and a current conflict-checked assignment is required; lose an external examiner receipt: the review stays pending
**Acceptance scenarios:** see US-77.6 under Acceptance Criteria

### US-77.7: Defence record and decision vocabulary
**As an** examiner
**I want** the defence recorded against the school-local interval, accommodation and the programme's decision vocabulary version
**So that** scheduling or absence alone never produces a result and only an authorized examiner issues a reasoned decision

**Priority:** P2
**Independent test:** Record a defence with a mutable local time or an unapproved decision label; both are refused
**Acceptance scenarios:** see US-77.7 under Acceptance Criteria

### US-77.8: Corrections bind to the examined version
**As a** student
**I want** to resubmit corrections against the exact examined version
**So that** a superseded base returns a version conflict and no examined or corrected bytes are ever lost

**Priority:** P1
**Independent test:** Resubmit corrections against a superseded draft: a version conflict is returned and all prior bytes are retained; replay of the same intent returns the same result
**Acceptance scenarios:** see US-77.8 under Acceptance Criteria

### US-77.9: Research approval is not graduation
**As a** graduate board
**I want** to issue an immutable, reasoned research result that graduation consumes only where the programme rule says so
**So that** approval alone never awards a degree

**Priority:** P1
**Independent test:** Approve research while graduation prerequisites are incomplete; only the research result is recorded and no award is granted
**Acceptance scenarios:** see US-77.9 under Acceptance Criteria

### US-77.10: Publication provenance without false claims
**As a** researcher
**I want** to record a publication identifier, contributors, venue and provenance
**So that** unverified entries are labelled and BrightPath never claims to have published or validated the work

**Priority:** P3
**Independent test:** Enter a DOI with no verified provenance; the entry is labelled unverified and no public disclosure occurs without its own grant
**Acceptance scenarios:** see US-77.10 under Acceptance Criteria

### US-77.11: Reminders without manufactured noncompliance
**As a** supervisor
**I want** durable, consented reminders for policy-defined due work
**So that** a failed delivery is only a delivery failure and never a missed-milestone finding

**Priority:** P2
**Independent test:** Fail a thesis reminder delivery; no noncompliance or missed-milestone finding appears
**Acceptance scenarios:** see US-77.11 under Acceptance Criteria

### US-77.12: Capstones follow their own programme rules
**As a** programme coordinator
**I want** capstone projects governed by independently versioned rules with full ethics, safety, privacy, IP, accessibility and integrity protection
**So that** an "undergraduate" label never weakens those boundaries and a presentation never grades itself

**Priority:** P2
**Independent test:** Label a project undergraduate and attempt to bypass ethics or accessible assessment: denied; finish a presentation with no approved result: no grade or award contribution
**Acceptance scenarios:** see US-77.12 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- PROVISIONAL (J016 panel, J017 capability, J018 qualification, J019 conflict, J092 examination policies; FR-013/018/029/031/033–035): AC1 re-read the exact grant after locking before policy replay or append. Retain each defence and appointment publication across replacement, expiry and withdrawal. Lock and recheck the project school and proposal on assignment and ending; no linked staff or profile may end their own assignment or record their own conflict. Qualification drafts are immutable even to bulk deletion. AC2 use school-scoped product choices including capabilities; never enrich moved records. New projects explicitly name an academic programme in the enrolment school; never derive it from a legacy programme ID or backfill. AC3 verify the three menu screens and scoped refusals through the product routes, lint and type check both surfaces.

- **FR-001** (BP-BLUEPRINT-0595-001): Research ethics/data/IP, academic supervision/examination, competency/accreditor rules, workplace safety and external-employer evidence MUST be separate authorities; no example in the chapter activates a family, and `BP-RESEARCH-001` and `BP-TVET-COMPETENCY-001` remain nonterminal candidates.
- **FR-002** (BP-BLUEPRINT-0595-001): A research proposal approval alone MUST NOT authorize participant/data collection, IP disclosure, supervision/examination or employer/accreditor attestations; each dependent action MUST require its exact current authority and purpose, and missing authority MUST preserve a pending state naming the separate required decision.
- **FR-003** (BP-BLUEPRINT-0596-001): Proposals MUST be immutable versions with transition provenance; supervisor assignment MUST be conflict-checked and effective-dated under the approved qualification and workload rule.
- **FR-004** (BP-BLUEPRINT-0596-001): A supervisor lacking current qualification or with a conflict MUST NOT approve supervision, while proposal creation remains versioned; where the programme requires proposal review or defence, a supervisor assignment MUST NOT bypass it; stale qualification, workload or effective assignment, or a conflicted reviewer, MUST deny the dependent decision; an authorized approval MUST bind the examined proposal version and reason.
- **FR-005** (BP-BLUEPRINT-0597-001): A currently authorized panel MUST be able to approve, require revision, reject or refer the exact proposal version for ethics review with minimum-disclosure reasoned feedback; wrong authority, stale version or undisclosed conflict MUST deny; correction and accessible appeal MUST retain the original outcome and MUST NOT imply permission to collect data.
- **FR-006** (BP-BLUEPRINT-0597-001): Feedback MUST NOT be returned to an unauthorized audience, and a refusal MUST carry reasons and appeal state.
- **FR-007** (BP-BLUEPRINT-0598-001): Research involving people, animals, sensitive data, hazardous work or external sites MUST NOT proceed beyond the exact approved ethics/safety scope; revocation or suspension MUST take effect before new collection, and the new collection MUST fail before effect.
- **FR-008** (BP-BLUEPRINT-0598-001): Supervision check-ins and progress reports MUST be recorded at the programme's approved frequency (no quarterly default) with minimum audience and purpose disclosure; revoked scope MUST expose the required review.
- **FR-009** (BP-BLUEPRINT-0599-001): Drafts MUST use exact authorized, versioned object capabilities with the accepted malware/quarantine state, retention, confidentiality and IP/data classification; supervisor review and revisions MUST preserve version lineage.
- **FR-010** (BP-BLUEPRINT-0599-001): A collaborator with draft access MUST NOT gain ambient access to participant research data; the purpose partition MUST deny it, and denied or superseded drafts MUST retain permissible revision lineage.
- **FR-011** (BP-BLUEPRINT-0600-001): A thesis submission MUST be one idempotent submission of exact content-addressed bytes, and a replay of the exact bytes MUST return one version-bound receipt.
- **FR-012** (BP-BLUEPRINT-0600-001): Examiner appointment MUST be a separate current, conflict-checked, purpose-scoped operation exposing minimum protected identity and data; changing the examiner MUST NOT replace the examined bytes or widen research-data access.
- **FR-013** (BP-BLUEPRINT-0601-001): External examiners and a viva MUST exist only where the programme requires them (none by default); a conflicted examiner MUST NOT accept the assignment; review and receipt states and deadlines MUST be durable and independently recoverable, and a lost receipt or omitted viva MUST remain visibly pending rather than becoming a completed review.
- **FR-014** (BP-BLUEPRINT-0602-001): A defence MUST be recorded with the authoritative school-local interval and the attendance/accommodation record kept separately from the schedule; the decision MUST use the programme's versioned vocabulary, issued only by the currently authorized examiner with reasons; scheduling or missing attendance alone MUST NOT produce a result.
- **FR-015** (BP-BLUEPRINT-0603-001): Required corrections MUST bind to the examined version and authority; resubmission MUST be idempotent, retain every prior examined version, return the same result for a replay of the same intent, and return a version conflict against a superseded base; wrong correction authority MUST refuse without discarding any version.
- **FR-016** (BP-BLUEPRINT-0604-001): Only the current authorized board MAY issue an immutable research result with source-bound reasons; graduation eligibility MUST consume that version only where the approved programme rule requires it, and board approval alone MUST NOT graduate the learner.
- **FR-017** (BP-BLUEPRINT-0605-001): An external publication record MUST be a separate optional capability retaining a lawfully recorded identifier/citation, contributor roles, venue and evidence provenance independently of academic status; unverified provenance MUST be labelled as such, no claim of BrightPath publication or validation MAY be made, and no public disclosure activates without its own purpose/audience grant.
- **FR-018** (BP-BLUEPRINT-0606-001): The programme rule MUST define supervisor and co-supervisor composition, qualifications, conflicts, effective assignment and continuity/appeal; workload and capacity MUST be versioned and atomically checked at assignment (no five-to-ten default), and a conflict MUST NOT be ignored.
  - Nobody appoints themselves (2026-12-23, INV-AUTHZ-358): on a research project record, naming one's own staff record as supervisor or co-supervisor MUST refuse with `403 ACCESS.GRANT.SELF_ESCALATION` before any write. A project already recorded that way is shown as stored: it is not rewritten, removed or flagged.
- **FR-019** (BP-BLUEPRINT-0607-001): Reminders for policy-defined due work MUST be durable, tied to the exact approved due-work rule and a consented recipient; changed consent or wrong purpose MUST deny dispatch; provider failure MUST remain a delivery failure and MUST NOT create an academic noncompliance or missed-milestone finding.
- **FR-020** (BP-BLUEPRINT-0608-001): Capstone and project requirements MUST be independently versioned; missing ethics, safety, privacy, IP, accessibility or integrity authority MUST block the affected activity regardless of an "undergraduate" label; duration and examiner requirements MUST come from the rule, not from semester/year or internal-examiner examples.
- **FR-021** (BP-BLUEPRINT-0609-001): A capstone learner MUST progress through versioned proposal, effective supervisor assignment, permitted research/development, exact report submission and presentation; a missing predecessor authority MUST leave the step pending; only the authorized assessment result MAY contribute to a grade or award, and only through the exact published award rule.
- **FR-022** (BP-BLUEPRINT-0595-001): Every read and write MUST carry explicit `tenant_id` and ADR-006 leaf `organization_id` (the school) predicates plus the resource's faculty/department/programme attribute where the operation names it, and a relationship check (supervisor, examiner, panel, student, registrar scope); role rank MUST NOT grant access.
- **FR-023** (BP-BLUEPRINT-0600-001): Calendar intervals (defence, deadlines) MUST be stored with the school timezone and compared as school-local days (INV-TIME-001).
- **FR-024** (BP-BLUEPRINT-0599-001): A research data purpose grant (`draft_access`, `participant_data` or `public_disclosure`, FR-010) MUST be issued only by a principal who holds a current `research.grant.issue` capability in the project's tenant and leaf school (FR-022: role rank MUST NOT grant access); a principal MUST NEVER issue a grant naming themselves as its holder (`RESEARCH.CONFLICT.OF_INTEREST`). The holder MUST be a principal with a role membership in the same tenant covering the project's school; an unknown holder and a holder of another tenant or school MUST be refused with one identical, non-disclosing response. Lifetime: this file says only that "examiners and external reviewers receive purpose-scoped, expiring access only" (Security, Least privilege) and "Draft access, participant data access and examiner access are separate purposes with separate grants; no ambient inheritance" (Purpose partition); `BLUEPRINT.md` ("collaborators do not gain ambient access to underlying research data") and OWNER-GRANT-001 ("authority is per catalogued operation, scope and effective dates in each grant") say nothing more about how a research data grant ends. Deny-by-default choice (owner list, Open Questions): every grant MUST carry an issuer-set `valid_to` in the future and a request without one MUST be refused; no maximum lifetime is set (Open Questions, LB-07); any holder of `research.grant.issue` in the project's school MAY revoke it, idempotently by `intent_id`; the revocation is audited (`research.grant.revoked`) and takes effect on the next request; a revoked grant, or one at or past its `valid_to`, MUST NOT satisfy any purpose check, and a superseded expired grant is never reactivated.
  - One identity (2026-12-23, INV-AUTHZ-358): the holder and the issuer are compared with letter case ignored, so an issuer's own id in capitals is the same self-grant and is refused with `RESEARCH.CONFLICT.OF_INTEREST`.
- **FR-025** (BP-BLUEPRINT-0600-001; owner-decisions record O81, decided by the CTO under the owner's delegation of 2026-12-23: no import of old thesis submissions, counts read the new model only): every thesis figure and list an institution reads (`thesisSubmissions` and `pendingTheses` in `GET /university/dvc/stats`, `GET /university/dvc/thesis`, `GET /university/dvc/pending/thesis`) MUST be read from `research_thesis_submissions`. Old `thesis_submissions` rows MUST NOT be imported, mapped, counted or listed; they stay stored and unchanged. One thesis is one research project with at least one submission: a resubmitted version MUST NOT add to a count or a list. A capstone report submission (FR-021) is stored in the same table and counts, because no recorded field of a project says it is a capstone. A thesis's status MUST come only from recorded facts: `result_issued` when the project has a research result, otherwise `under_review` when it has an examiner appointment, otherwise `submitted`; no status of the old table is carried over and no programme outcome label is interpreted. A thesis is pending until a research result is recorded. Its submission date is the school-local calendar day (FR-023) of its latest version, in the zone of the school's latest research time policy, else the tenant's time zone; a stored zone that is not a real IANA zone is passed over, and UTC is used when neither is real. A research result, an examiner appointment and a later version count for their project's thesis whichever school stamped them: a programme moved or a project re-anchored between submission and result MUST NOT leave the thesis pending. Every read MUST carry `tenant_id` and, for a school-scoped caller, the school of the project's current programme (FR-022, the school the result route also uses), which decides which theses are in scope: a thesis that moved from one school to another is read by the new school's staff and no longer by the old school's, who therefore read nothing written after the move. A tenant-wide caller reads every thesis. A caller whose scope covers no school reads nothing.
- **FR-025** (BP-BLUEPRINT-0595-001): A research family activation (FR-001) is the school's research catalogue. Only the person the school has named as its research-catalogue approver MUST be able to add to it or withdraw from it: the school-named approver grant of feature 30, family `university.research_catalogue` (CTO decision under the owner's delegation of 2026-12-23, owner-decisions record O81). The tenant MUST come from the authenticated request and the school is the ADR-006 leaf `organization_id`. No role, administrator or platform-operator label confers it. An impersonated request MUST be refused before any read. Where the approver check does not answer `named` (no approver binding, no usable nomination, failed lookup) the operation MUST be refused with nothing written.
- **FR-026** (BP-BLUEPRINT-0595-001): An activation MUST name a known family, an explicit profile version and a non-blank reason of at most 500 characters. It MUST start at the database clock: no caller-supplied or future start. At most one activation of a family MUST be live per school, and a profile version MUST NOT be used twice for one family and school. The same `intent_id` with the same content MUST return the first result, and with different content MUST be refused.
- **FR-027** (BP-BLUEPRINT-0595-001): Revocation MUST be by append: a revocation record naming the actor, the reason and the time. Activation and revocation rows MUST NOT be updated or deleted (database-enforced; removal of the whole tenant excepted). An activation MUST be revoked at most once. From the commit of its revocation the activation MUST NOT count, so the family reads inactive unless another activation is live. A row written before this clause with a `revoked_at` stays ended by it.
- **FR-028** (BP-BLUEPRINT-0595-001): The activation history MUST be readable only by that approver, under tenant and school predicates, newest first and keyset-paged at 100 or fewer. PROVISIONAL (cloud repair J022, 2026-12-23): the page states its paging mode as `pagination: LIVE_KEYSET`, as INV-VERIFY-202 requires of every catalogued list read. Every activation and revocation MUST write its audit row and audit fact in the same transaction as the change.
- **FR-029** (research and examination policies, pending registration, ledger BM-242): a programme is its `academic_programs` record and its school is the school of its department's faculty (owner, 2026-12-22). A policy of one programme (`decision_vocabularies`, `examiner_rules`, `supervision_rules`, `capstone_rules`) MUST be drafted by a holder of the stored school grant `university.research_policy.draft`, and published or withdrawn only by a holder of `university.research_policy.publish` whom the school has named approver for that family. The drafter MUST NOT publish their own draft, and no publication applies retroactively. Every event is appended; nothing is rewritten. A role name grants nothing.
- **FR-030** (policy reads): a holder of the stored school grant `university.research_policy.read` MAY list the school's programmes, list the drafts of one programme and family (newest first, at most 100 per page) and read the publication in force or an exact publication, so that a second person publishes without typing an id.
- **FR-031** (research governance decisions, pending registration): a panel appointment or ending and a research capability issue or revocation MUST be recorded by a holder of the stored school grant `university.research_decision.record` whom the school has named approver of that family (`university.research_panels` or `university.research_capabilities`), never about themselves, with reason, evidence and provenance, append-only and idempotent by `intent_id`. A recorded ending or revocation MUST stop the authority on the next request. PROVISIONAL (verifier finding M2): it is terminal from the moment it is recorded, whatever effective date the request names; the server records its own clock as that ending's `valid_from`, so no ending can be scheduled for later or need replacing. A holder of `university.research_decision.read` MAY read a decision only as its subject or as a named approver of its family.
- **FR-035** (decision lists, pending registration, ledger BM-242): so that no id is typed, a person the school has named approver of a research decision family MAY list that school's appointments or capability issues of the families they are named for, each marked when an ending is recorded (holder of `university.research_decision.read`), and MAY list the school's research projects and its staff with a sign-in, never themselves, as choices for a decision (holder of `university.research_decision.record`). Both are keyset-paged at 100 and carry tenant and school predicates.
  - Screen (J016, J017): `/university/governance/research-decisions`, in the menu of a holder of `university.research_decision.read`, lists the decisions by the person's and project's names, offers the project, the person and the research capability as lists (no typed id), and records an appointment, an issue, an ending or a revocation. A failed read says it could not load and offers a retry; it is never shown as empty.
- **FR-033** (BP-BLUEPRINT-0606-001; PROVISIONAL, roadmap item J018, 2026-12-30: safest default on each open point; the owner confirms before main): a supervisor qualification (the `code` a supervision rule requires, FR-018) MUST be recorded, ended and listed only through `/university/research/staff/{staffId}/qualifications`, admitted by a stored school grant of the capability `university.research_supervisor.record` at the school of that staff record (feature 30 FR-072c; a role name grants nothing, and while the closed catalogue does not list the capability nobody is admitted). A staff record of another school or tenant, and a removed one, MUST answer not found. A date the service cannot read is refused as bad input. Nobody records their own qualification. A recorded qualification starts at a past instant and may carry a later end; repeating the same record returns the stored one; ending sets the end to now once and is repeatable; nothing is deleted or rewritten otherwise. One staff record holds at most 100 rows, so no reader loses one. Every change is audited. Criteria: **AS-RQ1** a grant holder drafts, another approves, and the assignment verdict of FR-018 then finds the qualification current; **AS-RQ2** after ending it the verdict refuses; **AS-RQ3** self-record, sibling school, no grant, unlisted capability and an impersonated session are refused with nothing written.
- **FR-034** (BP-BLUEPRINT-0606-001; PROVISIONAL, roadmap item J019, same ruling): a supervisor conflict declaration (a staff record and a learner or staff record of the same school) MUST be recorded and listed only through `/university/research/staff/{staffId}/conflicts`, admitted as in FR-033 by `university.research_supervisor.record`. The person MUST be a learner or another staff member of that school who has not been removed, else not found; the two record ids are compared with letter case ignored. Repeating a declaration returns the stored one. One staff record holds at most 100, so the bounded readers see every one. No withdrawal exists: the store has no column for it, and a declaration is never deleted. Criteria: **AS-CD1** after recording, the assignment verdict of FR-018 refuses with `RESEARCH.CONFLICT.OF_INTEREST` for that learner; **AS-CD2** sibling school, unknown person, no grant and unlisted capability are refused with nothing written.
  - PROVISIONAL (CTO 2026-12-31, J016–J019): FR-031/035 nominations use the school approver route. FR-033/034 share `university.research_supervisor.record`, a named permission requiring a second factor, initially held by nobody. It grants no appointment authority. The Research supervisors menu opens `/university/governance/research-supervisors`. GET `/university/research/supervisor-choices` supplies staff, learners and current supervision-rule codes for the held school only. No conflict withdrawal or ungranted self-declaration.
  - PROVISIONAL (CTO 2026-12-31 point 6, FR-018/033/034): AC1 qualification drafts count only after approval by another holder, never the subject. Conflicts count immediately. Pick a project by title and assign or end under additional school authority `research.supervisor.assign`. Endings retain history and require a reason and a different holder. AC2 refuse self, unqualified, conflicted, foreign, support and ungranted acts. AC3 approval and ending require fresh step-up (ROLE_GRANT for supervision authority); refusal before writes is provenNoEffect and permits a retry of the same intent. AC4 verify exact lists, persistence, migration order and both type checks.
  - AC1: pick by name, never type an id; record, list and end qualifications or record and list conflicts. AC2: refuse missing grants, foreign schools/tenants and support sessions for reads and writes. AC3: no self-appointment, self-decision or self-qualification. AC4: both surfaces type-check and respect source caps. Proof: `university-research-decisions.http.spec.ts`, `university-research-supervisor-records.http.spec.ts`, `ResearchSupervisorsPage.test.tsx`, `ResearchDecisionsPage.test.tsx`, `FR-010.everyBoundScreenEntry.test.tsx` and `FR-010.prototypeModulesAbsent.test.ts`.
  - AC5 (FR-029/030): show both dates or no end date and the reviewed values. Only the newest draft on the unchanged head may publish (409 otherwise). Show the scheduled publication alongside the current one; identify the head before withdrawal and warn before superseding it. A replacement starting earlier prevents the scheduled version taking effect. PROVISIONAL: no replacement may precede a recorded future withdrawal. Tests: `PolicyFamilyPanel.test.tsx`, `research-policy-withdrawal.FR-029.spec.ts`, `university-research-governance.grant.route.spec.ts`.
- **FR-029** (BP-BLUEPRINT-0595-001, J022 PROVISIONAL): A named approver MUST first draft the version. Drafts are append-only and a version name cannot be reused within that school and family. The history route supplies candidate families and their latest unused draft, never an older fallback. Under the school lock activation MUST match the newest draft by immutable family and version and require a different named person under feature 30 FR-028. Missing or unknown authorship MUST NOT authorize activation. All writes require current session second-factor proof and nomination before replay, validation before reservation and school-scoped intent reads. The portal MUST retain unresolved intent identity across navigation and let the shared transport retry once after confirmation.
- **FR-032** (BP-BLUEPRINT-0600-001; student thesis submission surface, backlog J101):
  - `GET /university/research/own/projects` MUST return only the research projects of the caller's own student record (the `students` row whose `profile_id` is the session subject, in the session tenant, not deleted), inside the caller's school scope (FR-022), as `id` and `title` only, ordered by id and keyset-paged at 100 or fewer. A caller with no student record reads an empty page.
  - The student screen MUST take the project from that list and MUST NOT offer a typed project id. It MUST NOT show a failed read as "no projects". An unconfirmed submission MUST be retried with the same intent and bytes (FR-011).
  - PROVISIONAL: the menu entry is the learner menu's, like every other learner entry, and names no capability id: `GET /me/capabilities` emits none for a learner. The screen is absent from a release build (Feature 21 FR-005).
  - PROVISIONAL (closed choice): the screen computes the SHA-256 digest of the chosen file on the device and submits the digest only, as the FR-011 route takes. No file is uploaded or stored by this screen, and the screen MUST say so.
  - The submit route, the own-project read and the three DVC thesis reads of `FR-025-AC-THESIS-GRANT` MUST each have a catalogue row citing its own pending requirement id, on no release list, so a release-restricted runtime refuses them.
  - Acceptance `FR-025-AC-THESIS-GRANT` (PROVISIONAL; owner confirms before main): `GET /university/dvc/stats`, `GET /university/dvc/thesis` and `GET /university/dvc/pending/thesis` MUST be admitted only by a stored school grant of `university.research.thesis.read` with a proven second factor. No role label admits them; a grant of another tenant or school, a named school outside the granted ones and an impersonated (support) session MUST be refused; every figure and row MUST be of the granted schools only. The two lists are keyset pages of at most 100 (`items`, `next_cursor`, `pagination: LIVE_KEYSET`). `GET /university/dvc/pending/:kind` serves the research queue only. PROVISIONAL: `dvc/stats` carries the faculty, department and research figures too, so a DVC without the grant sees none of the four tiles.
  - Acceptance `FR-025-AC-THESIS-SCREEN`: the DVC dashboard MUST show a holder of the grant the thesis list, pending queue and figures, and MUST offer the holder a menu entry. A refused thesis read or figure MUST leave the other panels in place and be shown as a plain sentence; any other failure MUST be shown as a failure with a retry, never as none.
  - Acceptance `FR-032-AC-SUBMIT`: `POST /university/research/:id/submissions` MUST admit a student only for a project of the student's own record; another student and an impersonated (support) session MUST be refused with nothing written.
- **FR-039** (BP-BLUEPRINT-0600-001; PROVISIONAL, ledger BM-402, J012 to J014): supervisor assignment, examiner appointment and result issue MUST be admitted only by a current stored research grant or the school's named approver of the act, read again inside the writing transaction after the school lock together with this session's second factor. Nobody supervises, examines or issues a result for their own project: the learner is refused all three, a supervisor of the project is never its examiner, an examiner is never made its supervisor, and neither issues its result (`RESEARCH.CONFLICT.OF_INTEREST`, or `RESEARCH.EXAMINER.NOT_ELIGIBLE` for an appointment). The same intent from another person or with other content MUST be refused. A stored answer is released only to its actor while they still hold. An assignment ended in the millisecond it started is ended once, with `valid_to` after `valid_from`. Proof: `research-supervision-acts.FR-039.spec.ts`.
- **FR-040** (BP-BLUEPRINT-0600-001; PROVISIONAL, ledger BM-402): the project, person and record of these acts MUST be picked from keyset pages of at most 100 rows under tenant and school (`/university/research/acts/projects`, `acts/{id}/people`, `acts/{id}/records`), never typed. No one is offered their own project, or a person FR-039 would refuse. The routes are pending registration, disabled and on no release list.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0595-001`, `BP-BLUEPRINT-0596-001`, `BP-BLUEPRINT-0598-001`, `BP-BLUEPRINT-0600-001`, `BP-BLUEPRINT-0601-001`, `BP-BLUEPRINT-0606-001`, `BP-BLUEPRINT-0608-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-BLUEPRINT-0597-001`, `BP-BLUEPRINT-0599-001`, `BP-BLUEPRINT-0602-001`, `BP-BLUEPRINT-0603-001`, `BP-BLUEPRINT-0604-001`, `BP-BLUEPRINT-0605-001`, `BP-BLUEPRINT-0607-001`, `BP-BLUEPRINT-0609-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- Universities, colleges, polytechnics and TVET are out of `FIRST_SCHOOL_PORTAL_V1` (profile section 1); every row here is `FULL_SCOPE_PROPOSAL_UNAPPROVED` and disabled there. This feature specifies and proves the boundaries for a later tertiary profile.
- The D2 deliverable is a pure fail-closed helper (`backend/src/common/graph-research-supervision-policy-helper.ts`) with the authority-separation matrix, supervisor eligibility and capacity, ethics-scope gate, version-binding and conflict rules, idempotent submission and award-composition rules. D3 applies it in the university module, D4 aligns API contracts and the portal university pages, D5 is the acceptance spec.
- Programme rules (qualification, workload, frequencies, vocabularies, durations, external examination, viva) are versioned inputs from the programme or regulator; no example in the Blueprint (quarterly, five-to-ten learners, one semester, internal-only) is used as a default.
- Observed on the live tree on 2026-10-09 and not guaranteed stable: `research_projects` (status default `proposal`, `supervisor_id` and `co_supervisor_id` referencing `staff`, plain `document_url`, dates, keywords) and `thesis_submissions` (`supervisor_id` referencing `public_users`, plain `grade`, `document_url`, `examiner_comments`) exist; CRUD for research projects lives in the academic module (`/academic/research-projects`), which is outside this task's declared write paths; the university module surfaces pending research and thesis counts for the DVC dashboard. No proposal versioning, ethics approval, conflict check, workload rule, examiner assignment or award composition was found.
- The two tables identify supervisors differently (`staff` versus `public_users`); this feature requires one canonical supervisor identity.

## Edge Cases

- Supervisor qualification expires the day before approval: the dependent decision denies; the proposal version remains.
- Two chairs assign the last capacity slot at once: one succeeds, the other receives a capacity conflict.
- Supervisor is also the student's relative or co-author: conflict declared or detected; assignment denied or requires recusal per rule.
- Ethics approval is suspended while a student is offline in the field: the next sync of collection data is refused; recorded data before suspension is retained per policy.
- Student submits the same thesis twice with a one-byte difference: two distinct versions; identical bytes: one.
- Examiner withdraws or becomes conflicted after appointment: appointment ends, review continues with a new conflict-checked appointment, the examined bytes unchanged.
- External examiner's receipt is lost: the review is pending with the original identity; deadline interruption is visible.
- Defence rescheduled across a daylight-saving or timezone-rule change: the authoritative interval is stored in the school timezone with its rule version.
- Correction submitted against version 2 when version 3 is the examined base: version conflict, all bytes retained.
- Programme changes its decision vocabulary mid-cycle: decisions record the vocabulary version used.
- Capstone with no external examiner: allowed only if the rule says so; ethics and accessibility still apply.
- Reminder recipient withdrew consent: dispatch denied, no finding.

## Success Criteria

- **SC-001**: Every Gherkin scenario has at least one executable anchor and every ac_map entry of D1 to D5 is covered.
- **SC-002**: Across the authority-separation matrix (proposal, ethics, safety, supervision, examination, accreditation, award), 100 percent of cross-authority attempts deny before effect and name the missing decision.
- **SC-003**: Under 1,000 randomized concurrent assignments at the capacity limit, zero exceed the versioned capacity.
- **SC-004**: Zero examined bytes are ever overwritten or lost across replays, conflicts and corrections; every prior version remains retrievable by an authorized reader.
- **SC-005**: Zero academic noncompliance findings are created from delivery failures; zero awards are created from research approval alone.
- **SC-006**: Zero participant-data reads succeed with draft-only access in the purpose-partition matrix.

---

## Data Ownership & Isolation

| Rule | Requirement |
|------|-------------|
| **Tenant and school scope (ADR-006)** | Every row carries `tenant_id` and the leaf `organization_id` of the tertiary institution (one school leaf per institution); every query predicates both. Organization scope is not tenant scope (INV-TENANCY-002). Faculty, department and programme are resource attributes inside the leaf (`faculty_id`, `department_id`, `programme_id` columns), never authorization scopes: ADR-006 decision 9 forbids additional administrative nesting by implication, so no faculty- or department-level role row, inherited grant or nested scope is created by this feature. |
| **Relationship authority** | Access follows relationships: student sees own project; supervisor sees assigned students; examiner sees only the appointed submission and only for the appointment purpose; panel sees the proposal versions under review; registrar and graduate board by their school-scoped capability. Deans and chairs see only projects whose `faculty_id`/`department_id` matches a verified, effective-dated academic appointment of theirs: a relationship-derived resource predicate inside the leaf, not a nested authorization scope. OPEN (architecture lane, before any tertiary profile; decision id `DECISION::BP-BLUEPRINT-0595-001`): if a tertiary institution needs faculty-level delegation or inherited authority, a later ADR per ADR-006 decision 9 must define inheritance, conflict, revocation, query and adversarial isolation rules first; recommended default: no nesting, appointment-based resource predicates only. |
| **Roles and capabilities** | Separate capabilities for propose, assign supervisor, review proposal, approve ethics, appoint examiner, record defence, issue result, record publication, issue or revoke a research data purpose grant (`research.grant.issue`, FR-024). The student cannot self-approve; the supervisor cannot be the sole examiner; role rank grants nothing. |
| **Separation of duties** | Proposal reviewer, ethics approver and examiner are distinct from the supervisor for the same project where the programme rule says so; approvals bind designated reviewer and live window (INV-AUTHZ-018, INV-AUTHZ-023). |
| **Purpose partition** | Draft access, participant data access and examiner access are separate purposes with separate grants; no ambient inheritance. |
| **Cross-tenant access** | Another tenant's or another department's project answers 404. |
| **Cross-school** | Programme and examiner identities are minimised across schools in a group; sibling-school data is not shared without a grant. |

---

## Key Entities

- **ResearchProject**: the learner's research effort for one programme enrolment, with a current status derived from authoritative events.
- **ProposalVersion**: immutable version with transition provenance and content digest.
- **SupervisorAssignment**: effective-dated, conflict-checked assignment (supervisor, optional co-supervisor, role, valid period, basis rule version).
- **SupervisionRule**: versioned programme rule for composition, qualification, conflicts, workload capacity and continuity.
- **EthicsSafetyApproval**: scoped, effective-dated approval (subjects, sites, hazards) with suspend and revoke states.
- **ProgressRecord**: supervision check-in with frequency rule reference and minimal audience.
- **DraftObject** and **ThesisVersion**: content-addressed, quarantine-scanned objects with retention and IP classification and lineage.
- **ExaminerAppointment**: purpose-scoped, conflict-checked appointment; external flag from the rule.
- **ReviewReceipt**: durable review/receipt state with deadline.
- **DefenceRecord**: school-local interval, accommodation, attendance and vocabulary version.
- **CorrectionCycle**: required changes bound to examined version and authority.
- **ResearchResult**: immutable board result version with reasons.
- **PublicationRecord**: optional external identifier/citation with provenance status.
- **ReminderRule** and **Reminder**: policy-defined due-work reminder and its delivery state.
- **CapstoneRule**: independently versioned project rule.
- **ResearchAuthorityDecision** (D2 helper output): allow, deny-with-missing-authority, or pending.

---

## API Requirements

| Method | Endpoint | Auth | Purpose |
|--------|----------|------|---------|
| `POST` | `/university/research/proposals` (proposed) | Student, capability `research.propose` | Create a proposal version (idempotent by `intent_id`) |
| `POST` | `/university/research/:id/supervisors` (proposed) | Chair, capability `research.supervisor.assign` | Assign with conflict and capacity check |
| `POST` | `/university/research/:id/reviews` (proposed) | Panel member | Approve, require revision, reject or refer a named version |
| `POST` | `/university/research/:id/ethics-approvals`, `/ethics-approvals/:aid/revoke` (proposed) | Ethics officer | Record or revoke scope |
| `POST` | `/university/research/:id/progress` (proposed) | Supervisor | Record a check-in |
| `POST` | `/university/research/:id/drafts` (proposed) | Student | Reserve and confirm a draft into quarantine (feature 73 lifecycle) |
| `POST` | `/university/research/:id/submissions` (proposed) | Student | One idempotent exact-bytes submission |
| `POST` | `/university/research/:id/examiners` (proposed) | Registrar | Appoint a conflict-checked examiner |
| `POST` | `/university/research/:id/defences`, `/decisions` (proposed) | Registrar, examiner | Record defence; issue a decision using the vocabulary version |
| `POST` | `/university/research/:id/corrections` (proposed) | Student | Resubmit against an examined base version |
| `POST` | `/university/research/:id/results` (proposed) | Graduate board | Issue the immutable result |
| `POST` | `/university/research/:id/publications` (proposed) | Student, supervisor | Record an external publication |
| `POST` | `/university/research/:id/grants` | capability `research.grant.issue` | Issue one purpose grant to one holder of the same tenant and school, never to the issuer (FR-024) |
| `POST` | `/university/research/:id/grants/:grantId/revoke` | capability `research.grant.issue` | Revoke a purpose grant; refused from the next request (FR-024) |
| `GET` | `/university/research-catalogue/:organizationId/activations` | school-named research-catalogue approver | Paged activation history (FR-028) |
| `POST` | `/university/research-catalogue/:organizationId/activations` | school-named research-catalogue approver | Activate one family at one profile version (FR-025, FR-026) |
| `POST` | `/university/research-catalogue/:organizationId/activations/:activationId/revoke` | school-named research-catalogue approver | Revoke by append (FR-027) |
| `GET` | `/university/dvc/pending/research`, `/thesis` (existing family) | DVC | Paged pending lists |

Every endpoint has a validated DTO and Swagger decorators; regenerated OpenAPI and clients; lists page at 100 or fewer. Effectful mutations require `intent_id` with the durable idempotency contract; submissions and corrections additionally carry `base_version` and `content_digest`. Rate limits: submissions and reviews on the medium tier. Error codes: `AUTHORITY_MISSING` (403, names the missing decision), `SUPERVISOR_NOT_ELIGIBLE` (409), `CAPACITY_EXCEEDED` (409), `CONFLICT_OF_INTEREST` (409), `ETHICS_SCOPE_REVOKED` (409), `VERSION_CONFLICT` (409), `EXAMINER_NOT_ELIGIBLE` (409), `OUTCOME_NOT_ISSUED` (409). Authorization predicate: tenant, leaf `organization_id`, resource attributes (faculty/department/programme where named), relationship, capability, purpose, version. The `medium` tier is the existing named throttler in `backend/src/app.module.ts`; per-route values are calibrated by LB-34 and a `429` carries `Retry-After`.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI v7) for university staff and students; the native app is not the surface for this admin-heavy workflow in the first tertiary profile.

### [View: Research catalogue (FR-025 to FR-028)]
* AC1 (J022): Only a current school-named catalogue approver sees the menu entry outside release builds. Recheck before replay and inside each write. No nomination, an ended nomination, another school or tenant, a role alone and support sessions confer nothing. Naming oneself is forbidden (feature 30). Withdrawal ends authority; it is not approval of a proposal or of the activator's work.
* AC1-screen: Show live families across the entire history, newest-first pages, activation from the FR-001 choices and withdrawal, each with a reason (1–500 trimmed characters). No start field. PROVISIONAL: offer versions known from this school's catalogue that are unused for the selected family. The contract supplies no published-version directory; allow explicit entry for a new version, never infer a default. Incomplete history must not be shown as empty.

### [View: My research (student)]
Timeline of proposal versions, review decisions and reasons, supervisor, ethics scope and its status, drafts with safety state, submission receipt, examination status, corrections and results. **Loading** skeleton; **empty** "You have not started a research proposal"; **error** alert with correlation id; **denied** page; **offline** banner with submit disabled (online-only). Pending-because-authority-missing is shown explicitly ("Waiting for ethics approval").

### [View: Supervision (supervisor, chair)]
Assigned students, capacity gauge with the rule version, conflict warnings, progress check-ins, assignment dialog showing the eligibility checks.

### [View: Examination (registrar, examiner, board)]
Appointment with conflict check, review receipts and deadlines, defence record with school-local interval and accommodation, decision vocabulary picker, result issuance.

Accessibility: WCAG 2.2 AA, accessible appeal path, plain-language reasons, no colour-only status.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Migrations only; RLS on; `tenant_id` and the leaf `organization_id` on every table (omitted from the column lists below for brevity but mandatory, with composite same-tenant, same-leaf foreign keys); faculty/department/programme are attribute columns, not scope; reversible. Existing `research_projects` is extended or superseded through expand/contract; the supervisor identity is unified. `thesis_submissions` is superseded without any import and its rows stay as they are (FR-025).

| Table | Key columns | Rules |
|-------|-------------|-------|
| `research_proposal_versions` | `id`, `tenant_id`, `project_id`, `version`, `content_digest`, `state`, `provenance` | Immutable; unique `(project_id, version)` |
| `supervision_rules` | `id`, `tenant_id`, `programme_id`, `version`, `qualification`, `conflicts`, `capacity`, `valid_from`, `valid_to` | Versioned, no defaults |
| `supervisor_assignments` | `id`, `tenant_id`, `project_id`, `supervisor_id`, `role`, `valid_from`, `valid_to`, `rule_version`, `proposal_version` | Capacity enforced by a serializable check or advisory lock |
| `ethics_safety_approvals` | `id`, `tenant_id`, `project_id`, `scope`, `valid_from`, `valid_to`, `state` | Collection writes check state |
| `thesis_versions`, `draft_objects` | `id`, `tenant_id`, `project_id`, `version`, `content_digest`, `object_ref`, `classification` | Immutable bytes; unique `(project_id, content_digest)` for idempotency |
| `examiner_appointments`, `review_receipts` | `id`, `tenant_id`, `submission_version`, `examiner_id`, `external`, `state`, `due_at` | Conflict check at write |
| `defence_records` | `id`, `tenant_id`, `project_id`, `interval_start`, `interval_end`, `timezone`, `accommodation`, `attendance`, `vocabulary_version`, `decision` | Decision only by authorized examiner |
| `correction_cycles` | `id`, `tenant_id`, `examined_version`, `required_changes`, `resubmitted_version`, `intent_id` | Unique `(tenant_id, intent_id)` |
| `research_results` | `id`, `tenant_id`, `project_id`, `version`, `reasons`, `issued_by` | Immutable |
| `publication_records` | `id`, `tenant_id`, `project_id`, `identifier`, `provenance_status` | Default `UNVERIFIED` |
| `research_reminders` | `id`, `tenant_id`, `rule_ref`, `recipient_id`, `consent_ref`, `delivery_state` | Delivery state independent of academic status |
| `capstone_rules` | `id`, `tenant_id`, `programme_id`, `version`, `duration`, `examiner_requirements` | Versioned |

---

## Security, Privacy & Offline

- **Threats**: authority conflation (proposal approval used as ethics approval), conflict-of-interest evasion, supervisor overload races, examiner collusion or identity exposure, tampering with examined bytes, ambient collaborator access to participant data, academic fraud through replayed or substituted submissions, IP leakage, retaliation through disclosure of feedback, children or vulnerable participants' data exposure.
- **PII/data classes**: student identity and academic records (restricted), participant research data (highly sensitive, outside BrightPath unless a separate decision approves), examiner identities (confidential), IP drafts (confidential).
- **Audit events**: `research.proposal.versioned`, `research.supervisor.assigned`, `research.supervisor.denied`, `research.review.issued`, `research.ethics.changed`, `research.collection.denied`, `research.submission.received`, `research.examiner.appointed`, `research.defence.recorded`, `research.correction.resubmitted`, `research.result.issued`, `research.publication.recorded`, `research.grant.created`, `research.grant.revoked`, `research.grant.denied`, each with actor, tenant, organization, version, outcome and correlation id; no document content.
- **Authorization denials** are logged without protected identifiers or payloads.
- **Offline**: online-only. Authoritative publication, submission, review and approval require connectivity. A native client MAY later retain a pending progress note as an allowlisted operation record with durable intent and explicit conflict/indeterminate state; it never queues arbitrary HTTP and never replays a collection after ethics revocation. No draft or participant data is cached offline by default.

---

## Non-Functional Requirements

Budgets are proposed; measured thresholds are profile evidence (LB-24, LB-33).

- **Latency (server, p95)**: eligibility and capacity decisions 300 ms; submission acceptance 1 s excluding upload; dashboards 500 ms per page of at most 100 rows.
- **Data budget**: research timeline under 60 KB of JSON; drafts downloaded on demand with authority recheck; low-end Android browser over 3G must load the student timeline.
- **Scale**: per tertiary tenant up to 500 postgraduate and 5,000 capstone students, 300 supervisors, 100 concurrent submissions at deadline; capacity checks serialize per supervisor only.
- **Availability and RPO/RTO**: submissions, results and approvals are durable before acknowledgment; no RPO or RTO figure is claimed by this feature: platform targets are evidence-gated by OWNER-OPS-001 (stated only while the backup heartbeat is green and a real-artifact restore receipt is at most 35 days old) and backup/restore evidence is LB-32; deadline-day load is rehearsed before any tertiary profile.
- **Localisation**: English only in V1; reasons and vocabularies are catalogue keys per programme version; school-local calendar and timezone (INV-TIME-001); right-to-left readiness; names with long and multi-part forms.
- **Accessibility**: WCAG 2.2 AA; accommodation recorded for defences.
- **Retention**: examined versions, results and audit facts retained per the academic records policy (LB-07, LB-08); draft objects follow IP classification; participant data is not stored.

## Observability & Operations

- **Logs/metrics/traces**: redacted structured logs with correlation id, tenant, organization, project id, version and outcome; metrics `research_authority_denied_total` by missing authority, `supervisor_capacity_conflict_total`, `submission_replay_total`, `version_conflict_total`, `review_pending_age_seconds`, `reminder_delivery_failed_total` (separate from academic findings).
- **Alerts and SLO**: alert on any collection write after ethics revocation (must be zero), on review receipts pending beyond the programme deadline, and on submission `5xx` plus `INDETERMINATE` rate in the 24 hours before a programme deadline above the OPS-ALERTING-001 threshold (OPEN: owner value; recommended default: above 1 percent of submissions over any 15-minute window). No threshold is a code constant.
- **Audit events**: as listed.
- **Runbook entries** (owner: registrar operations and engineering): recover a lost examiner receipt; reassign an examiner; reopen after a wrongly issued result (new version, never edit); deadline-day surge; revoke ethics urgently.
- **Support tooling**: read-only audited view of a project's authority chain and version lineage.

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Idempotency / reconciliation | Recovery |
|---------|-----------|------------------------|------------------------------|----------|
| Network loss during submission | Client timeout | "Not confirmed yet; retry" | Exact-bytes digest dedupes | Retry returns the same receipt |
| Storage or scanner outage | Object not `USABLE` | "Awaiting safety check" | Submission pending, not rejected | Rescan |
| Duplicate submission | Unique digest/intent | Same receipt | One version | None |
| Concurrent supervisor assignment | Capacity lock | "Capacity reached" | One winner | Chair chooses another supervisor |
| Concurrent edit of a review | Version check | "Changed elsewhere" | Version column | Reload |
| Lost examiner receipt | Deadline passes | Review pending | Original identity recoverable | Registrar resends or reappoints |
| Revoked ethics mid-flow | Check at write | Collection refused | No effect | Review required |
| Examiner conflict discovered late | Conflict re-check | Appointment ended | New appointment, same bytes | Reappoint |
| Reminder provider outage | Delivery failure | Delivery failed notice to staff | Independent of academic status | Resend |
| Wrong result issued | Board review | Corrected by new version | Original retained | Issue superseding result |
| Timezone rule change | Rule version mismatch | Interval flagged | Authoritative interval retained | Registrar confirms |

## Rollout, Migration & Feature Flags

- **Release-profile gating**: every row is disabled in `FIRST_SCHOOL_PORTAL_V1` and in any non-tertiary profile; routes are denied at the server and absent from navigation.
- **Migration order**: (1) add new tables and nullable references; (2) introduce the canonical supervisor identity and map `research_projects.supervisor_id` (staff) into it (`thesis_submissions` rows are not mapped, FR-025); (3) ship the policy helper in observe-only mode on existing endpoints; (4) backfill proposal versions from existing projects (version 1, provenance `IMPORTED`); (5) enforce ethics and capacity gates; (6) retire plain `document_url` and `grade` fields after data is migrated to objects and results (`research_projects` only: nothing is migrated out of `thesis_submissions`, FR-025). Steps 1 to 4 are reversible.
- **Data import**: existing research rows are imported as legacy versions with provenance `IMPORTED` and no inferred approvals, ethics or examiner records. Old `thesis_submissions` rows are not imported (FR-025, O81).
- **Flags and kill switches**: per-capability flags (all off outside a tertiary profile); an urgent ethics-revocation control that takes effect before the next write.
- **Rollback**: disable flags; additive tables remain; legacy endpoints stay intact until step 6.

## Dependencies, Risks & Open Questions

**Upstream**: tertiary model and programme rules (`BP-TERTIARY-MODEL-001`), cohort profiles, [73](feature-73-provider-custody.md) quarantine lifecycle, communication consent. **Downstream**: transcript and graduation features that consume `ResearchResult`.

| Risk | Mitigation |
|------|------------|
| Programme rules are missing or vary by regulator | No defaults; deny and show pending until a versioned rule exists |
| Capacity race | Per-supervisor serialization and a concurrency test |
| Legacy tables with inconsistent supervisor identity | Canonical identity migration (step 2) |
| Write path of the academic prototype is outside this task | OPEN item below; route through the university facade |
| IP and participant-data policy unsettled | Purpose partition; participant data kept out of BrightPath |

| Open question | Owner | Proposed due |
|---------------|-------|--------------|
| May the `academic/research-projects.*` prototype be brought under D3's write paths or must the university module wrap it? | Engineering lead (graph scope) | Before D3 starts |
| Write-path reconciliation: the declared D3-D5 write paths do not include `supabase/migrations`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/*`, yet this spec adds twelve tables, unifies the supervisor identity and adds routes and regenerated clients. Recommended default: add them through the task catalogue (same mechanism as [Feature 15](feature-15-durable-process.md) C1); until then anchors are placement, not evidence, and no D3 state is reported VERIFIED | Engineering lead | Before D3 starts |
| Faculty/department-level delegated authority for tertiary institutions (ADR-006 decision 9 forbids implied nesting) | Architecture lane (later ADR) | Before any tertiary profile |
| Research ethics/data/IP policy and conflict-of-interest rules for the first tertiary school | Academic board and counsel (LB-07, LB-08) | Before any tertiary profile |
| Programme rules: qualification, workload, frequency, vocabulary, external examination, viva | Registrar and programme boards | Before activation |
| Is publication provenance verified by BrightPath ever, or always user-asserted? | Product owner | Before the publication capability ships |
| FR-024 deny-by-default choice: neither this file nor `BLUEPRINT.md` says how a research data purpose grant ends. Implemented minimum: mandatory issuer-set future `valid_to` with no maximum (so an issuer can choose a far date), revocation by any `research.grant.issue` holder of the project's school (audited, effective on the next request), revoked or expired grants refused. What maximum lifetime applies, and is revocation limited to the original issuer? | Product owner with the academic board (LB-07) | Before any tertiary profile |

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-MODULE-PATH-WIDEN** (DECIDED). Per-feature module and test paths outside the declared write sets (PATH-GAP items and 'amend graph write paths' questions): audit, academic, gdpr, hr, mentorship, platform, security/maintenance, attendance pages, sync, scripts/, .github/workflows, vercel.json, portal and Flutter test files. How are they admitted? **Decided value:** Same mechanism as STRUCT-CATALOGUE-REBIND but a separate, per-feature GRAPH-TASKS edit; it is NOT covered by the four-glob rebind and must not be reported as done. Each exact path is added to the owning D2-D5 task before that task starts. Defaults per feature where the spec offers an in-boundary alternative: 02 delivers assessment persistence under feature 01's footprint; 35 keeps manifests and bindings as signed content-addressed files (no table); 37 keeps principal/ anchors as shared-contract proof and records BP-BLUEPRINT-0249-R03, 0274-R04 and 0511-REPORT as unverified at module level; 45 hosts mentorship under backend/src/alumni/** until widened; 75 and 85 deliver pure policy and observe-only admission first; 77 wraps the academic/research-projects prototype through the university facade instead of widening into academic/. Paths to add: 01 backend/src/attendance/** and portal attendance pages; 04 lead route and reviewer screens; 07 clinical-* files and backend/src/sync/* (removal of clinic_visits from ALLOWED_SYNC_TABLES stays a feature 57 obligation); 15 backend/src/audit/** and storage modules; 17 backend/src/hr/** and pages/staff; 24 backend/src/academic/** and backend/src/gdpr/**; 33 backend/src/security/** and backend/src/maintenance/**; 36 platform slug/domain/deletion modules; 46 apps/portal/src/pages/alumni/ operator page; 49, 50, 51, 52, 53, 54, 55, 56 the named portal *.test.tsx and one Flutter widget test path per touched screen; 73 portal OAuth/Bearer files; 76 webhook processor, integrations-webhooks controller/service/DTO and the platform probe/SSRF guard; 78 settings/security/platform audit-read code; 80 scripts/, .github/workflows/, vercel.json and Flutter tests (workflow edits keep the protected-path rules).
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-62-3** (DECIDED). Does a university tenant use one leaf per campus or per faculty? **Decided value:** One leaf per operational campus; faculties are organisational data, not authorization leaves (ADR-006 decision 9 forbids implied nesting).
- **O-77-3** (DECIDED). Faculty/department delegated authority for tertiary institutions. **Decided value:** None until a later ADR; ADR-006 decision 9 forbids implied nesting.
- **O-77-6** (DECIDED). Is research publication provenance verified by BrightPath? **Decided value:** User-asserted and labelled as such unless a later verified source is specified.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **TERTIARY-INSTITUTION-FACTS** (OWNER-ONLY). Institution-supplied values for tertiary/TVET (77 programme rules and ethics, 84 authorities, 87 grading/board, 88 period model, 89 Q1 timetable values, 90 Q2 grading/GPA, 91 Q1 accreditor, 92 Q1 evidence classes). **Decided value:** Not decidable here: supplied by the institution and accreditor when a tertiary or TVET profile is proposed (queued as OWNER-TVET-001 and OWNER-TRANSCRIPT-001). Until then calculations refuse rather than guess. Stays open, owner-only.
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.

## Testing Strategy & Quality Gates

- **Unit (Jest)**: `graph-research-supervision-policy-helper.spec.ts` covers authority separation, eligibility, capacity, conflict, ethics-scope, version-binding, idempotency and award-composition rules, table-driven with boundary dates in the school timezone.
- **Integration (real PostgreSQL, Docker battery)**: concurrent capacity assignments, unique digest/intent, immutable versions, tenant/organization/school predicates, and migration of both legacy tables.
- **Contract**: OpenAPI regenerated; generated clients fresh; DTO runtime validation; typed errors.
- **End-to-end (Playwright)**: student timeline and pending-authority states, denied pages by role, appeal path; runs against a tertiary test profile (not V1).
- **Device (Flutter integration)**: not applicable now; when native progress notes are added, a device test covers offline intent and conflict states.
- **Load/performance**: deadline-day submission surge of 100 concurrent submissions.
- **Security**: IDOR across students, departments and tenants; examiner identity minimisation; collaborator-to-participant-data partition; replay and substitution.
- **Coverage and mutation**: gate 99/99/99/81 not lowered; mutation proofs for each denial rule (authority, conflict, capacity, ethics, version conflict, award composition).
- **Gates**: `bash scripts/ci-local-gates.sh`; `node scripts/canonical-backend-verification.mjs run` then `check`; `docker info` first.

## DevSecOps & Supply Chain

- **STRIDE**: Spoofing (impersonated examiner), Tampering (altered thesis bytes, edited results), Repudiation (no audit of approvals), Information disclosure (feedback to wrong audience, participant data), Denial of service (deadline-day load), Elevation of privilege (supervisor self-approving, collaborator reading data).
- **OWASP mapping**: API1/API5 object and function authorization, API3 property exposure (examiner identities), API6 sensitive business flows (results, awards), API4 resource consumption (uploads); ASVS V4 access control, V8 data protection, V12 files, V11 business logic.
- **SAST/semgrep**: rules for result or grade writes outside the board path and for `document_url` writes from clients.
- **Secrets**: none introduced; object capabilities are backend-issued and short-lived.
- **Dependencies**: none planned; any plagiarism or document-parsing library needs licence, maintenance and CVE review with lockfile change.
- **SBOM/release**: migrations and policy helper ship in the signed artifact.
- **Least privilege**: examiners and external reviewers receive purpose-scoped, expiring access only.

## Code Quality & Consistency

- **Layering**: controller to service to helper in the university module; rules in `graph-research-supervision-policy-helper.ts`; existing helpers `university-authorization-context.helper`, `university-leader-scope.helper`, `university-fk-guards`, `university-dvc-pending.helper` are reused.
- **Errors**: registered codes listed above in the shared catalogue. Code names in this spec are working labels; each MUST be registered in `backend/src/common/errors/error-codes.ts` following its existing `DOMAIN.CATEGORY.SPECIFIC` convention (for example `AUTH.TOKEN.EXPIRED`), and the generated clients must pick them up.
- **Naming and caps**: university services are split by capability (chair sections, exams, write) — follow that pattern; service 200 lines, controller 150, portal 300.
- **Reuse (named)**: `UniversityAuthorizationContext`, the exams service patterns for scheduling, `student_program_enrollments` assertions (`research-project-enrollment-guard`), feature 73 file lifecycle.
- **Generated code**: untouched.
- **Consistency**: appointment, receipt and append-only result patterns match the exams module and feature 78 audit facts.

## UX Content, Design System & Accessibility

- **Design system**: MUI v7 `Stepper`, `Timeline` pattern with `Chip`, `Dialog`, `Alert`; portal tokens; no Tailwind.
- **Information architecture**: Student: My research; Supervisor: Supervision; Registrar: Examination; Board: Results.
- **Copy**: "Your proposal was approved. You still need ethics approval before collecting data." ; "This assignment cannot be made: the supervisor has reached their capacity." ; "Your submission was received (receipt <id>). Retrying will not create a second copy." ; "Waiting for the examiner's confirmation" for lost receipts.
- **Localisation/RTL**: message catalogues, long names, school-local dates; right-to-left readiness; English only in V1.
- **Responsive/low-bandwidth**: timeline readable at 360 px; uploads resumable only through the backend-issued capability once available; no autoplay media.
- **WCAG 2.2 AA tests**: axe, keyboard, screen reader labels for state chips, contrast, accessible appeal form, accommodation fields; manual NVDA/TalkBack evidence.

## Compliance & Data Governance

- **Data classes**: student academic records, examiner identities, IP drafts; participant research data stays outside BrightPath unless a separate decision approves.
- **Lawful basis and consent**: academic administration under the institution's basis; reminders and optional publication disclosure need explicit consent/grant; research participant consent is the researcher's ethics-board matter, recorded only as an approval scope reference.
- **Retention and deletion**: records per academic policy; draft objects per IP classification; deletion requests respect statutory retention of results.
- **Subject access/export**: students can access their own versions and results through the rights process; examiner identities are minimised in responses.
- **Cross-border transfer**: external examiners abroad receive minimum purpose-bound data; transfer basis recorded.
- **Processor obligations**: external examiners are recipients under confidentiality terms; storage and scanning providers are processors listed in the register.
- **Audit trail**: events listed; audit access is purpose-bound.

## Documentation & Support

- **API docs**: Swagger for every endpoint; the authority chain and error code table published.
- **Guides**: student guide "Your research journey", supervisor guide, registrar guide for examination, board guide for results; the guides state the separate authorities explicitly.
- **Runbooks**: lost receipt, reappointment, urgent ethics revocation, deadline-day surge, superseding result.
- **Release notes**: tertiary research features are not part of the controlled first-school release.
- **Training/support**: programme-board training on versioned rules; support routes for appeals.

## Blueprint Reconciliation

Blueprint spans: `BP-SPAN-1009` (`BP-CAND-0595`), `BP-SPAN-1011` (`BP-CAND-0596`), `BP-SPAN-1013` (`0597`), `BP-SPAN-1015` (`0598`), `BP-SPAN-1017` (`0599`), `BP-SPAN-1019` (`0600`), `BP-SPAN-1021` (`0601`), `BP-SPAN-1023` (`0602`), `BP-SPAN-1026` (`0603`), `BP-SPAN-1028` (`0604`), `BP-SPAN-1029` (`0605`), `BP-SPAN-1031` (`0606`), `BP-SPAN-1033` (`0607`), `BP-SPAN-1035` (`0608`), `BP-SPAN-1037` (`0609`). All dispositions `ACCEPTED`; requirements `APPROVED_REQUIREMENT` as preparer labels in the unreviewed seed.

| # | Blueprint statement | Conflicts with | Resolution |
|---|---------------------|----------------|------------|
| 1 | BP-SPAN-1009: the chapter preserves `BP-RESEARCH-001` and `BP-TVET-COMPETENCY-001` as nonterminal candidates; examples cannot activate | The requirement rows are `APPROVED_REQUIREMENT` | RESOLVED: approval is a future specification label; no activation; release profile V1 excludes tertiary institutions |
| 2 | BP-SPAN-1015 and 1031 give "quarterly" and "five-to-ten learners" as examples | Existing code and dashboards may assume defaults | RESOLVED: FR-008 and FR-018 forbid defaults; values come from versioned programme rules |
| 3 | BP-SPAN-1017 requires authorized versioned object capabilities for drafts | `research_projects.document_url` and `thesis_submissions.document_url` are plain URLs | RESOLVED: migration step 6 retires them in favour of the feature 73 lifecycle; interim: no new writes by clients |
| 4 | BP-SPAN-1011 requires conflict-checked, effective-dated supervisor assignment | Existing tables carry bare supervisor ids with different identity FKs (`staff` vs `public_users`) | RESOLVED: canonical supervisor identity (migration step 2) |
| 5 | BP-SPAN-1028: research approval is not graduation | Existing DVC pending view lists pending research and thesis only; no award composition exists | RESOLVED: no award composition from research approval; consumed only by the programme rule |
| 6 | BP-SPAN-1033: provider failure cannot manufacture noncompliance | Not present in current code | RESOLVED: reminder delivery state is independent |
| 7 | BP-SPAN-1023 introduces a decision vocabulary "for example" (list truncated in the span) and BP-SPAN-1019 mentions examiners | Example labels (pass, major corrections, fail) appear in the Blueprint narrative | RESOLVED: examples are not defaults; the programme's versioned vocabulary governs |
| 8 | The write paths of the graph tasks cover the university module only | The research CRUD prototype lives in the academic module | OPEN: Decision id: graph scope extension (engineering lead); see Open Questions |

## Acceptance Criteria (Gherkin)

### US-77.1 — Separate research authorities

#### Scenario: Research proposal approval does not authorize collection or competency award (BP-BLUEPRINT-0595-AC-001)
*   **Given** a research proposal is approved
*   **When** unsafe field collection, IP disclosure, supervision, examination or a competency award is attempted
*   **Then** each is denied because its own exact current authority is missing
*   **And** a pending state names the separate decision still required
*   **And** ethics, safety, examination and accreditation permissions remain distinct

#### Scenario: FR-025: only the school-named research-catalogue approver changes the catalogue
*   **Given** a school whose administrator, registrar and platform operator are not its named research-catalogue approver
*   **When** any of them, or an impersonating session, tries to activate, revoke or read activations
*   **Then** the request is refused and nothing is written
*   **And** with no approver binding every one of these requests is refused

#### Scenario: FR-026: an activation is explicit, single and replay-safe
*   **Given** the named approver
*   **When** they activate a family at a profile version and repeat the same intent
*   **Then** one activation exists and both calls answer it
*   **And** a changed request under that intent, a second live activation of the family and a reused profile version are each refused

#### Scenario: FR-027: revocation appends and nothing is rewritten
*   **Given** a live activation
*   **When** the named approver revokes it with a reason
*   **Then** a revocation record is appended, the activation row is unchanged and the family reads inactive
*   **And** the database refuses any update or delete of either record

#### Scenario: FR-028: history is scoped, paged and audited
*   **Given** activations in two schools of a tenant and in another tenant
*   **When** the named approver of one school reads the history
*   **Then** only that school's rows are returned, at most 100 at a time, and each change has its audit row

### US-77.2 — Versioned proposals and conflict-checked supervisors

#### Scenario: Supervisor lacking qualification or with a conflict cannot approve supervision (BP-BLUEPRINT-0596-AC-001)
*   **Given** a proposal version exists and the assigned supervisor lacks current qualification or has a conflict
*   **When** supervision approval is requested
*   **Then** the proposal remains versioned but approval fails until a valid assignment exists
*   **And** where the programme requires proposal review or defence, the assignment cannot bypass it
*   **And** an authorized approval binds the examined proposal version and reason

#### Scenario: Concurrent supervisor assignments at capacity are arbitrated atomically (BP-BLUEPRINT-0606-AC-001)
*   **Given** a supervisor one slot below the versioned capacity and a conflict-free programme rule
*   **When** two assignments race, or an assignment ignores a declared conflict
*   **Then** exactly one capacity-respecting assignment succeeds and the other returns `CAPACITY_EXCEEDED`
*   **And** the conflicted assignment is denied with continuity and review requirements explicit

### US-77.3 — Reasoned proposal review

#### Scenario: Proposal feedback is reasoned, minimal and appealable (BP-BLUEPRINT-0597-AC-001)
*   **Given** a currently authorized panel reviewing an exact proposal version
*   **When** feedback is returned to an unauthorized audience, or a refusal is issued without reasons, or a stale version or undisclosed conflict is involved
*   **Then** the action is denied and minimum disclosure and reasoned review state remain enforced
*   **And** a valid decision approves, requires revision, rejects or refers the version for ethics review with reasons
*   **And** correction and accessible appeal retain the original outcome and imply no permission to collect data

### US-77.4 — Collection stops outside current ethics and safety approval

#### Scenario: Ethics revocation stops new research collection before effect (BP-BLUEPRINT-0598-AC-001)
*   **Given** a draft progress save and an ethics permission that is then revoked
*   **When** new research-data collection is attempted
*   **Then** the collection fails before effect and the required review is exposed
*   **And** authorized supervision check-ins and progress are recorded at the programme's approved frequency with minimum disclosure, without a quarterly default

### US-77.5 — Draft bytes and research data stay partitioned

#### Scenario: Collaborator draft access never exposes participant research data (BP-BLUEPRINT-0599-AC-001)
*   **Given** a collaborator granted access to thesis drafts
*   **When** the collaborator requests raw participant research data
*   **Then** the separate purpose partition denies it
*   **And** a draft uses its exact authorized immutable object capability with accepted malware/quarantine state and approved retention, confidentiality and IP/data permissions
*   **And** denied or superseded drafts retain permissible revision lineage

### US-77.6 — Idempotent thesis submission and examiner control

#### Scenario: Thesis submission replay returns one receipt and examiner changes cannot swap bytes (BP-BLUEPRINT-0600-AC-001)
*   **Given** a thesis submission whose response was lost
*   **When** the exact submission is retried and examiner identities are swapped
*   **Then** one examined version and one version-bound receipt remain
*   **And** a current conflict-checked examiner assignment is required and exposes only purpose-bound identity and data
*   **And** changing the examiner cannot replace the examined bytes or grant wider research-data access

#### Scenario: Lost examiner receipt or missing viva stays pending, never invented complete (BP-BLUEPRINT-0601-AC-001)
*   **Given** an external examiner's receipt is lost or a required viva is omitted
*   **When** the review state is read
*   **Then** pending and recovery states are retained and no completed review is invented
*   **And** a conflicted examiner cannot accept the assignment
*   **And** a programme without external examination or viva creates neither by default

### US-77.7 — Defence record and decision vocabulary

#### Scenario: Defense record needs school-local interval and programme vocabulary (BP-BLUEPRINT-0602-AC-001)
*   **Given** a defence recorded with a mutable local time or an unapproved decision label
*   **When** the record is saved or a result is issued
*   **Then** the exact school-local interval, accommodation and programme vocabulary version are required
*   **And** actual attendance is recorded separately from the scheduled interval
*   **And** only the currently authorized examiner can issue the reasoned result, and scheduling or missing attendance alone cannot

### US-77.8 — Corrections bind to the examined version

#### Scenario: Correction against a superseded examined draft returns a version conflict (BP-BLUEPRINT-0603-AC-001)
*   **Given** corrections resubmitted against a draft that has been superseded
*   **When** the resubmission is processed, and separately when the same intent is replayed against its exact examined base
*   **Then** the superseded base returns a version conflict with all prior examined and corrected bytes retained
*   **And** the replay returns the same result
*   **And** wrong correction authority refuses without discarding any version

### US-77.9 — Research approval is not graduation

#### Scenario: Research approval does not grant graduation automatically (BP-BLUEPRINT-0604-AC-001)
*   **Given** the research is approved while graduation prerequisites are incomplete
*   **When** the board issues the result
*   **Then** only the immutable research result with source-bound reasons is recorded
*   **And** no award is granted automatically
*   **And** the award projection consumes that version only where the approved programme rule requires it

### US-77.10 — Publication provenance without false claims

#### Scenario: Unverified publication provenance is labelled and not claimed as validated (BP-BLUEPRINT-0605-AC-001)
*   **Given** a publication DOI or citation without independently verified external provenance
*   **When** it is entered
*   **Then** its evidence status is labelled unverified and BrightPath does not claim to have published or validated the work
*   **And** identifier, contributor roles, venue and provenance are retained independently of academic status
*   **And** no optional public disclosure activates without its separate purpose/audience grant

### US-77.11 — Reminders without manufactured noncompliance

#### Scenario: Reminder delivery failure never creates academic noncompliance (BP-BLUEPRINT-0607-AC-001)
*   **Given** a durable reminder for an exact approved due-work rule and a consented recipient
*   **When** the thesis reminder delivery fails, or consent changes, or the purpose is wrong
*   **Then** dispatch is denied or recorded as a delivery failure
*   **And** no academic noncompliance or missed-milestone finding is created

### US-77.12 — Capstones follow their own programme rules

#### Scenario: An undergraduate capstone label never weakens ethics or accessible assessment (BP-BLUEPRINT-0608-AC-001)
*   **Given** a project labelled undergraduate under an independently versioned capstone rule
*   **When** ethics, safety, privacy, IP, accessibility or integrity authority is missing and the activity proceeds
*   **Then** the affected activity is blocked despite the label
*   **And** duration and examiner requirements come from the rule rather than semester, year or internal-examiner examples

#### Scenario: Project presentation without an approved assessment result contributes no award (BP-BLUEPRINT-0609-AC-001)
*   **Given** a learner progressing through versioned proposal, effective supervisor assignment, permitted research/development, exact report submission and presentation
*   **When** the presentation finishes without an approved assessment result
*   **Then** no grade or award contribution occurs until the exact published rule includes it
*   **And** a missing predecessor authority leaves the relevant step pending

---

## Test Coverage Map

All rows below are generated from the ac_map of each graph task; D1 rows use the specification trace, D2 rows the pure policy helper spec, D3 rows the university domain services, D4 rows the API surface and D5 rows the acceptance spec.

| Scenario | Task | Requirement | AC | Executable anchor |
|---|---|---|---|---|
| Research proposal approval does not authorize collection or competency award | PRODUCT-D1-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0595-001 | BP-BLUEPRINT-0595-AC-001 | `SPEC-CASE requirement-trace` |
| Supervisor lacking qualification or with a conflict cannot approve supervision | PRODUCT-D1-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0596-001 | BP-BLUEPRINT-0596-AC-001 | `SPEC-CASE requirement-trace` |
| Proposal feedback is reasoned, minimal and appealable | PRODUCT-D1-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0597-001 | BP-BLUEPRINT-0597-AC-001 | `SPEC-CASE requirement-trace` |
| Ethics revocation stops new research collection before effect | PRODUCT-D1-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0598-001 | BP-BLUEPRINT-0598-AC-001 | `SPEC-CASE requirement-trace` |
| Collaborator draft access never exposes participant research data | PRODUCT-D1-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0599-001 | BP-BLUEPRINT-0599-AC-001 | `SPEC-CASE requirement-trace` |
| Thesis submission replay returns one receipt and examiner changes cannot swap bytes | PRODUCT-D1-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0600-001 | BP-BLUEPRINT-0600-AC-001 | `SPEC-CASE requirement-trace` |
| Lost examiner receipt or missing viva stays pending, never invented complete | PRODUCT-D1-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0601-001 | BP-BLUEPRINT-0601-AC-001 | `SPEC-CASE requirement-trace` |
| Defense record needs school-local interval and programme vocabulary | PRODUCT-D1-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0602-001 | BP-BLUEPRINT-0602-AC-001 | `SPEC-CASE requirement-trace` |
| Correction against a superseded examined draft returns a version conflict | PRODUCT-D1-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0603-001 | BP-BLUEPRINT-0603-AC-001 | `SPEC-CASE requirement-trace` |
| Research approval does not grant graduation automatically | PRODUCT-D1-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0604-001 | BP-BLUEPRINT-0604-AC-001 | `SPEC-CASE requirement-trace` |
| Unverified publication provenance is labelled and not claimed as validated | PRODUCT-D1-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0605-001 | BP-BLUEPRINT-0605-AC-001 | `SPEC-CASE requirement-trace` |
| Concurrent supervisor assignments at capacity are arbitrated atomically | PRODUCT-D1-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0606-001 | BP-BLUEPRINT-0606-AC-001 | `SPEC-CASE requirement-trace` |
| Reminder delivery failure never creates academic noncompliance | PRODUCT-D1-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0607-001 | BP-BLUEPRINT-0607-AC-001 | `SPEC-CASE requirement-trace` |
| An undergraduate capstone label never weakens ethics or accessible assessment | PRODUCT-D1-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0608-001 | BP-BLUEPRINT-0608-AC-001 | `SPEC-CASE requirement-trace` |
| Project presentation without an approved assessment result contributes no award | PRODUCT-D1-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0609-001 | BP-BLUEPRINT-0609-AC-001 | `SPEC-CASE requirement-trace` |
| Research proposal approval does not authorize collection or competency award | PRODUCT-D2-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0595-001 | BP-BLUEPRINT-0595-AC-001 | `JEST-CASE backend/src/common/graph-research-supervision-policy-helper.spec.ts::researchSupervisionPolicy BP-BLUEPRINT-0595-AC-001 Research proposal approval does not authorize collection or competency award` |
| Supervisor lacking qualification or with a conflict cannot approve supervision | PRODUCT-D2-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0596-001 | BP-BLUEPRINT-0596-AC-001 | `JEST-CASE backend/src/common/graph-research-supervision-policy-helper.spec.ts::researchSupervisionPolicy BP-BLUEPRINT-0596-AC-001 Supervisor lacking qualification or with a conflict cannot approve supervision` |
| Proposal feedback is reasoned, minimal and appealable | PRODUCT-D2-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0597-001 | BP-BLUEPRINT-0597-AC-001 | `JEST-CASE backend/src/common/graph-research-supervision-policy-helper.spec.ts::researchSupervisionPolicy BP-BLUEPRINT-0597-AC-001 Proposal feedback is reasoned, minimal and appealable` |
| Ethics revocation stops new research collection before effect | PRODUCT-D2-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0598-001 | BP-BLUEPRINT-0598-AC-001 | `JEST-CASE backend/src/common/graph-research-supervision-policy-helper.spec.ts::researchSupervisionPolicy BP-BLUEPRINT-0598-AC-001 Ethics revocation stops new research collection before effect` |
| Collaborator draft access never exposes participant research data | PRODUCT-D2-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0599-001 | BP-BLUEPRINT-0599-AC-001 | `JEST-CASE backend/src/common/graph-research-supervision-policy-helper.spec.ts::researchSupervisionPolicy BP-BLUEPRINT-0599-AC-001 Collaborator draft access never exposes participant research data` |
| Thesis submission replay returns one receipt and examiner changes cannot swap bytes | PRODUCT-D2-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0600-001 | BP-BLUEPRINT-0600-AC-001 | `JEST-CASE backend/src/common/graph-research-supervision-policy-helper.spec.ts::researchSupervisionPolicy BP-BLUEPRINT-0600-AC-001 Thesis submission replay returns one receipt and examiner changes cannot swap bytes` |
| Lost examiner receipt or missing viva stays pending, never invented complete | PRODUCT-D2-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0601-001 | BP-BLUEPRINT-0601-AC-001 | `JEST-CASE backend/src/common/graph-research-supervision-policy-helper.spec.ts::researchSupervisionPolicy BP-BLUEPRINT-0601-AC-001 Lost examiner receipt or missing viva stays pending, never invented complete` |
| Defense record needs school-local interval and programme vocabulary | PRODUCT-D2-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0602-001 | BP-BLUEPRINT-0602-AC-001 | `JEST-CASE backend/src/common/graph-research-supervision-policy-helper.spec.ts::researchSupervisionPolicy BP-BLUEPRINT-0602-AC-001 Defense record needs school-local interval and programme vocabulary` |
| Correction against a superseded examined draft returns a version conflict | PRODUCT-D2-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0603-001 | BP-BLUEPRINT-0603-AC-001 | `JEST-CASE backend/src/common/graph-research-supervision-policy-helper.spec.ts::researchSupervisionPolicy BP-BLUEPRINT-0603-AC-001 Correction against a superseded examined draft returns a version conflict` |
| Research approval does not grant graduation automatically | PRODUCT-D2-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0604-001 | BP-BLUEPRINT-0604-AC-001 | `JEST-CASE backend/src/common/graph-research-supervision-policy-helper.spec.ts::researchSupervisionPolicy BP-BLUEPRINT-0604-AC-001 Research approval does not grant graduation automatically` |
| Unverified publication provenance is labelled and not claimed as validated | PRODUCT-D2-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0605-001 | BP-BLUEPRINT-0605-AC-001 | `JEST-CASE backend/src/common/graph-research-supervision-policy-helper.spec.ts::researchSupervisionPolicy BP-BLUEPRINT-0605-AC-001 Unverified publication provenance is labelled and not claimed as validated` |
| Concurrent supervisor assignments at capacity are arbitrated atomically | PRODUCT-D2-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0606-001 | BP-BLUEPRINT-0606-AC-001 | `JEST-CASE backend/src/common/graph-research-supervision-policy-helper.spec.ts::researchSupervisionPolicy BP-BLUEPRINT-0606-AC-001 Concurrent supervisor assignments at capacity are arbitrated atomically` |
| Reminder delivery failure never creates academic noncompliance | PRODUCT-D2-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0607-001 | BP-BLUEPRINT-0607-AC-001 | `JEST-CASE backend/src/common/graph-research-supervision-policy-helper.spec.ts::researchSupervisionPolicy BP-BLUEPRINT-0607-AC-001 Reminder delivery failure never creates academic noncompliance` |
| An undergraduate capstone label never weakens ethics or accessible assessment | PRODUCT-D2-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0608-001 | BP-BLUEPRINT-0608-AC-001 | `JEST-CASE backend/src/common/graph-research-supervision-policy-helper.spec.ts::researchSupervisionPolicy BP-BLUEPRINT-0608-AC-001 An undergraduate capstone label never weakens ethics or accessible assessment` |
| Project presentation without an approved assessment result contributes no award | PRODUCT-D2-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0609-001 | BP-BLUEPRINT-0609-AC-001 | `JEST-CASE backend/src/common/graph-research-supervision-policy-helper.spec.ts::researchSupervisionPolicy BP-BLUEPRINT-0609-AC-001 Project presentation without an approved assessment result contributes no award` |
| Research proposal approval does not authorize collection or competency award | PRODUCT-D3-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0595-001 | BP-BLUEPRINT-0595-AC-001 | `JEST-CASE backend/src/university/university-authorization-context.helper.spec.ts::university authorization snapshot keeps ethics, safety, examination and accreditation authorities distinct from proposal approval` |
| Supervisor lacking qualification or with a conflict cannot approve supervision | PRODUCT-D3-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0596-001 | BP-BLUEPRINT-0596-AC-001 | `JEST-CASE backend/src/university/university-write.service.spec.ts::UniversityWriteService assignSupervisor keeps the proposal versioned but denies approval for a supervisor lacking current qualification or with a conflict` |
| Proposal feedback is reasoned, minimal and appealable | PRODUCT-D3-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0597-001 | BP-BLUEPRINT-0597-AC-001 | `JEST-CASE backend/src/university/university.service.spec.ts::UniversityService reviewProposal returns reasoned minimum-disclosure feedback only to an authorized audience and keeps the original outcome after correction` |
| Ethics revocation stops new research collection before effect | PRODUCT-D3-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0598-001 | BP-BLUEPRINT-0598-AC-001 | `JEST-CASE backend/src/university/university.service.spec.ts::UniversityService recordCollection fails before effect after ethics permission is revoked and exposes the required review` |
| Collaborator draft access never exposes participant research data | PRODUCT-D3-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0599-001 | BP-BLUEPRINT-0599-AC-001 | `JEST-CASE backend/src/university/university-write.service.spec.ts::UniversityWriteService draft access for a collaborator is partitioned from participant research data and keeps byte lineage` |
| Thesis submission replay returns one receipt and examiner changes cannot swap bytes | PRODUCT-D3-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0600-001 | BP-BLUEPRINT-0600-AC-001 | `JEST-CASE backend/src/university/university-exams.service.spec.ts::UniversityExamsService thesis submission replay returns one version-bound receipt and an examiner change cannot replace the examined bytes` |
| Lost examiner receipt or missing viva stays pending, never invented complete | PRODUCT-D3-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0601-001 | BP-BLUEPRINT-0601-AC-001 | `JEST-CASE backend/src/university/university-exams.service.spec.ts::UniversityExamsService keeps a lost examiner receipt and an omitted required viva pending and recoverable` |
| Defense record needs school-local interval and programme vocabulary | PRODUCT-D3-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0602-001 | BP-BLUEPRINT-0602-AC-001 | `JEST-CASE backend/src/university/university-exams.service.spec.ts::UniversityExamsService recordDefence requires the school-local interval, accommodation and programme vocabulary version` |
| Correction against a superseded examined draft returns a version conflict | PRODUCT-D3-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0603-001 | BP-BLUEPRINT-0603-AC-001 | `JEST-CASE backend/src/university/university-write.service.spec.ts::UniversityWriteService resubmitCorrection returns a version conflict for a superseded base and retains every prior version` |
| Research approval does not grant graduation automatically | PRODUCT-D3-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0604-001 | BP-BLUEPRINT-0604-AC-001 | `JEST-CASE backend/src/university/university.service.spec.ts::UniversityService issueResearchResult records only the research result and grants no award when graduation prerequisites are incomplete` |
| Unverified publication provenance is labelled and not claimed as validated | PRODUCT-D3-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0605-001 | BP-BLUEPRINT-0605-AC-001 | `JEST-CASE backend/src/university/university.service.spec.ts::UniversityService recordPublication labels unverified provenance and makes no BrightPath publication or validation claim` |
| Concurrent supervisor assignments at capacity are arbitrated atomically | PRODUCT-D3-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0606-001 | BP-BLUEPRINT-0606-AC-001 | `JEST-CASE backend/src/university/university-write.service.spec.ts::UniversityWriteService supervisor assignment at the versioned capacity limit is arbitrated atomically and honors a declared conflict` |
| Reminder delivery failure never creates academic noncompliance | PRODUCT-D3-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0607-001 | BP-BLUEPRINT-0607-AC-001 | `JEST-CASE backend/src/university/university-write.service.spec.ts::UniversityWriteService reminder delivery failure creates no academic noncompliance or missed-milestone finding` |
| An undergraduate capstone label never weakens ethics or accessible assessment | PRODUCT-D3-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0608-001 | BP-BLUEPRINT-0608-AC-001 | `JEST-CASE backend/src/university/university-courses-read.service.spec.ts::UniversityCoursesReadService capstone rule blocks an activity lacking ethics, safety, privacy, IP, accessibility or integrity authority despite an undergraduate label` |
| Project presentation without an approved assessment result contributes no award | PRODUCT-D3-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0609-001 | BP-BLUEPRINT-0609-AC-001 | `JEST-CASE backend/src/university/university-exams.service.spec.ts::UniversityExamsService capstone presentation without an approved assessment result contributes no grade or award` |
| Research proposal approval does not authorize collection or competency award | PRODUCT-D4-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0595-001 | BP-BLUEPRINT-0595-AC-001 | `JEST-CASE backend/src/university/university-role-reachability.spec.ts::university dashboard role reachability (INV-AUTHZ-002) denies collection and competency award on proposal approval alone and names the missing decision` |
| Supervisor lacking qualification or with a conflict cannot approve supervision | PRODUCT-D4-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0596-001 | BP-BLUEPRINT-0596-AC-001 | `JEST-CASE backend/src/university/university-write.controller.spec.ts::UniversityWriteController assignSupervisor returns SUPERVISOR_NOT_ELIGIBLE and binds approval to the examined proposal version` |
| Proposal feedback is reasoned, minimal and appealable | PRODUCT-D4-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0597-001 | BP-BLUEPRINT-0597-AC-001 | `JEST-CASE backend/src/university/university.controller.spec.ts::UniversityController reviewProposal denies an unexplained refusal, a stale version and an undisclosed conflict` |
| Ethics revocation stops new research collection before effect | PRODUCT-D4-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0598-001 | BP-BLUEPRINT-0598-AC-001 | `JEST-CASE backend/src/university/university.controller.spec.ts::UniversityController recordProgress records check-ins at the programme frequency without a quarterly default` |
| Collaborator draft access never exposes participant research data | PRODUCT-D4-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0599-001 | BP-BLUEPRINT-0599-AC-001 | `JEST-CASE backend/src/university/university-write.controller.spec.ts::UniversityWriteController denies a collaborator request for raw participant data despite draft access` |
| Thesis submission replay returns one receipt and examiner changes cannot swap bytes | PRODUCT-D4-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0600-001 | BP-BLUEPRINT-0600-AC-001 | `JEST-CASE backend/src/university/university-exams.controller.spec.ts::UniversityExamsController appointExaminer requires a current conflict-checked assignment with purpose-bound identity` |
| Lost examiner receipt or missing viva stays pending, never invented complete | PRODUCT-D4-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0601-001 | BP-BLUEPRINT-0601-AC-001 | `JEST-CASE backend/src/university/university-exams.controller.spec.ts::UniversityExamsController refuses a conflicted examiner and creates no external review or viva by default` |
| Defense record needs school-local interval and programme vocabulary | PRODUCT-D4-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0602-001 | BP-BLUEPRINT-0602-AC-001 | `JEST-CASE backend/src/university/university-exams.controller.spec.ts::UniversityExamsController issueDecision allows only the authorized examiner using the versioned vocabulary` |
| Correction against a superseded examined draft returns a version conflict | PRODUCT-D4-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0603-001 | BP-BLUEPRINT-0603-AC-001 | `JEST-CASE backend/src/university/university-write.controller.spec.ts::UniversityWriteController resubmitCorrection replays the same intent to the same result and refuses wrong correction authority` |
| Research approval does not grant graduation automatically | PRODUCT-D4-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0604-001 | BP-BLUEPRINT-0604-AC-001 | `JEST-CASE backend/src/university/university.controller.spec.ts::UniversityController issueResearchResult accepts only the current authorized board and an immutable reasoned version` |
| Unverified publication provenance is labelled and not claimed as validated | PRODUCT-D4-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0605-001 | BP-BLUEPRINT-0605-AC-001 | `JEST-CASE backend/src/university/university.controller.spec.ts::UniversityController recordPublication activates no public disclosure without its separate purpose and audience grant` |
| Concurrent supervisor assignments at capacity are arbitrated atomically | PRODUCT-D4-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0606-001 | BP-BLUEPRINT-0606-AC-001 | `JEST-CASE backend/src/university/university-write.controller.spec.ts::UniversityWriteController returns CAPACITY_EXCEEDED for the losing concurrent supervisor assignment` |
| Reminder delivery failure never creates academic noncompliance | PRODUCT-D4-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0607-001 | BP-BLUEPRINT-0607-AC-001 | `JEST-CASE backend/src/university/university-write.controller.spec.ts::UniversityWriteController denies reminder dispatch on changed consent or wrong purpose` |
| An undergraduate capstone label never weakens ethics or accessible assessment | PRODUCT-D4-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0608-001 | BP-BLUEPRINT-0608-AC-001 | `JEST-CASE backend/src/university/university-courses-read.controller.spec.ts::UniversityCoursesReadController takes capstone duration and examiner requirements from the versioned rule` |
| Project presentation without an approved assessment result contributes no award | PRODUCT-D4-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0609-001 | BP-BLUEPRINT-0609-AC-001 | `JEST-CASE backend/src/university/university-exams.controller.spec.ts::UniversityExamsController leaves a step pending when predecessor authority is missing and contributes only through the published award rule` |
| Research proposal approval does not authorize collection or competency award | PRODUCT-D5-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0595-001 | BP-BLUEPRINT-0595-AC-001 | `JEST-CASE backend/src/common/graph-research-supervision-acceptance.spec.ts::research supervision acceptance BP-BLUEPRINT-0595-AC-001 Research proposal approval does not authorize collection or competency award` |
| Supervisor lacking qualification or with a conflict cannot approve supervision | PRODUCT-D5-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0596-001 | BP-BLUEPRINT-0596-AC-001 | `JEST-CASE backend/src/common/graph-research-supervision-acceptance.spec.ts::research supervision acceptance BP-BLUEPRINT-0596-AC-001 Supervisor lacking qualification or with a conflict cannot approve supervision` |
| Proposal feedback is reasoned, minimal and appealable | PRODUCT-D5-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0597-001 | BP-BLUEPRINT-0597-AC-001 | `JEST-CASE backend/src/common/graph-research-supervision-acceptance.spec.ts::research supervision acceptance BP-BLUEPRINT-0597-AC-001 Proposal feedback is reasoned, minimal and appealable` |
| Ethics revocation stops new research collection before effect | PRODUCT-D5-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0598-001 | BP-BLUEPRINT-0598-AC-001 | `JEST-CASE backend/src/common/graph-research-supervision-acceptance.spec.ts::research supervision acceptance BP-BLUEPRINT-0598-AC-001 Ethics revocation stops new research collection before effect` |
| Collaborator draft access never exposes participant research data | PRODUCT-D5-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0599-001 | BP-BLUEPRINT-0599-AC-001 | `JEST-CASE backend/src/common/graph-research-supervision-acceptance.spec.ts::research supervision acceptance BP-BLUEPRINT-0599-AC-001 Collaborator draft access never exposes participant research data` |
| Thesis submission replay returns one receipt and examiner changes cannot swap bytes | PRODUCT-D5-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0600-001 | BP-BLUEPRINT-0600-AC-001 | `JEST-CASE backend/src/common/graph-research-supervision-acceptance.spec.ts::research supervision acceptance BP-BLUEPRINT-0600-AC-001 Thesis submission replay returns one receipt and examiner changes cannot swap bytes` |
| Lost examiner receipt or missing viva stays pending, never invented complete | PRODUCT-D5-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0601-001 | BP-BLUEPRINT-0601-AC-001 | `JEST-CASE backend/src/common/graph-research-supervision-acceptance.spec.ts::research supervision acceptance BP-BLUEPRINT-0601-AC-001 Lost examiner receipt or missing viva stays pending, never invented complete` |
| Defense record needs school-local interval and programme vocabulary | PRODUCT-D5-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0602-001 | BP-BLUEPRINT-0602-AC-001 | `JEST-CASE backend/src/common/graph-research-supervision-acceptance.spec.ts::research supervision acceptance BP-BLUEPRINT-0602-AC-001 Defense record needs school-local interval and programme vocabulary` |
| Correction against a superseded examined draft returns a version conflict | PRODUCT-D5-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0603-001 | BP-BLUEPRINT-0603-AC-001 | `JEST-CASE backend/src/common/graph-research-supervision-acceptance.spec.ts::research supervision acceptance BP-BLUEPRINT-0603-AC-001 Correction against a superseded examined draft returns a version conflict` |
| Research approval does not grant graduation automatically | PRODUCT-D5-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0604-001 | BP-BLUEPRINT-0604-AC-001 | `JEST-CASE backend/src/common/graph-research-supervision-acceptance.spec.ts::research supervision acceptance BP-BLUEPRINT-0604-AC-001 Research approval does not grant graduation automatically` |
| Unverified publication provenance is labelled and not claimed as validated | PRODUCT-D5-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0605-001 | BP-BLUEPRINT-0605-AC-001 | `JEST-CASE backend/src/common/graph-research-supervision-acceptance.spec.ts::research supervision acceptance BP-BLUEPRINT-0605-AC-001 Unverified publication provenance is labelled and not claimed as validated` |
| Concurrent supervisor assignments at capacity are arbitrated atomically | PRODUCT-D5-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0606-001 | BP-BLUEPRINT-0606-AC-001 | `JEST-CASE backend/src/common/graph-research-supervision-acceptance.spec.ts::research supervision acceptance BP-BLUEPRINT-0606-AC-001 Concurrent supervisor assignments at capacity are arbitrated atomically` |
| Reminder delivery failure never creates academic noncompliance | PRODUCT-D5-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0607-001 | BP-BLUEPRINT-0607-AC-001 | `JEST-CASE backend/src/common/graph-research-supervision-acceptance.spec.ts::research supervision acceptance BP-BLUEPRINT-0607-AC-001 Reminder delivery failure never creates academic noncompliance` |
| An undergraduate capstone label never weakens ethics or accessible assessment | PRODUCT-D5-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0608-001 | BP-BLUEPRINT-0608-AC-001 | `JEST-CASE backend/src/common/graph-research-supervision-acceptance.spec.ts::research supervision acceptance BP-BLUEPRINT-0608-AC-001 An undergraduate capstone label never weakens ethics or accessible assessment` |
| Project presentation without an approved assessment result contributes no award | PRODUCT-D5-BPB-RESEARCH-SUPERVISION | BP-BLUEPRINT-0609-001 | BP-BLUEPRINT-0609-AC-001 | `JEST-CASE backend/src/common/graph-research-supervision-acceptance.spec.ts::research supervision acceptance BP-BLUEPRINT-0609-AC-001 Project presentation without an approved assessment result contributes no award` |

### Research family catalogue: rows not yet registered

| Scenario | Requirement | Executable anchor |
|---|---|---|
| FR-025: only the school-named research-catalogue approver changes the catalogue | FR-025 | `JEST-CASE backend/src/university/research-catalogue/research-catalogue.spec.ts::refuses activate, revoke and list for anyone not named, writing nothing` |
| FR-025: nothing is admitted or bound | FR-025 | `JEST-CASE backend/src/university/research-catalogue/research-catalogue.http.spec.ts::with the unbound approver every route is 403 and nothing is written` |
| FR-026: an activation is explicit, single and replay-safe | FR-026 | `JEST-CASE backend/src/university/research-catalogue/research-catalogue.spec.ts::refuses a second live activation of the family` |
| FR-027: revocation appends and nothing is rewritten | FR-027 | `JEST-CASE backend/src/university/research-catalogue/research-catalogue.spec.ts::appends a revocation, rewrites nothing, and the family reads inactive` |
| FR-027: the database refuses a rewrite | FR-027 | `JEST-CASE backend/src/university/research-catalogue/research-catalogue.pglite.repo-contract.test.ts::research_family_activations refuses update, delete and truncate` |
| FR-028: history is scoped, paged and audited | FR-028 | `JEST-CASE backend/src/university/research-catalogue/research-catalogue.spec.ts::lists only this tenant and school, newest first, one page at a time` |

---

### Ethics approval and data grant screens (FR-035 to FR-038, PROVISIONAL)

Added 2027-01-01 (J011, J015): the write routes existed, but the named holder had no read to pick a project, approval, grant or recipient from, so each reference would have been typed. PROVISIONAL (the owner confirms before main).

Each read below takes `organization_id`, the school the session acts in, and answers only a person who holds the named capability at that school (feature 30 FR-058, FR-070). A role label, a nomination of another family, another school's nomination and a support session are refused. Each is keyset paged, at most 100 rows, and narrowed by tenant and that school.

- **FR-035 (ethics requests)**: `GET /university/research/ethics/requests` MUST answer the named holder of `research.ethics.approve` with title, stage and supervisor name only. `view=waiting` (the default) lists the projects of the school that hold a `referred_for_ethics` proposal transition and no current active ethics approval. `view=recorded` lists the projects that hold an active approval. A project whose researcher or protocol submitter is the caller (feature 30 FR-064) is listed in neither. A page may hold fewer rows than its limit while `next_cursor` is set.
- **FR-036 (approvals of a project)**: `GET /university/research/:id/ethics-approvals` MUST answer the same holder with that project's approvals.
- **FR-037 (grant issuer reads)**: For the named holder of `research.grant.issue` only: `GET /university/research/grants/projects` lists the school's projects that hold an `approved` proposal transition (title, stage, supervisor name), never one whose researcher or submitter is the caller; `GET /university/research/:id/grants` lists that project's data grants; `GET /university/research/:id/grant-recipients` lists the members who may hold a grant (FR-024), by name, never the caller.
- **FR-038 (writes)**: The ethics record and revoke and the data grant issue and revoke MUST, inside the writing transaction and after the school's approver lock, read the caller's live capability and this session's second factor again. Without a live factor they answer `SECURITY.STEP_UP.REQUIRED` and write nothing. A stored intent replays only for the person who made it; another person, school, act or content is an intent conflict. A stored answer is released again only to a person who still holds the capability at its school. A write that names a school answers not-found for a project of another school.

A research data grant opens one purpose to one holder. It carries no money, so it has no amount or currency column (PROVISIONAL).

| Scenario | Requirement | Executable anchor |
|---|---|---|
| FR-035: only the named ethics approver lists the requests of their school | FR-035 | `JEST-CASE backend/src/university/research-ethics-screens.FR-035.spec.ts::lists waiting requests to the named holder` |
| FR-036: the approvals of a project | FR-036 | `JEST-CASE backend/src/university/research-ethics-screens.FR-035.spec.ts::lists the approvals of a project to the named holder` |
| FR-037: only the named issuer lists projects, grants and recipients | FR-037 | `JEST-CASE backend/src/university/research-grant-screens.FR-037.spec.ts::lists approved projects to the named issuer` |
| FR-038: the writes read grant and second factor again | FR-038 | `JEST-CASE backend/src/university/research-ethics-screens.FR-035.spec.ts::refuses a record without a live second factor` |

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement Feature 77 from @features/feature-77-research-supervision.md on branch `feature/77-research-supervision`.

Follow layer order: D2 pure policy helper (backend/src/common/graph-research-supervision-policy-helper.ts + spec) -> D3 university module services and DTOs -> D4 API contract, OpenAPI and portal university pages -> D5 acceptance spec.
Map every Gherkin scenario in the Test Coverage Map to its anchor; make each anchor exist and pass in its canonical check (Docker-backed backend battery; run then check `node scripts/canonical-backend-verification.mjs`).
Rules: each authority is separate and deny-before-effect; no defaults from Blueprint examples; immutable versions with provenance; idempotent exact-byte submission; atomic per-supervisor capacity; tenant_id and leaf organization_id predicates plus relationship checks on every query (faculty/department are resource attributes, never nested scopes, ADR-006 decision 9); DTO + Swagger; migrations only; no hand-edited generated clients; keep services under 200 lines.
Resolve the OPEN write-path item before touching academic/research-projects.*. Do not enable any tertiary research row for FIRST_SCHOOL_PORTAL_V1; do not implement behavior not in this spec.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-RESEARCH-SUPERVISION.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPB-RESEARCH-SUPERVISION`: `backend/src/university/research-supervision.controller.ts`, `backend/src/university/research-supervision.helper.ts`, `backend/src/university/dto/research-supervision.dto.ts`

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check (D1 to D5 rows of the Test Coverage Map)
- [ ] migrations applied and reversible; OpenAPI + generated TypeScript and Dart clients regenerated and fresh
- [ ] isolation / authorization negative tests pass (other tenant, other department, student, supervisor, examiner, collaborator)
- [ ] UX states (loading, empty, error, denied, offline, pending-authority) + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated (rows stay disabled outside a tertiary profile)
- [ ] concurrency test proves zero capacity overruns; replay tests prove zero lost or duplicated versions
- [ ] canonical supervisor identity migrated; plain `document_url` and `grade` writes retired or contained
- [ ] every new table carries `tenant_id` and the leaf `organization_id` with composite same-leaf keys; no faculty- or department-level authorization scope or role row exists (schema review plus a sibling-leaf and cross-department negative test)
- [ ] write-path reconciliation recorded in the task catalogue before D3 starts

---

## Out of Scope

- TVET competency assessment, industry attachment, accreditor and employer attestation (`BP-TVET-COMPETENCY-001`, separate feature).
- Tertiary course registration, exams scheduling and transcripts beyond consuming `ResearchResult`.
- Research ethics board decision content, IP policy values and programme rules (owner and board decisions).
- File scanning vendor and storage lifecycle ([feature-73-provider-custody.md](feature-73-provider-custody.md)).
- Notification channel providers ([feature-75-provider-money-messages-identity.md](feature-75-provider-money-messages-identity.md)).
- Audit evidence export ([feature-78-security-audit.md](feature-78-security-audit.md)).
- Native app screens and offline progress notes in the first tertiary profile.
- Plagiarism detection and publication-venue verification.

## Release Status

| Row | FIRST_SCHOOL_PORTAL_V1 | Waiting on |
|-----|------------------------|------------|
| `BP-BLUEPRINT-0595-001` to `0609-001` (15 rows) | Disabled (`FULL_SCOPE_PROPOSAL_UNAPPROVED`); tertiary institutions are out of the profile | A tertiary profile; programme rules; ethics/IP policy; independent review |
| `BP-RESEARCH-001` family | Not listed in any V1 list; candidate only | Owner decision on a tertiary cohort |
| Post-launch | Research supervision, examination, capstones, publication records | Per-rule decisions and per-capability enablement |

**Activation blockers from the register (generated).** 15 of the 15 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? For `FIRST_SCHOOL_PORTAL_V1` the outcome is that no tertiary research capability is reachable; for a later tertiary profile the outcome is that each research authority is separate, versioned, deny-before-effect and traceable from requirement to recovery. PRODUCTION-COMPLETE for this release means the research routes are verified denied in production; it makes no claim about a tertiary cohort.

### 1. Specification integrity

- **Evidence this spec is the correct, current, complete-enough expression**: all 15 D1 ac_map entries map to verbatim Blueprint spans BP-SPAN-1009 to 1037 (Blueprint chapter 22), the `BP-RESEARCH-001` candidate wording in `PRODUCT_SPEC.md`, INV-AUTHZ and INV-CONC clauses, profile section 1 (tertiary out), and the live schema facts (`research_projects`, `thesis_submissions`, DVC pending helper). Example numbers are explicitly excluded as defaults. Conflicts are resolved or OPEN with decision ids.
- **Falsifiers**: a regulator or board mandates a different authority split (for example a single research committee issuing ethics and proposal approval); programme rules prove too varied to model as versioned rules; the independent review decides capstones belong to the competency feature; the first tertiary school needs offline field notes (then the offline boundary changes); the academic-module prototype cannot be wrapped from the university module.

### 2. Implementation conformance

| Requirement | Acceptance criterion | Decision | Implementation boundary | Independent evidence | Production signal | Recovery control |
|-------------|----------------------|----------|-------------------------|----------------------|-------------------|------------------|
| 0595 to 0598 | 0595-AC-001 to 0598-AC-001 | FR-001 to FR-008 | D2 helper; D3 university write/service/authorization; D4 controllers | Authority matrix, ethics-revocation test | `research_authority_denied_total`, collection-after-revocation alert (zero) | Urgent ethics revoke, flags off |
| 0599 to 0603 | 0599-AC-001 to 0603-AC-001 | FR-009 to FR-015 | D3 write/exams/invigilator services | Replay, swap, pending-state and version-conflict tests | `version_conflict_total`, `review_pending_age_seconds` | Reappoint examiner, supersede result, resubmit |
| 0604, 0605 | 0604-AC-001, 0605-AC-001 | FR-016, FR-017 | D3 registrar/service; D4 controller | No-automatic-award test, provenance labelling test | Award-without-rule alert (zero) | Superseding result, label correction |
| 0606, 0607 | 0606-AC-001, 0607-AC-001 | FR-018, FR-019 | D3 chair sections, pending helper | Concurrency test at capacity; delivery-failure test | `supervisor_capacity_conflict_total`, `reminder_delivery_failed_total` | Reassign, resend |
| 0608, 0609 | 0608-AC-001, 0609-AC-001 | FR-020, FR-021 | D3 courses-read, leader helper; D4 controllers | Capstone rule tests | Zero award contributions without rule | Rule version fix, flags off |

Detected by the signals above; contained by the profile gate, per-capability flags and the urgent ethics-revocation control; reversed by disabling flags while additive tables and legacy endpoints remain intact until the contract migration step.

### 3. Completion path

- **IMPLEMENTED**: every D2 to D5 anchor exists as code in the declared files.
- **VERIFIED**: anchors pass in the canonical battery on the exact tree with mutation proofs.
- **CODE-CONVERGED**: frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H.
- **RELEASE-READY**: artifact, migrations (supervisor identity unification, legacy import), configuration and runbooks ready; profile lists all rows disabled.
- **PRODUCTION-COMPLETE**: deployed; research routes verified denied in the first-school profile; no unexpected traffic; follow-ups owned.
- **FIXED-NOT-LIVE** owner actions to name: academic board and counsel decisions on ethics, IP and conflict rules (LB-07, LB-08); programme rules per tertiary school; graph scope extension for the academic module prototype. None may be reported closed until recorded.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
