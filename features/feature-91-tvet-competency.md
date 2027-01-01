# Feature: TVET Competency (versioned units, accreditor-rule composition, independent assessors, truthful progress, no automatic award)

**Feature ID:** 91
**BrightPath feature:** BPB-TVET-COMPETENCY
**Branch pattern:** `feature/91-tvet-competency`
**Status:** Draft
**Created:** 2026-10-09
**Input:** A TVET institution authors immutable competency-unit versions, records independent assessor component outcomes under the exact accreditor rule, keeps every attempt, and shows learners truthful progress where unassessed, missing, pending, conflicted and invalidated evidence are never counted as failure and no award is issued automatically.
**Graph tasks:** PRODUCT-D1-BPB-TVET-COMPETENCY (spec) · PRODUCT-D2..D5-BPB-TVET-COMPETENCY (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): no cross-feature edge; always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): [feature-94](feature-94-workflow-contract.md) (transition contract, identifiers); [feature-96](feature-96-workflow-identity-enrolment.md) (learner enrolment and staff identity); [feature-92](feature-92-tvet-placement.md) (placement outcome as one evidence source); BPA-ACADEMIC-STRUCTURE (programme and accreditor rule versions), BPB-INSTITUTION-MODEL (institution types), BPA-PRINCIPAL-CAPABILITIES (assessor qualification grants).
**Related:** PRODUCT_SPEC `BP-BLUEPRINT-0610-001` .. `BP-BLUEPRINT-0616-001`, `BP-TERTIARY-COMPETENCY-UNIT-VERSION-001` (derived carriers BP-CAND-0611, BP-CAND-0612; prerequisites `BP-BLUEPRINT-0502-001`, `0498-001`, `0499-001`); BLUEPRINT.md section 22.3 (lines 5622-5688) and section 19; FIRST_SCHOOL_PORTAL_V1 sections 1 and 5 (TVET and competency records out of profile); owner decisions LB-04, LB-07-ACADEMIC pattern (no invented scale/weight/pass mark); ADR-006; `INV-VERIFY-013`.

---

## User Stories

### US-91.1: Keep unassessed, missing, pending, conflicted and invalidated evidence distinct
**As a** TVET instructor and registrar  
**I want to** learners with no, late, awaited, disputed or voided assessment evidence to be shown in their own states  
**So that** none of them is silently counted Not Yet Competent or failed, and reports carry no fabricated completed denominator

**Priority:** P1  
**Independent test:** Create learners with a missing, a pending and an invalidated assessment: the projection lists three distinct states, the assessed-failure count is unchanged, and the report denominator names what is excluded  
**Acceptance scenarios:** see ### US-91.1 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-BLUEPRINT-0610-AC-001`

### US-91.2: Version learning components, required evidence and hours without example defaults
**As a** curriculum editor  
**I want to** record required and observed theory/practical hours or outcome evidence with exact units and source versions  
**So that** a plan with different durations never falls back to 40/80 hours and attendance totals never prove competence

**Priority:** P1  
**Independent test:** Configure a unit with 25 theory and 60 practical hours (and another with outcomes only): progress and certification use exactly those values; a unit with no duration rule yields no fallback  
**Acceptance scenarios:** see ### US-91.2 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-BLUEPRINT-0611-AC-001`

### US-91.3: Compose theory and practical assessment under the accreditor rule and accommodations
**As a** assessor and accessibility officer  
**I want to** assessment components, alternatives (written, oral, practical) and accommodations applied exactly as the competency rule says  
**So that** a practical-only unit is assessable, an accessible alternative keeps the required evidence and assessor authority, and an unapproved composition is refused

**Priority:** P1  
**Independent test:** Configure a practical-only rule and a written-plus-oral alternative with an approved accommodation: assessment follows each rule; a composition missing approval is refused  
**Acceptance scenarios:** see ### US-91.3 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-BLUEPRINT-0612-AC-001`

### US-91.4: Record independent assessor outcomes and derive the result from versioned rules
**As a** qualified assessor  
**I want to** immutable component outcomes in the accreditor vocabulary by an independently authorized assessor, with NestJS deriving the overall result  
**So that** an accreditor rule unlike the illustrative AND works, a non-independent assessor is detected, and no client can submit a derived result

**Priority:** P1  
**Independent test:** Configure a "two of three components" rule: the server derives the result from the recorded component versions; the same person as trainer and sole assessor is refused as non-independent  
**Acceptance scenarios:** see ### US-91.4 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-BLUEPRINT-0613-AC-001`

### US-91.5: Retain every reassessment attempt with support, safety, cost and appeal policy
**As a** learner and assessor  
**I want to** reassessment under the approved attempt, time, cost and safety limits with accessible remedial support and an appeal route  
**So that** exhausted limits create no unlimited retries, and a replay of an old attempt overwrites nothing

**Priority:** P2  
**Independent test:** Exhaust the approved attempt limit and replay attempt 1: the replay returns the same attempt, a further attempt is refused with the appeal route offered, and all attempts remain visible  
**Acceptance scenarios:** see ### US-91.5 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-BLUEPRINT-0614-AC-001`

### US-91.6: Display progress with complete denominators and truthful states
**As a** learner and instructor  
**I want to** a competency dashboard showing the exact denominator and source version and separate counts for unassessed, pending and invalidated evidence  
**So that** missing entries are never rendered as assessed failures and the percentage can be audited

**Priority:** P1  
**Independent test:** Open a dashboard with unassessed and invalidated evidence: it shows "18 competent of 25; 4 not yet assessed; 2 pending; 1 invalidated" with the rule version, and no failure count rises  
**Acceptance scenarios:** see ### US-91.6 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-BLUEPRINT-0615-AC-001`

### US-91.7: Decide competency awards from exact programme rules, never automatically
**As a** authorized award authority  
**I want to** award eligibility evaluated from the approved programme/accreditor rule and an award recorded only by an authorized human decision  
**So that** completing an example list of competencies issues no certificate or award on its own

**Priority:** P2  
**Independent test:** Complete every competency in a fixture list with no award rule in force: eligibility shows "no rule", nothing is issued; with a rule in force the award needs a recorded decision  
**Acceptance scenarios:** see ### US-91.7 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-BLUEPRINT-0616-AC-001`

### US-91.8: Author immutable competency-unit versions before programme assembly
**As a** authorized curriculum editor  
**I want to** create or supersede one same-leaf draft competency-unit version with its versioned outcomes, required evidence and applicable components under the selected rule  
**So that** a unit can exist before any programme references it, programmes own exact version references, and prior learner evidence stays bound to its original rule

**Priority:** P1  
**Independent test:** Author units under two accreditor fixtures (including practical-only): no universal vocabulary is inserted; a stale base, missing provenance, wrong-school evidence reference or concurrent supersession conflicts; replay returns the one version; earlier learner evidence is not reclassified  
**Acceptance scenarios:** see ### US-91.8 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-TERTIARY-COMPETENCY-UNIT-VERSION-AC-001`

---

## Requirements

### Functional Requirements

- **FR-001** (`BP-BLUEPRINT-0610-001`): The competency projection MUST keep these states distinct and never coerce any of them to the vocabulary value `Not Yet Competent` or to an assessed failure: `unassessed`, `missing` (expected evidence not received), `pending` (assessment scheduled/awaited), `conflicted` (assessors disagree or evidence disputed), `invalidated` (evidence voided, prior record retained); an assessed outcome uses the accreditor vocabulary value.
- **FR-002** (`BP-BLUEPRINT-0610-001`): Creating an assessment row or enrolling a learner MUST NOT default `overall_result` to a failure value; a learner with no recorded component outcome MUST project as `unassessed`/`pending`/`missing`, and reports MUST NOT invent a completed denominator to fill a table.
- **FR-003** (`BP-BLUEPRINT-0611-001`): A competency unit version MUST be able to declare required and observed theory/practical hours or outcome evidence with explicit units and the source rule version; a missing duration rule MUST yield no value, not a 40/80-hour (or any) fallback, in progress or certification calculations.
- **FR-004** (`BP-BLUEPRINT-0611-001`): Reaching an attendance or hours total MUST NOT by itself prove competence; competence is established only by the recorded assessment components under the effective rule.
- **FR-005** (`BP-BLUEPRINT-0612-001`): The effective competency rule version MUST define the required components (theory, practical, others), permitted evidence forms (written, oral, practical alternatives), accommodations, assessor authority and composition; "both theory and practical competent" MUST NOT be a universal rule and a practical-only or differently composed rule MUST be assessable.
- **FR-006** (`BP-BLUEPRINT-0612-001`): An accessible alternative or accommodation MUST preserve the required evidence and assessor authority and MUST be recorded with its approval; a composition or accommodation lacking approval, or a hard-coded both-competent assumption, MUST be refused.
- **FR-007** (`BP-BLUEPRINT-0613-001`): Only a currently qualified and independently authorized assessor MAY create an immutable component outcome in the exact accreditor vocabulary; independence (trainer vs assessor, conflicts of interest, required second assessor) MUST be enforced from the rule and detected when violated.
- **FR-008** (`BP-BLUEPRINT-0613-001`): NestJS MUST derive the overall result from the immutable component outcome versions and the effective composition rule version; client-submitted derived results, substituted assessor identity or key/evidence MUST NOT replace them; the derivation MUST record the rule version used.
- **FR-009** (`BP-BLUEPRINT-0614-001`): Reassessment MUST be governed by the approved attempt, time, cost and safety policy with accessible remedial support and an appeal route; every attempt MUST have a stable identity with assessor and evidence provenance and MUST never be overwritten in place; exhausted limits MUST NOT create unlimited retries.
- **FR-010** (`BP-BLUEPRINT-0614-001`): Replaying an old attempt MUST return that same attempt with its assessor/evidence history intact; cost and safety conditions (for example a fee or a hazard precondition) MUST be evaluated from policy, never assumed.
- **FR-011** (`BP-BLUEPRINT-0615-001`): The authorized learner and instructor projection MUST show the exact denominator and source/rule version and the separate counts of competent, not-yet-competent, unassessed, missing, pending, conflicted and invalidated; the percentage MUST be defined by a stated formula and MUST NOT treat missing entries as assessed failures (the Blueprint figures 25/18/7/72% are an example).
- **FR-012** (`BP-BLUEPRINT-0616-001`): Award eligibility MUST be evaluated from the exact approved programme/accreditor rule version (which may require all named competencies); with no rule in force the result MUST be "no rule", and no certificate or award MUST be issued automatically by completing a competency list.
- **FR-013** (`BP-BLUEPRINT-0616-001`): An award MUST require a recorded decision by an authorized human with the rule version and evidence set; correction or withdrawal appends a superseding record; certificate/document issuance is a separate governed transition outside this feature.
- **FR-014** (`BP-TERTIARY-COMPETENCY-UNIT-VERSION-001`): An authorized curriculum editor MUST be able to create or supersede one immutable same-leaf draft competency-unit version containing versioned learning outcomes, required evidence and the applicable theory/practical (or other) components under the selected curriculum/accreditor rule; unit definition MUST NOT record a learner assessment or award.
- **FR-015** (`BP-TERTIARY-COMPETENCY-UNIT-VERSION-001`): A unit MAY be authored before programme assembly (an empty permitted catalogue can hold it); programme versions own their exact references to unit versions; creating or revising a definition MUST NOT automatically reclassify earlier learner evidence, which stays bound to its original outcome and rule.
- **FR-016** (`BP-TERTIARY-COMPETENCY-UNIT-VERSION-001`): Missing provenance, a wrong-school evidence reference, incompatible units, a stale base version or a concurrent supersession MUST be refused or reported as a conflict; replay with the same `intent_id` MUST preserve exactly one version; no universal theory-plus-practical, hours or pass vocabulary is inserted.
- **FR-017** (`BP-BLUEPRINT-0612-001`): A competency rule version and a competency outcome invalidation MUST each begin as an immutable, same-leaf creator request that has no effect until one independent reviewer approves or rejects it; the request names its author as the authenticated requester (who MUST be current staff of the leaf school), carries reason, evidence reference and effective window, and the reviewer acts on the stored request only. Only a person the institution has named as approver for that request family MAY review it or read the family's requests, rule history and invalidation reviews; no role label grants this, nobody reviews their own request, and with no named approver the step is refused. Effect, review and audit record commit together or not at all; a rejection creates no effect; an identical retry returns the first receipt and a changed one is a conflict; requests and reviews are never updated or deleted. A requester MAY read their own requests without approver authority; every list is paged at most 100.
- **FR-018** (`BP-BLUEPRINT-0612-001`): An approved competency rule version MUST be appended to its rule stream bound to the exact same-leaf programme and certification rule version it was mapped from, with the mapping and source evidence, approver and superseded version recorded; a missing or foreign source, a stale base version or a rule key already bound to another programme MUST be refused, no vocabulary or limit is supplied by code, and no earlier unit, attempt, outcome or award is reclassified. Reviewer history MUST be read per programme and rule key, newest first, paged at most 100.
- **FR-019** (`BP-BLUEPRINT-0612-001`): A published rule version MUST NOT be adopted by a new unit version or used for a new award evaluation before its effective start or from its effective end, and an unreadable window MUST be refused without falling back to another version; evidence already recorded keeps reading the rule version it is bound to.
- **FR-020** (`BP-BLUEPRINT-0610-001`): An outcome invalidation MUST append a record bound to the exact outcome and the rule version it was recorded under, effective no later than approval and without an end; the original outcome is retained unchanged; the learner concerned MUST NOT approve it, and the audit record MUST mark downstream review as required. A second invalidation of the same outcome is a conflict.
- **FR-021** (`BP-BLUEPRINT-0610-001`): The downstream human review of an invalidation MUST be an appended receipt with reason, evidence and follow-up reference by a named approver who is neither the recording assessor nor the learner; it changes no outcome or award, identical retry returns the same receipt, and the reader shows the invalidation as review-required or recorded with its receipts paged at most 100.
- **J160-AUTHORITY-DATA** (`BP-BLUEPRINT-0612-001`; INV-AUTHZ-600; PROVISIONAL, owner to confirm): a regulator authority version, an accreditor vocabulary version and (J160-CERTIFICATION-SOURCE) a certification rule version are data the institution copies from the regulator's or accreditor's document. (AC1) `tvet.regulator_authority.read|version` and `tvet.accreditor_vocabulary.read|version` MUST be named school capabilities the school's administrator may give, beside `tvet.certification_rule.read|version`; `.version` needs a proven second factor. A role label admits nobody. (AC2) A version MUST be drafted by one person and published by another; the draft is never changed, the publication names the draft digest the publisher reviewed and the base version is compared again in the publishing transaction. The single-person write routes of FR-006 and FR-007 refuse. (AC3) The document's reference and date MUST be given, and every screen that shows a version says "recorded by the school" and never says that the regulator or accreditor verified it. Tests: `backend/src/institution-rules/institution-rules-drafts.repo-contract.test.ts`, `apps/portal/src/pages/tvet/authority-rules/AuthorityDrafts.J160.test.tsx`, `apps/portal/src/pages/tvet/authority-rules/AuthorityRulesMenu.J160.test.tsx`.
- **J160-CERTIFICATION-SOURCE** (PROVISIONAL, owner to confirm): a certification rule version is drafted by one person and published by another, exactly as J160-AUTHORITY-DATA; the drafter is recorded as `created_by` and the programme is picked from a paged list of the school's programmes.
- **J160 acceptance scenarios** (PROVISIONAL, owner to confirm):
  - Scenario: a second person rejects a draft. Given a newest unpublished draft, when a holder who did not write it rejects it with a reason, then the draft ends, stays on record with the reason, is not offered again and can never be published, and a new draft may follow.
  - Scenario: the author never rejects. When the author asks to reject the own draft, then it is refused. The author may withdraw it with a reason; nobody else may withdraw it.
  - Scenario: only the newest draft is published. Given two drafts of one subject, then only the newer one can be published or rejected; the older one is shown as out of date and its author may only withdraw it. A newer draft that was rejected or withdrawn does not bring the older one back.
  - Scenario: a stale draft. Given a version was published after a draft was written, when anyone publishes or rejects that draft, then the answer is 409 and the only act is the author's withdrawal.
  - Scenario: one intent per act. Every draft, publication, rejection and withdrawal stores its intent with person, school, act and content in the writing transaction. The same intent with the same content answers the stored result; with other content, person or act it is refused.
  - Scenario: the grant ends while the request waits. The grant and the second factor are read again in the writing transaction; a refusal there writes nothing and releases the Idempotency-Key.
- **FR-022** (`BP-BLUEPRINT-0613-001`): An assessor qualification MUST be granted or withdrawn only through the FR-017 request and review (family `competency_assessor_qualifications`): the assessor concerned MUST NOT draft or decide it, the staff member and any named rule version MUST belong to the same leaf school, the target (rule version, unit key or both), the validity window and the external flag are the values the request carries and none is computed or defaulted, and a grant is appended with the reviewer as grantor. A withdrawal is an appended record naming one grant and its own effective instant; a second withdrawal of the same grant is a conflict; no grant row is updated or deleted.
- **FR-023** (`BP-BLUEPRINT-0613-001`): Where the rule requires a qualification, recording an outcome MUST count only grants whose window contains the transaction time and that have no withdrawal in force at that time; a pending or rejected request never qualifies, the newest grant has no precedence, and grants recorded before this lifecycle keep the meaning they had. This lifecycle rewrites no stored outcome or award; what a withdrawal means for them is not decided by this requirement.
- **FR-017** (`BP-BLUEPRINT-0614-001`, `BP-BLUEPRINT-0616-001`): While no published operation reads a learner's attempt history, a learner's award-decision history, a rule version or a learner's accommodations, the portal MUST state that the read is not available, MUST send no request for it, MUST NOT present the missing history as empty or complete, and MUST NOT take a decision base, rule or accommodation from it. The history screens MUST say "not available" (never "no attempt" or "no decision" for an unread history); the assessment dialog MUST say that previously approved accommodations are not listed, and MUST show each approval the server did return as a chip with its approval reference. *Verified by:* `apps/portal/src/tests/bindings-1/`.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0610-001`, `BP-BLUEPRINT-0611-001`, `BP-BLUEPRINT-0612-001`, `BP-BLUEPRINT-0615-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-BLUEPRINT-0613-001`, `BP-BLUEPRINT-0614-001`, `BP-BLUEPRINT-0616-001`, `BP-TERTIARY-COMPETENCY-UNIT-VERSION-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- TVET and competency records are outside FIRST_SCHOOL_PORTAL_V1 (primary/secondary day school; "Transcripts, GPA, competency records" are listed as not collected). All eight rows are `FULL_SCOPE_PROPOSAL_UNAPPROVED`; this spec defines the contract for a later TVET release profile.
- The competency rule (vocabulary, components, composition, accommodations, attempt/time/cost/safety limits, appeal policy, award rule) is institution/accreditor data supplied per programme version; no vocabulary, hours or pass mark is invented here. Binary Competent/Not Yet Competent, 40/80 hours and "25/18/7/72%" are non-normative examples.
- Learners are enrolled in a programme version (`student_program_enrollments`); assessors are staff with a current qualification/assignment grant to the unit (`tvet_unit_instructor_assignments` is the existing assignment table).
- Certificate and document issuance, transcript projection and recognition are separate governed transitions (see feature 90 and the issuance features); this feature only decides eligibility and records an authorized award decision.
- The institution is a tenant with leaf schools (ADR-006); a unit version is owned by one leaf school.

## Edge Cases

- Learner enrolled mid-programme with prior learning: evidence imported from elsewhere is `pending` until an authorized assessor recognises it; it is never auto-competent.
- Assessor later found unqualified: their outcomes become `invalidated` with the prior record retained; the learner re-enters `pending`, not `Not Yet Competent`.
- Two assessors record different component outcomes: state `conflicted` until an authorized adjudicator resolves with reason; derivation does not run on conflicted components.
- Rule version changes between assessment and derivation: the derivation uses the version captured when the components were recorded unless an authorized re-adjudication under the new version is recorded; stale adjudication is refused.
- Practical-only unit assessed with a theory result submitted anyway: the extra component is rejected by the rule, not silently stored.
- Accessible alternative requested without an approval record: refused with the missing approval named.
- Attempt limit reached on the last allowed day: the next attempt is refused; the appeal route is shown; no extra attempt is created by clock skew.
- Unit version superseded while learners are mid-unit: their evidence stays bound to the version they started under; moving them is an explicit, recorded transition.
- Programme with zero units: the denominator is 0 and the dashboard says "no competencies defined", not 0% or 100%.
- Unit definition referencing evidence from another leaf school: refused (wrong-school reference).
- Concurrent supersession of the same unit by two editors: one succeeds, the other receives the stale-base conflict.

## Success Criteria

- **SC-001**: For each of the eight acceptance criteria D2-D5 anchors pass; each PRODUCT_SPEC acceptance case is a named scenario and map row.
- **SC-002**: No code path sets an overall result without a derivation record naming the rule version; static check finds zero literal `competent`/`not_yet_competent` comparisons outside the vocabulary-driven derivation helper.
- **SC-003**: A property test over (state x vocabulary x rule) shows that counts of competent + not-yet-competent + unassessed + missing + pending + conflicted + invalidated always equal the denominator.
- **SC-004**: Replay of any create/supersede/outcome/attempt request with the same `intent_id` yields the same record (100% of the randomized cases).
- **SC-005**: Zero automatic awards: a fixture completing every competency without a decision produces no award or certificate record.

---

## Data Ownership & Isolation

Competency units, versions, outcomes, attempts and awards belong to one tenant and one leaf school. NestJS predicates tenant plus leaf-school plus resource on every read and write and checks the actor's relationship (assigned assessor, enrolled learner, curriculum editor grant) rather than a role label; Prisma bypasses RLS (CLAUDE.md rules 8, 10).

| Rule | Requirement |
|------|-------------|
| **Curriculum editor** | creates/supersedes unit versions only in their leaf school and under a selected rule version they are authorized for. |
| **Assessor** | records component outcomes only for units they are currently assigned/qualified for and for learners in that scope; independence rule enforced; cannot edit or delete an outcome. |
| **Learner** | sees only their own projection (states, counts, attempts) and reasons; cannot see other learners or assessor notes beyond what policy allows. |
| **Award authority** | a configured authority distinct from the assessor of record for the same learner/unit where the rule requires separation; decision needs current authority. |
| **Cross-school / cross-tenant** | unit, learner or evidence ids from another leaf school or tenant answer the same generic not-found; wrong-school evidence references are refused at write. |
| **Platform operator** | no school-content capability. |
| **Denial logging** | denials logged without learner names, outcomes or evidence payloads. |

## Key Entities

- **CompetencyUnit / CompetencyUnitVersion**: stable `unit_key` with immutable versions: learning outcomes, required evidence, applicable components, optional hours/outcome requirements with units, rule version reference, base version, supersedes link, state (`draft|published|superseded`).
- **CompetencyRuleVersion**: accreditor/programme rule: vocabulary, components, composition expression, accommodations, attempt/time/cost/safety limits, appeal policy, award rule; versioned data, not code.
- **ProgrammeUnitReference**: programme version -> exact unit version reference.
- **ComponentOutcome**: immutable assessor outcome for one component of one attempt in the rule vocabulary, with assessor, evidence references and rule version.
- **Attempt**: stable-identity assessment attempt grouping component outcomes, policy snapshot (limits, cost, safety), support offered, appeal state.
- **CompetencyProjection**: derived record: state per learner/unit (`unassessed|missing|pending|conflicted|invalidated|assessed`), derivation record (rule version, component versions), never user-writable.
- **Accommodation**: approved alternative/accommodation record bound to learner, unit and rule.
- **AwardEligibility / AwardDecision**: read-only evaluation under a rule version and an authorized immutable human decision with supersession.

---

## API Requirements

Existing TVET routes are listed with their target change; new names are proposed until LB-09 assigns `catalogue_operation_id`s. DTOs are class-validator DTOs with Swagger decorators; lists are paged at most 100; mutating calls carry `intent_id`, `base_version` and an idempotency key; generated TypeScript/Dart clients are regenerated, never hand-edited.

| Method | Endpoint | Auth / predicate | DTO and response | Errors, idempotency, limits |
|--------|----------|------------------|------------------|-----------------------------|
| `POST` | `/tvet/competency-units/:unitKey/versions` (proposed; replaces in-place `PATCH`/`DELETE` of `/tvet/competency-units/:id`) | Curriculum editor grant, leaf-school predicate, rule version authorized | Body: outcomes, evidence, components, optional hours with units, `rule_version_id`, `base_version`, `intent_id`; returns the immutable version | 409 stale base / concurrent supersession; 400 missing provenance; 422 wrong-school reference; idempotent |
| `GET` | `/tvet/competency-units` and `/:id` (existing) | Tenant + leaf-school; catalogue may be empty | Paged (<= 100) versions with state and rule reference | Empty catalogue is a valid answer |
| `POST` | `/tvet/attempts/:attemptId/components` (proposed; replaces `POST /tvet/assessments`) | Qualified, independent assessor for the unit/learner | Body: component key, vocabulary value, evidence refs, `intent_id`; returns immutable ComponentOutcome | 403 `COMPETENCY.ASSESSOR_NOT_INDEPENDENT` / `NOT_QUALIFIED`; 422 component not in rule; no PATCH/DELETE of outcomes |
| `POST` | `/tvet/students/:studentId/units/:unitKey/attempts` (proposed) | Assessor or registrar; policy check | Opens a new attempt under the policy limits with support offer | 409 `COMPETENCY.ATTEMPTS_EXHAUSTED` with appeal route; replay returns same attempt |
| `POST` | `/tvet/accommodations` (proposed) | Accessibility officer / authorized approver | Records approved alternative for learner + unit + rule | Idempotent; approval required before use |
| `GET` | `/tvet/students/:studentId/progress` (existing) | Learner (own), instructor/registrar (scope) | Projection: denominator, rule/source version, counts per state, per-unit rows (paged <= 100), derivation references | Total completeness only on a stable snapshot; no fabricated percentage when denominator is 0 |
| `GET` | `/tvet/students/:studentId/awards/eligibility` (proposed) | Award authority / registrar | Eligibility under the rule version or "no rule" | Read NONE; never issues |
| `POST` | `/tvet/students/:studentId/awards/decisions` (proposed) | Configured award authority | Body: rule version, evidence set, reason, `base_version`, `intent_id` | Idempotent; appeal/correction appends a superseding decision |

**Current-state delta (verified in the live repo):** `TvetAssessmentsService.createCompetencyAssessment` derives `overall_result` as `competent` only when both `theory_result` and `practical_result` equal `competent` and otherwise `not_yet_competent` (a hard-coded AND; the column also defaults to `not_yet_competent`); assessments can be edited (`PATCH`) and deleted (`DELETE`); `queryCompetencyProgressCounts` partitions units into competent, not-yet-competent and not-assessed using the latest assessment per unit, so pending, missing, conflicted and invalidated states do not exist; `competency_units` carry `theory_hours`/`practical_hours` defaulting to 0 and a required `program_id` (a unit cannot exist before a programme) with a unique `(tenant_id, unit_code)`; `CompetencySummaryPage` shows the unit catalogue only, with no assessment or completion state.
**Rate limits (provisional per-actor defaults, versioned profile values recalibrated by LB-34 before any TVET profile lists these rows; `429` with `Retry-After`; retries reuse `intent_id` so a throttled request never becomes a second attempt):** unit-version create/supersede 30/min per editor; component outcomes 120/min per assessor; attempt opening 30/min per assessor or registrar; award decisions 30/hour per award authority; progress and eligibility reads 120/min per principal.
**Error codes (extend registry):** `COMPETENCY.ASSESSOR_NOT_INDEPENDENT`, `COMPETENCY.ASSESSOR_NOT_QUALIFIED`, `COMPETENCY.COMPONENT_NOT_IN_RULE`, `COMPETENCY.ATTEMPTS_EXHAUSTED`, `COMPETENCY.ACCOMMODATION_UNAPPROVED`, `COMPETENCY.RULE_VERSION_STALE`, `COMPETENCY.UNIT_VERSION_CONFLICT`, plus `WORKFLOW.*`.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

**Portal (MUI v7), TVET area (`CompetencyUnits`, `CompetencyUnitDialog`, `CompetencyAssessments`, `CompetencyAssessmentDialog`, `CompetencySummaryPage`, `TVETDashboard`):** (1) Units list with version chips and a **New version** action (edit-in-place removed); the unit dialog shows outcomes, evidence, components, optional hours with units and the rule version, with provenance fields required; (2) Assessment dialog showing only the components in the rule, the vocabulary values from the rule, independence warnings and accommodation selection; (3) Learner/instructor **Progress** page with a denominator header ("25 competencies - rule R3"), a stacked bar with a text legend and a table of per-unit state chips (Competent, Not yet competent, Not yet assessed, Pending, Missing evidence, Conflicted, Invalidated); (4) Award page showing eligibility ("No award rule in force" / "Eligible under rule R3") and a **Record decision** action.
**States:** loading skeleton; empty ("No competencies defined for this programme" - denominator 0); error with retry; denied; conflict (stale version: reload); read-only history for superseded versions; offline: the portal view is online-only.
**Native (Flutter):** none today; the learner progress view and reassessment status are candidates for a later native profile with cached, stale-labelled projection (read-only; assessments and decisions stay online-only).
**Accessibility:** WCAG 2.2 AA; state chips have text; the stacked bar has a data table alternative; dialogs trap and restore focus; alternative-format assessment evidence supported by the accommodation record.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

`competency_unit_versions` (new, tenant + leaf-school scoped, immutable): `id`, `tenant_id`, `organization_id`, `unit_key`, `version_no`, `state`, `learning_outcomes jsonb`, `required_evidence jsonb`, `components jsonb`, `hours jsonb null` (explicit units, no default), `rule_version_id`, `base_version`, `supersedes uuid null`, `created_by`, `intent_id`; unique `(tenant_id, organization_id, unit_key, version_no)` and `(tenant_id, intent_id)`; RLS enabled. `competency_units` becomes a stable-key header; its `program_id` NOT NULL is relaxed (expand) and programme references move to `programme_unit_references`.
`competency_rule_versions` (new, versioned data): vocabulary, components, composition expression (declarative), accommodations, attempt/time/cost/safety limits, appeal policy, award rule; append-only.
`competency_attempts`, `competency_component_outcomes` (immutable): attempt id, learner, unit version, policy snapshot; outcome `(attempt_id, component_key)` unique with assessor, evidence refs, rule version; no UPDATE/DELETE grants. `competency_assessments` rows are backfilled as attempts with legacy outcomes marked `legacy_unverified` and are never auto-promoted.
`competency_projection` (derived, rebuildable): learner, unit key, state, derivation reference (rule version, component version ids); written only by the derivation helper.
`competency_accommodations` and `competency_award_decisions` (immutable): approvals and human decisions with `supersedes`.
Migrations in `supabase/migrations/YYYYMMDDHHMMSS_*.sql`, expand-only first, RLS on, `tenant_id` on all, reversible; the default `overall_result = not_yet_competent` and the 0-hour defaults are removed in the contract step after backfill.

JSON extension `tvet_producer_submissions.payload`, version 1 (feature 14 FR-008): the reason, the evidence, accreditor and mapping reference texts (free text, never looked up as an id) and the rule definition. Every id, the action and withdrawal states, the rule and unit keys, the base version, the external flag and the effective window are typed columns, never payload keys. No query filters on a key inside it and it holds no money.

---

## Security, Privacy & Offline

**Threats:** assessor collusion or self-assessment, client-submitted derived results, in-place edits or deletes of outcomes, fabricated failure to block progress, fabricated competence to issue awards, replayed attempts, cross-school evidence references, rule changed to alter past results, accommodation misuse. **Controls:** independence and qualification checks, server-side derivation with rule version, immutable facts, distinct states, replay by `intent_id`, wrong-school refusal, version-pinned derivation, approval records.
**PII classes:** learner identity, assessment outcomes and feedback (education records; child or young-adult data), accommodation records (may reveal disability - special-category-adjacent, restricted to need-to-know), assessor identity; logs and audit events carry ids and state only (`competency.unit_versioned`, `competency.component_recorded`, `competency.attempt_opened`, `competency.award_decided`).
**Offline:** online-only. Assessments, derivations and award decisions require current authority and are never queued for later replay (CLAUDE.md rule 6); an optional later native view may cache the read-only projection with an observation time and purge on lost scope (stale label, no instant-revocation claim). FIRST_SCHOOL_PORTAL_V1 has no offline portion and does not enable this feature.
**Integrity:** derivation records and projection rebuild allow audit replay; correcting an outcome appends a superseding component outcome and re-derives with a new projection version.

---

## Non-Functional Requirements

Budgets and thresholds below are targets to be measured and versioned as profile evidence (CLAUDE.md rule 7); none is an invented guarantee. Reference device: a current, obtainable low-end Android phone (2-3 GB RAM) over a constrained 3G-class network for every phone-reachable journey; desktop budgets are measured on the portal in current Chrome/Edge.

- **Latency/budgets:** progress and unit lists <= 100 rows per page with targets measured on a 2-3 GB RAM Android phone over 3G (read-only) and on desktop for assessment entry; the derivation is a pure in-memory evaluation of a declarative rule over a bounded component set.
- **Scale:** programmes typically 10-60 units, cohorts of hundreds; progress aggregates are computed in the database without row caps (the existing 200-row truncation defect class must not return); projection rebuild is a lease-fenced job (feature 95).
- **Availability / RPO-RTO:** server holds every acknowledged outcome; derivation is deterministic and re-runnable; targets per OWNER-OPS-001 as targets only. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent.
- **Localisation:** vocabulary, labels and units come from the rule version and locale; assessment dates in the institution timezone; names with long and non-Latin forms; no hard-coded English vocabulary in persisted data.
- **Accessibility:** WCAG 2.2 AA; **Retention:** outcomes, attempts and decisions are academic records retained per accreditor and LB-08 matrix and never deleted by unit supersession.

---

## Observability & Operations

- **Logs/metrics:** `competency_outcome_total{component,vocabulary}`, `competency_state_gauge{state}`, `competency_derivation_total{rule_version}`, `competency_independence_violation_total`, `competency_attempts_exhausted_total`, `competency_conflicted_open`; no learner names or free text in logs.
- **Alerts:** conflicted evidence older than the declared bound (the bound is a competency-rule value; until the institution supplies it the provisional default is 10 school days, OPEN question 3), a derivation without a rule version (must be zero), projection drift versus a rebuild check, rising invalidated counts after an assessor qualification change.
- **Audit:** written in the same transaction as each fact; **Runbooks:** assessor found unqualified, rule version correction (re-adjudication), projection rebuild, accommodation dispute.
- **Support tooling:** registrar view of conflicted/invalidated items; operator sees control-plane counts only.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Idempotency / reconciliation and recovery |
|---------|-----------|------------------------|--------------------------------------------|
| Network loss while recording an outcome | Client timeout | Shows "not confirmed" | Retry with the same `intent_id` returns the same immutable outcome; never a second outcome |
| Assessor disagrees with another assessor | Conflicting component outcomes detected | State Conflicted for the learner/unit | Authorized adjudicator records a reasoned resolution; derivation waits |
| Assessor qualification revoked after recording | Authority change event | Affected outcomes show Invalidated; learner shows Pending | Prior record retained; reassessment offered under policy; no Not Yet Competent assigned |
| Rule version changed before derivation | Version check | Stale-rule refusal with explanation | Re-adjudicate under the intended version with reason; previous attempts retained |
| Attempt limit exhausted | Policy check | Refusal with appeal route and support options | No extra attempt; appeal handled by authorized staff |
| Concurrent supersession of a unit | Base version mismatch | Reload prompt | One version wins; replay idempotent; learners keep their original version |
| Projection out of sync | Rebuild comparison | None (or "refreshing") | Rebuild from facts; derivation is deterministic |
| Evidence file unavailable (scanner or storage outage) | Evidence reference unresolved | Evidence shows Awaiting verification | Component stays pending; no outcome recorded without its required evidence |
| Revoked authority mid-flow | Authority re-check at commit | Denied generic | No write; audit denial |

---

## Rollout, Migration & Feature Flags

- **Release-profile gating:** not enabled in FIRST_SCHOOL_PORTAL_V1; the TVET navigation and all eight operations are absent/denied there (`BP-RELEASE-AC-001`). A TVET profile must name the institution, accreditor rule versions, vocabulary, attempt policy and award rule.
- **Migration order:** (1) add rule, unit-version, attempt, outcome, projection, accommodation and decision tables; (2) backfill unit versions from `competency_units` (version 1, no invented hours) and attempts from `competency_assessments` (legacy outcomes flagged unverified); (3) dual-write; (4) switch reads to the projection; (5) remove in-place edit/delete and the AND derivation; (6) drop the failure default and 0-hour defaults. Reversible until step 5.
- **Data import:** existing assessments keep their history; none is promoted to an assessed result without an authorized review.
- **Flag / kill-switch:** profile removal and tenant restriction; no client flag.
- **Rollback:** additive schema; corrections are superseding facts; the projection is rebuildable.

---

## Dependencies, Risks & Open Questions

- **Upstream:** programme/accreditor rule data (BPA-ACADEMIC-STRUCTURE), assessor qualification grants (BPA-PRINCIPAL-CAPABILITIES), evidence file lifecycle (BPB-API-FILE-ISSUANCE). **Downstream:** placement outcome (feature 92), transcript/standing (feature 90), award/certificate issuance features.
- **Risk: rule expressiveness** - mitigated by a declarative composition language with tests across accreditor fixtures (including practical-only). **Risk: misuse of the unassessed state to hide failure** - mitigated by reporting all states and reasons. **Risk: data migration mislabels history** - mitigated by flagging legacy rows unverified.
- **OPEN question 1:** which accreditor(s), vocabulary and attempt/cost/safety policy apply to the first TVET institution - owner: institution + accreditor; decision id none yet (proposed OWNER-TVET-001; TVET is outside the controlled release per LB-04).
- **OPEN question 3:** the maximum age of an unresolved `conflicted` component before it alerts the registrar - owner: institution/accreditor via the competency rule version (proposed OWNER-TVET-001). Recommended default: 10 school days in the institution calendar, recorded as a rule value, never a code constant.
- **OPEN question 2:** who may be an independent assessor for small institutions (no second qualified person) - owner: institution/accreditor; decision id OWNER-GRANT-001 pattern (roles decided for school staff only; TVET assessor grants undecided).

- **Write boundary (DECIDED 2026-10-09: STRUCT-CATALOGUE-REBIND for the shared paths; the module and test paths named here are not yet enumerated in STRUCT-MODULE-PATH-WIDEN and need the same per-feature GRAPH-TASKS edit before the owning task starts; executed as governed GRAPH-TASKS edits, not yet landed):** the declared D3-D5 write ceilings of this feature cover only `backend/src/assessments`, `backend/src/tvet` and ten `apps/portal/src` files, plus the D2/D5 spec files named in `new_paths`. No task in `PRODUCT_DEVELOPMENT_TASKS.json` or `PRODUCT_TASK_BOUNDARIES.json` lists `supabase/migrations/**` or `backend/prisma/schema.prisma`, and generated contract files are tracked separately (`GENERATED_CONTRACT_PATHS.json`). The tables, columns and routes proposed in this spec (relaxed `competency_units.program_id`, programme unit references, rule versions, attempt and outcome records) therefore cannot be delivered inside the current boundary. Before D3 starts the engineering lead must either widen the ceiling or add a migration task for this feature, or reduce the data model to what the ceiling permits. Owner: engineering lead (graph lane); no owner-decision id exists (this is a boundary revision, not a queue item).

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **STRUCT-PROPOSED-IDS** (DECIDED). Proposed decision ids not in the owner queue: OWNER-TVET-001, OWNER-TRANSCRIPT-001 (README), plus OWNER-SAAS-LIFECYCLE-001 (feature 93), OWNER-TRANSPORT-FAMILY-001 (feature 38), OWNER-SECURITY-FAMILY-001 (feature 33) and OWNER-NATIVE-SECURITY-001 (features 26, 34, 42). **Decided value:** Add all six to OWNER_DECISION_QUEUE.md as DEFERRED, each with its trigger: OWNER-TVET-001 and OWNER-TRANSCRIPT-001 when a tertiary or TVET profile is proposed (LB-04 reversal); OWNER-SAAS-LIFECYCLE-001 before any profile enables BP-SAAS-RENEW-001 or BP-SAAS-PAST-DUE-001 and before the 2027-04-30 agreement end; OWNER-TRANSPORT-FAMILY-001 before any transport row is proposed; OWNER-SECURITY-FAMILY-001 (security-operations section 5.1 responsible-owner family contract) before any security-operations row is proposed; OWNER-NATIVE-SECURITY-001 (native secure storage, key custody, compromise recovery) when a native profile is proposed (mandate D3.6). Their recommended defaults are the ones recorded in this decision set (O-90-1, O-91-1, O-92-1, O-93-1, O-38-3, O-33-4, OWNER-IDENTITY-001-NATIVE-CUSTODY). Specs stop labelling them 'proposed, not raised'.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **OPS-ALERTING-THRESHOLDS** (DECIDED-PENDING-EVIDENCE). Alert thresholds and on-call routes introduced by specs (README item 'alert thresholds under OPS-ALERTING-001'): 03, 05, 09, 16, 23, 28, 29, 33, 36, 38, 55, 56, 63, 64, 66, 68, 73, 78, 82, 83, 86, 91, 93, 95, 96. **Decided value:** Adopt each spec's stated recommended default as the provisional threshold, routed through the OPS-ALERTING-001 stack (Checkly plus Pushover default, Better Stack fallback) to the solo on-call owner. Invariant breaches page at a threshold of one and are never tuned away: publication without consent read or public projection without PUBLISHED record (03), double open loan for one copy (23), any job_effect_duplicate_total increment (95), any admission without a capability owner or impersonation row without expires_at (82), any committed audit-write failure (03). Age/ratio alerts start at the spec defaults (for example 09: 1 h/24 h indeterminate, 10 min outbox, 2 school days untriaged; 56: provider-effect indeterminate ticket 15 min, page 4 h, payment-class 1 h; 95: pending > 10 min, 3 lease losses in 1 h, lag > 2x interval; 96: accept failures > 5 per invitation per hour or 3x trailing rate; 82: cross-scope denials > 5x trailing 7-day hourly mean, minimum 20/h; 28: > 20 denials per class in 15 min or 3x median after a generation change; 38: open uncertain handover 10 min; 63: stale cue 5 school days; 91: conflicted component 10 school days as a rule value). Evidence that changes it: alert volume and false-positive rate over staging and the 28-day observation window (only age/ratio thresholds may move; invariant pages stay at one).
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **TERTIARY-INSTITUTION-FACTS** (OWNER-ONLY). Institution-supplied values for tertiary/TVET (77 programme rules and ethics, 84 authorities, 87 grading/board, 88 period model, 89 Q1 timetable values, 90 Q2 grading/GPA, 91 Q1 accreditor, 92 Q1 evidence classes). **Decided value:** Not decidable here: supplied by the institution and accreditor when a tertiary or TVET profile is proposed (queued as OWNER-TVET-001 and OWNER-TRANSCRIPT-001). Until then calculations refuse rather than guess. Stays open, owner-only.
- **O-91-1** (DECIDED). TVET independent assessor for small institutions and conflicted-component alert age (91 Q2, Q3; proposed OWNER-TVET-001). **Decided value:** An assessor is never the trainer of the same learner for that unit; an institution without a second qualified person uses an external assessor grant issued under the accreditor's rule; conflicted components alert after 10 school days, recorded as a rule value, never a code constant.
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

| Layer | Scope for this feature | Where | Gate |
|-------|------------------------|-------|------|
| Unit (pure policy) | decision functions for every AC, no I/O | `backend/src/common/graph-tvet-competency-policy-helper.spec.ts` | JEST via canonical backend battery |
| Service / integration | domain behaviour, concurrency, scope predicates; real PostgreSQL for compare-and-set, uniqueness and Serializable cases (existing `*.integration.spec.ts` pattern) | D3 spec files named in the Test Coverage Map | canonical backend battery (Docker), coverage 99/99/99/81 (lines/stmts/funcs/branches) |
| Contract | DTO bounds, OpenAPI document, generated TypeScript (`packages/shared`) and Dart (`packages/dart-sdk`) clients | DTO specs, `backend/openapi.json`, SDK contract checks | CI `openapi-freshness` (`cd backend && npm run swagger:export`), `scripts/check-openapi-freshness.mjs` |
| Surface (portal / native) | screens and states, denied/empty/error/offline, accessibility | D4 anchors (Vitest `pnpm --filter @brightpath/portal test`; Playwright where named; Flutter `cd apps/flutter && FLUTTER_SUPPRESS_ANALYTICS=true flutter test`) | portal and Flutter suites |
| Acceptance | every PRODUCT_SPEC acceptance criterion as one scenario | `backend/src/common/graph-tvet-competency-acceptance.spec.ts` | graph D5 completion |
| Load / performance | list and batch endpoints at the profile limits on a constrained network profile | `k6/` and `load-tests/` scripts | calibrated by LB-33 / LB-34, not invented here |
| Security | wrong tenant / school / resource, stale or revoked authority, role-label-only claims, replay with changed payload, PII-in-logs scan | negative cases inside the D3/D4/D5 specs | `INV-AUTHZ-*` and `INV-VERIFY-*` clauses; semgrep ratchet |

**Mandatory gates before any "fixed" claim:** `docker info` first (a dead daemon gives a false green), then `node scripts/canonical-backend-verification.mjs run` and, immediately before reporting, `node scripts/canonical-backend-verification.mjs check`; `bash scripts/ci-local-gates.sh` (includes the `tsc` gate, which matters because ts-jest is transpile-only); lint with zero warnings; god-file caps (service <= 200, controller <= 150, portal src <= 300, flutter lib <= 200 lines); `bash scripts/semgrep-invariants-ratchet.sh` (count may not exceed `.semgrep-baseline`); `node scripts/check-migration-only-ddl.mjs` for migrations; the mutation proof (revert, watch fail, restore, watch pass) is the conformance proof for each controlling guard.

---

## DevSecOps & Supply Chain

**STRIDE (per operation family):**

| Threat | Scenario | Control |
|--------|----------|---------|
| Spoofing | a person assesses as a qualified assessor or a learner submits a result | assignment/qualification check at write, relationship check, server-side derivation, no client-submitted result |
| Tampering | editing or deleting an outcome, changing the rule to alter past results | immutable outcomes, no UPDATE/DELETE grants, rule versions pinned to derivations, superseding facts only |
| Repudiation | an assessor or adjudicator denies a decision | attributable immutable facts, derivation records and audit in the same transaction |
| Information disclosure | results, accommodations or feedback seen by other learners or schools | tenant+school+resource predicates, learner-only projection, accommodation need-to-know, redacted logs |
| Denial of service | derivation or progress aggregation over large cohorts | bounded component sets, database-side aggregates without row caps, paging, lease-fenced rebuild job |
| Elevation of privilege | assessor also grants awards; role label substitutes for qualification | separation of duties from the rule, capability-based checks, guards proven by mutation |

**OWASP mapping:** OWASP API Top 10 2023: API1 BOLA (learner/unit/attempt ids), API3 property authorization (derived fields not writable), API5 function-level authorization (assess/award), API6 sensitive business flows (award decision), API2 broken authentication (assessor identity), API9 inventory (legacy PATCH/DELETE removal). ASVS V4 access control, V8 data protection, V11 business logic.

- **SAST/DAST:** new invariants go into `.claude/semgrep/brightpath-invariants.yml` (never a one-off script) and are held by the ratchet; the PreToolUse guards (`god-files-guard`, `guard-invariants`, `guard-dangerous-bash`) are not bypassed; any DAST pass uses the authorized pentest profile against a local/non-production target only.
- **Secrets:** none in code, tests or fixtures; keys, cron secret, mail and provider credentials live in environment/secret stores with rotation per OPS-KEYS-001; test fixtures use synthetic values; logs and audit rows carry ids, never secrets.
- **Dependencies:** no new runtime dependency is expected; if one is proposed it needs licence review, maintenance status, CVE check, exact pinned version and lockfile update (pnpm / backend lockfile) before merge.
- **SBOM / signed release:** no change to the SBOM shape expected; any new package, migration or generated artifact enters the artifact manifest (ADR-007) and the build provenance; hand-edited generated files fail the freshness gates.
- **Least privilege:** workers and controllers use the narrowest service role and explicit tenant/school predicates; browser roles have no table grants on the new tables; control-plane operations are operator-only with no school-content capability.

---

## Code Quality & Consistency

- **Layering:** controller (thin, DTO-validated, Swagger-decorated) -> service (<= 200 lines) -> helper/guard (uncapped, single responsibility); errors only through `DomainException` / the registered `ErrorCode` set and the typed envelope; no ad-hoc `HttpException` strings.
- **Reuse (named):** `TvetAssessmentsService` (replaced by attempt/component transitions), `tvet-assessment-ownership`, `tvet-instructor-scope.helper`, `tvet-unit-instructor` assignment service, `tvet-competency-progress.helper`, `tvet-assessments.helpers` (progress aggregate), `withNaturalKeyLock`, `assessment-edit-cas` pattern from `backend/src/assessments`, portal `CompetencyUnits`, `CompetencyAssessments`, shared `EmptyState`/`ErrorState`/`PageHeader`; the declarative rule evaluator is a new `competency-rule-*.helper.ts` to respect the caps.
- **Naming:** snake_case tables/columns (Prisma/PostgreSQL), kebab-case files, `*.helper.ts` / `*-guard.ts` for extracted logic, spec files beside the unit; operation ids follow the catalogue convention assigned by LB-09.
- **Generated code:** `apps/portal/src/integrations/supabase/types.ts`, `client.ts`, `supabase/config.toml` and generated OpenAPI clients are never hand-edited; regenerate through the pinned scripts and review the whole diff.
- **Consistency with siblings:** same idempotency, pagination (<= 100), error-envelope and audit-in-transaction patterns as the neighbouring features listed under Depends on; any intentional divergence is recorded in the PR.

---

## UX Content, Design System & Accessibility

- **Design system:** MUI v7 with `sx`/`styled()` on web (no Tailwind, no other UI kit); Material 3 / Cupertino on native; shared tokens (spacing, colour, typography) from the existing theme; no new colour used as the only carrier of meaning.
- **Progress page:** denominator header with rule version, stacked bar plus legend and data table, per-unit chips; copy: "18 competent of 25 - 4 not yet assessed, 2 pending, 1 invalidated (rule R3)." / "Not yet assessed does not mean not yet competent." / "This programme has no competencies defined yet."
- **Assessment dialog:** shows only rule components and vocabulary labels; independence warning "You trained this learner; another assessor is required for this component."; accommodation chip with approval reference.
- **Reassessment:** "You have used all permitted attempts. You can appeal or ask for support." with action buttons; no countdown pressure.
- **Microcopy rules:** plain language, say what happened and what to do next, no internal ids or stack text, no blame; error text maps from the registered error code; destructive actions state their consequence before confirm.
- **Localisation / RTL:** strings externalised; English only in FIRST_SCHOOL_PORTAL_V1; layout uses logical properties so right-to-left scripts and long, multi-part names do not break; dates, numbers and currency formatted per locale from exact values.
- **Responsive / low bandwidth:** works at phone width with a 16px gutter and no horizontal page scroll; lists paged (<= 100); no large images; skeletons instead of spinners that block; data cost per screen measured on the reference constrained network.
- **WCAG 2.2 AA checks and how tested:** keyboard-only path through every action (Playwright/Vitest user-event), visible focus, focus return after dialogs, programmatic names and roles for icon buttons, status/error announced via live regions, contrast >= 4.5:1 text and 3:1 UI, touch targets >= 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception), no motion-only cues; automated axe pass in the component tests plus a manual screen-reader pass recorded in the PR.

---

## Compliance & Data Governance

- **Data classes:** learner education records (outcomes, feedback), accommodation records (disability-adjacent, restricted), assessor identity; no special-category data collected by default.
- **Lawful basis / roles:** the institution is controller (public-interest/contract basis per LB-08); accommodations are processed on need-to-know; outcomes are shared only with the learner and authorized staff.
- **Retention / deletion:** outcomes, attempts and award decisions are academic records retained per accreditor and the LB-08 matrix; superseded unit versions are retained; rights cases inventory outcomes, projections, caches and device copies (BLUEPRINT 17.12).
- **Subject access / export:** a learner can obtain their projection and attempts through the institution; export is the LB-06-F12-type increment; no cross-border claim is made.
- **Cross-links:** legal matrix, minimum fields, lawful basis, DPO duties and retention are decided in LB-08 (OWNER-LEGAL-001) and are not invented here; telemetry limits follow LB-26; exports and data return follow OWNER-EXPORT-001 and the LB-06-F12 increment. Nothing in this feature claims legal compliance in any country (CLAUDE.md rule 7); the release profile names the one country and jurisdiction it supports.

---

## Documentation & Support

- **API documentation:** Swagger decorators on every endpoint, regenerated `backend/openapi.json`, request/response examples with exact-money strings and error codes; living reference files listed under Agent implementation request.
- **Guides:** curriculum editor guide (unit versions, rule references), assessor guide (components, independence, accommodations), registrar guide (conflicts, invalidation, awards), learner guide (what each state means); **runbooks:** assessor found unqualified, rule correction, projection rebuild.
- **Reference:** the rule schema, vocabulary examples (binary and graded) and derivation examples generated from fixtures used in tests.
- **Release notes / training / support:** a release-note entry per profile enablement; a one-page staff guide per enabled screen; support routes follow the OWNER-OPS-001 on-call decision (solo, school hours); runbook links are added to `docs/LAUNCH_RUNBOOK.md` when a runbook above is new.

---

## Blueprint Reconciliation

BLUEPRINT.md section 22.3 (TVET Competency Assessment, lines 5622-5688) and section 19 (tertiary models) are the sources; reconciled through BP-CAND-0610..0616 and, for the unit version row, BP-CAND-0611/0612. All eight rows are `FULL_SCOPE_PROPOSAL_UNAPPROVED`, with every `BP_GLOBAL_AC_001..012` cell unresolved.

### Blueprint spans behind this feature

| Requirement | Register profile / source class | Candidate | Span | BLUEPRINT.md lines | Class |
|-------------|-------------------------------|-----------|------|--------------------|-------|
| `BP-BLUEPRINT-0610-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0610` | `BP-SPAN-1040` | 5632-5636 | NORMATIVE |
| `BP-BLUEPRINT-0611-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0611` | `BP-SPAN-1042` | 5642-5647 | NORMATIVE |
| `BP-BLUEPRINT-0612-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0612` | `BP-SPAN-1044` | 5649-5654 | NORMATIVE |
| `BP-BLUEPRINT-0613-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0613` | `BP-SPAN-1046` | 5656-5658 | NORMATIVE |
| `BP-BLUEPRINT-0613-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0613` | `BP-SPAN-1048` | 5660-5663 | NORMATIVE |
| `BP-BLUEPRINT-0614-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0614` | `BP-SPAN-1049` | 5663-5669 | NORMATIVE |
| `BP-BLUEPRINT-0615-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0615` | `BP-SPAN-1051` | 5673-5676 | NORMATIVE |
| `BP-BLUEPRINT-0616-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0616` | `BP-SPAN-1054` | 5683-5687 | NORMATIVE |
| `BP-TERTIARY-COMPETENCY-UNIT-VERSION-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0611` | `BP-SPAN-1042` | 5642-5647 | NORMATIVE |
| `BP-TERTIARY-COMPETENCY-UNIT-VERSION-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0612` | `BP-SPAN-1044` | 5649-5654 | NORMATIVE |

### Contradictions and resolutions

| # | BLUEPRINT.md says | Conflicts with | Resolution |
|---|-------------------|----------------|------------|
| BR-01 | 5632-5636: unassessed/missing/pending/conflicted/invalidated "can never be coerced to Not Yet Competent" | `competency_assessments.overall_result` defaults to `not_yet_competent`; create derives NYC unless both results are `competent` | Resolved: remove the default and the AND; distinct states (FR-001/FR-002). Implementation gap, not a spec conflict. |
| BR-02 | 5642-5647: "(40 theory plus 80 practical hours is an example)" | `competency_units.theory_hours`/`practical_hours` default to 0 and `total_hours` is required | Resolved: hours optional, explicit units, rule-sourced; no fallback (FR-003). |
| BR-03 | 5649-5654: "both competent is not universal" | Hard-coded AND in `createCompetencyAssessment` and the update path | Resolved by rule-driven composition (FR-005/FR-008). |
| BR-04 | 5656-5663: binary vocabulary shown as `theory_result`/`practical_result` columns | Schema stores two string columns with competent/not_yet_competent | Resolved: vocabulary and components come from the rule version; legacy columns become read-only history. |
| BR-05 | 5673-5676: progress example (25 total, 18 completed, 7 pending, 72%) | Progress API counts only competent / not-yet / not-assessed; `CompetencySummaryPage` shows the catalogue only | Resolved: states and denominator per FR-011; the numbers are non-normative. |
| BR-06 | 5683-5687: award eligibility "may require all named competencies" | No award rule or decision model exists in the TVET module | Resolved: eligibility is evaluated from a rule version; "no rule" is a valid result (FR-012). |
| BR-07 | 5642-5654 vs release profile section 5: competency records not collected in V1 | FIRST_SCHOOL_PORTAL_V1 excludes TVET and competency records | Resolved by scoping: disabled and absent in the controlled release. OPEN for a TVET release profile. Existing decision: LB-04 (the first-school cohort excludes TVET, so nothing is enabled); a TVET profile needs a successor decision, proposed as OWNER-TVET-001 and not yet in the owner queue. |
| BR-08 | Unit row: "A unit may be authored before programme assembly" | `competency_units.program_id` is NOT NULL (a unit needs a programme) | Resolved in the data model: relax `program_id`, move to `programme_unit_references`. |

---

## Acceptance Criteria (Gherkin)

### US-91.1 — Keep unassessed, missing, pending, conflicted and invalidated evidence distinct

#### Scenario: Missing, pending and invalidated evidence is never counted Not Yet Competent (`BP-BLUEPRINT-0610-AC-001`, requirement `BP-BLUEPRINT-0610-001`)
*   **Given** learners with missing, pending and invalidated assessment evidence
*   **When** the competency projection is computed
*   **Then** unassessed, missing, pending, conflicted and invalidated appear as separate states
*   **And** none contributes an assessed Not Yet Competent or failure result
*   **And** no fabricated completed denominator fills the report

#### Scenario: Creating an assessment record does not default to failure (`BP-BLUEPRINT-0610-AC-001`, requirement `BP-BLUEPRINT-0610-001`)
*   **Given** an assessment attempt opened with no component outcome recorded
*   **When** the learner's state is read
*   **Then** it is pending/unassessed and the overall result is not a failure value

---

### US-91.2 — Version learning components, required evidence and hours without example defaults

#### Scenario: A plan with different theory and practical hours uses no 40/80 fallback (`BP-BLUEPRINT-0611-AC-001`, requirement `BP-BLUEPRINT-0611-001`)
*   **Given** a unit version requiring 25 theory hours and 60 practical hours
*   **When** progress and certification are calculated
*   **Then** exactly those required and observed hours with units and source versions are used
*   **And** reaching an attendance total alone does not prove competence
*   **And** a unit with no duration rule yields no value rather than a 40/80-hour fallback

---

### US-91.3 — Compose theory and practical assessment under the accreditor rule and accommodations

#### Scenario: A practical-only rule is assessable and a both-competent assumption is refused (`BP-BLUEPRINT-0612-AC-001`, requirement `BP-BLUEPRINT-0612-001`)
*   **Given** a competency rule version with a practical component only
*   **When** an assessor records the practical outcome
*   **Then** the result follows that exact component rule
*   **And** a recorded theory outcome for that unit is rejected as not in the rule

#### Scenario: Accessible alternatives preserve evidence and assessor authority (`BP-BLUEPRINT-0612-AC-001`, requirement `BP-BLUEPRINT-0612-001`)
*   **Given** an approved accommodation allowing an oral alternative to a written test
*   **When** the oral assessment is recorded
*   **Then** required evidence and assessor authority are preserved
*   **And** the same request without an approval record is refused with the missing approval named

---

### US-91.4 — Record independent assessor outcomes and derive the result from versioned rules

#### Scenario: An accreditor rule unlike the example AND derives the exact result (`BP-BLUEPRINT-0613-AC-001`, requirement `BP-BLUEPRINT-0613-001`)
*   **Given** a rule "two of three components competent" and three recorded component outcomes
*   **When** NestJS derives the overall result
*   **Then** the result follows that rule version and records it in the derivation
*   **And** a client-submitted overall result is ignored or rejected

#### Scenario: A non-independent assessor is detected and refused (`BP-BLUEPRINT-0613-AC-001`, requirement `BP-BLUEPRINT-0613-001`)
*   **Given** the trainer of record is also the only assessor for a component that requires independence
*   **When** the trainer submits the outcome
*   **Then** it is refused with `COMPETENCY.ASSESSOR_NOT_INDEPENDENT`
*   **And** an assessor whose qualification has lapsed is refused in the same way, and substituted assessor or key/evidence cannot replace a recorded outcome

---

### US-91.5 — Retain every reassessment attempt with support, safety, cost and appeal policy

#### Scenario: Exhausted reassessment policy and a replayed old attempt retain every attempt (`BP-BLUEPRINT-0614-AC-001`, requirement `BP-BLUEPRINT-0614-001`)
*   **Given** a learner who used all permitted attempts under the approved policy
*   **When** another attempt is requested and attempt 1 is replayed
*   **Then** the new attempt is refused with the appeal route and remedial support offered
*   **And** the replay returns attempt 1 with its assessor and evidence history intact
*   **And** no prior result is overwritten and no unlimited retries are created

#### Scenario: Time, cost and safety conditions of the reassessment rule are enforced from policy (`BP-BLUEPRINT-0614-AC-001`, requirement `BP-BLUEPRINT-0614-001`)
*   **Given** an approved reassessment rule with a minimum interval, a fee condition and a safety precondition
*   **When** a learner with attempts remaining requests another attempt before the interval, without the fee condition met, or without the safety precondition recorded
*   **Then** each request is refused naming the unmet condition, and accessible remedial support and the appeal route are offered
*   **And** once every condition is met the attempt is created as a new attempt with its own identity and no prior attempt is changed

---

### US-91.6 — Display progress with complete denominators and truthful states

#### Scenario: The dashboard stays truthful with unassessed or invalidated evidence (`BP-BLUEPRINT-0615-AC-001`, requirement `BP-BLUEPRINT-0615-001`)
*   **Given** a learner with competent, unassessed, pending and invalidated units
*   **When** the learner opens the competency dashboard
*   **Then** it shows the exact denominator, rule/source version and a separate count per state
*   **And** missing entries are not counted as assessed failures
*   **And** a programme with zero units shows "no competencies defined" instead of a percentage

---

### US-91.7 — Decide competency awards from exact programme rules, never automatically

#### Scenario: Completing an example competency list without an award rule issues nothing (`BP-BLUEPRINT-0616-AC-001`, requirement `BP-BLUEPRINT-0616-001`)
*   **Given** a learner who completed every named competency in a fixture and no award rule in force
*   **When** eligibility is evaluated
*   **Then** the result is "no rule" and no certificate or award is issued automatically

#### Scenario: With a rule in force an award still needs a recorded human decision (`BP-BLUEPRINT-0616-AC-001`, requirement `BP-BLUEPRINT-0616-001`)
*   **Given** an approved rule version and an eligible learner
*   **When** the award authority records a decision with rule version and evidence
*   **Then** one award decision exists and replay creates no second
*   **And** a later correction appends a superseding record

---

### US-91.8 — Author immutable competency-unit versions before programme assembly

#### Scenario: Units authored under two accreditor fixtures include a practical-only rule and insert no universal vocabulary (`BP-TERTIARY-COMPETENCY-UNIT-VERSION-AC-001`, requirement `BP-TERTIARY-COMPETENCY-UNIT-VERSION-001`)
*   **Given** two accreditor fixtures, one allowing a practical-only unit
*   **When** a curriculum editor authors a unit version under each
*   **Then** each version stores its own components, evidence and (optional) hours
*   **And** no universal theory-plus-practical, hours or pass vocabulary is inserted

#### Scenario: Missing provenance, wrong-school references, stale base or concurrent supersession refuse or conflict (`BP-TERTIARY-COMPETENCY-UNIT-VERSION-AC-001`, requirement `BP-TERTIARY-COMPETENCY-UNIT-VERSION-001`)
*   **Given** an authored unit version
*   **When** a request omits provenance, references evidence of another school, uses a stale base, or races a second supersession
*   **Then** each is refused or reported as a conflict
*   **And** replay with the same `intent_id` preserves exactly one version
*   **And** previous learner evidence stays bound to its original outcome and rule

#### Scenario: A unit can exist before programme assembly and revising it records no assessment (`BP-TERTIARY-COMPETENCY-UNIT-VERSION-AC-001`, requirement `BP-TERTIARY-COMPETENCY-UNIT-VERSION-001`)
*   **Given** an initially empty permitted catalogue
*   **When** a unit version is retained and later referenced by a programme version
*   **Then** the programme references the exact version
*   **And** creating or revising the definition records no learner assessment, certification or reclassification

---

## Test Coverage Map

Every row below is one `ac_map` entry of one graph task, in `ac_map` order; the same anchors are machine-readable in `features/anchors/BPB-TVET-COMPETENCY.json`. D1 is the specification trace; D2 is the pure policy helper; D3 is backend domain behaviour; D4 is the surface (controller contract, portal, native) behaviour; D5 is the cross-cutting acceptance proof.

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| US-91.1 Missing, pending and invalidated evidence is never counted Not Yet Competent | `PRODUCT-D1-BPB-TVET-COMPETENCY` | `BP-BLUEPRINT-0610-001` | `BP-BLUEPRINT-0610-AC-001` | `SPEC-CASE requirement-trace` |
| US-91.2 A plan with different theory and practical hours uses no 40/80 fallback | `PRODUCT-D1-BPB-TVET-COMPETENCY` | `BP-BLUEPRINT-0611-001` | `BP-BLUEPRINT-0611-AC-001` | `SPEC-CASE requirement-trace` |
| US-91.3 A practical-only rule is assessable and a both-competent assumption is refused | `PRODUCT-D1-BPB-TVET-COMPETENCY` | `BP-BLUEPRINT-0612-001` | `BP-BLUEPRINT-0612-AC-001` | `SPEC-CASE requirement-trace` |
| US-91.4 An accreditor rule unlike the example AND derives the exact result | `PRODUCT-D1-BPB-TVET-COMPETENCY` | `BP-BLUEPRINT-0613-001` | `BP-BLUEPRINT-0613-AC-001` | `SPEC-CASE requirement-trace` |
| US-91.5 Exhausted reassessment policy and a replayed old attempt retain every attempt | `PRODUCT-D1-BPB-TVET-COMPETENCY` | `BP-BLUEPRINT-0614-001` | `BP-BLUEPRINT-0614-AC-001` | `SPEC-CASE requirement-trace` |
| US-91.6 The dashboard stays truthful with unassessed or invalidated evidence | `PRODUCT-D1-BPB-TVET-COMPETENCY` | `BP-BLUEPRINT-0615-001` | `BP-BLUEPRINT-0615-AC-001` | `SPEC-CASE requirement-trace` |
| US-91.7 Completing an example competency list without an award rule issues nothing | `PRODUCT-D1-BPB-TVET-COMPETENCY` | `BP-BLUEPRINT-0616-001` | `BP-BLUEPRINT-0616-AC-001` | `SPEC-CASE requirement-trace` |
| US-91.8 Units authored under two accreditor fixtures include a practical-only rule and insert no universal vocabulary | `PRODUCT-D1-BPB-TVET-COMPETENCY` | `BP-TERTIARY-COMPETENCY-UNIT-VERSION-001` | `BP-TERTIARY-COMPETENCY-UNIT-VERSION-AC-001` | `SPEC-CASE requirement-trace` |
| US-91.1 Missing, pending and invalidated evidence is never counted Not Yet Competent | `PRODUCT-D2-BPB-TVET-COMPETENCY` | `BP-BLUEPRINT-0610-001` | `BP-BLUEPRINT-0610-AC-001` | `JEST-CASE backend/src/common/graph-tvet-competency-policy-helper.spec.ts::Graph tvet-competency policy helper BP-BLUEPRINT-0610-AC-001 keeps unassessed missing pending conflicted and invalidated evidence out of Not Yet Competent counts` |
| US-91.2 A plan with different theory and practical hours uses no 40/80 fallback | `PRODUCT-D2-BPB-TVET-COMPETENCY` | `BP-BLUEPRINT-0611-001` | `BP-BLUEPRINT-0611-AC-001` | `JEST-CASE backend/src/common/graph-tvet-competency-policy-helper.spec.ts::Graph tvet-competency policy helper BP-BLUEPRINT-0611-AC-001 uses the versioned theory and practical hours with no 40/80 fallback` |
| US-91.3 A practical-only rule is assessable and a both-competent assumption is refused | `PRODUCT-D2-BPB-TVET-COMPETENCY` | `BP-BLUEPRINT-0612-001` | `BP-BLUEPRINT-0612-AC-001` | `JEST-CASE backend/src/common/graph-tvet-competency-policy-helper.spec.ts::Graph tvet-competency policy helper BP-BLUEPRINT-0612-AC-001 applies the exact component rule and approved accommodations instead of a universal both-competent rule` |
| US-91.4 An accreditor rule unlike the example AND derives the exact result | `PRODUCT-D2-BPB-TVET-COMPETENCY` | `BP-BLUEPRINT-0613-001` | `BP-BLUEPRINT-0613-AC-001` | `JEST-CASE backend/src/common/graph-tvet-competency-policy-helper.spec.ts::Graph tvet-competency policy helper BP-BLUEPRINT-0613-AC-001 derives the result from the exact accreditor rule and refuses a non-independent assessor` |
| US-91.5 Exhausted reassessment policy and a replayed old attempt retain every attempt | `PRODUCT-D2-BPB-TVET-COMPETENCY` | `BP-BLUEPRINT-0614-001` | `BP-BLUEPRINT-0614-AC-001` | `JEST-CASE backend/src/common/graph-tvet-competency-policy-helper.spec.ts::Graph tvet-competency policy helper BP-BLUEPRINT-0614-AC-001 retains every attempt and offers support and appeal when the reassessment policy is exhausted` |
| US-91.6 The dashboard stays truthful with unassessed or invalidated evidence | `PRODUCT-D2-BPB-TVET-COMPETENCY` | `BP-BLUEPRINT-0615-001` | `BP-BLUEPRINT-0615-AC-001` | `JEST-CASE backend/src/common/graph-tvet-competency-policy-helper.spec.ts::Graph tvet-competency policy helper BP-BLUEPRINT-0615-AC-001 shows truthful denominators and states without counting missing entries as failures` |
| US-91.7 Completing an example competency list without an award rule issues nothing | `PRODUCT-D2-BPB-TVET-COMPETENCY` | `BP-BLUEPRINT-0616-001` | `BP-BLUEPRINT-0616-AC-001` | `JEST-CASE backend/src/common/graph-tvet-competency-policy-helper.spec.ts::Graph tvet-competency policy helper BP-BLUEPRINT-0616-AC-001 issues no automatic award without a rule and a recorded decision` |
| US-91.8 Units authored under two accreditor fixtures include a practical-only rule and insert no universal vocabulary | `PRODUCT-D2-BPB-TVET-COMPETENCY` | `BP-TERTIARY-COMPETENCY-UNIT-VERSION-001` | `BP-TERTIARY-COMPETENCY-UNIT-VERSION-AC-001` | `JEST-CASE backend/src/common/graph-tvet-competency-policy-helper.spec.ts::Graph tvet-competency policy helper BP-TERTIARY-COMPETENCY-UNIT-VERSION-AC-001 authors immutable unit versions under distinct accreditor rules without reclassifying learner evidence` |
| US-91.1 Missing, pending and invalidated evidence is never counted Not Yet Competent | `PRODUCT-D3-BPB-TVET-COMPETENCY` | `BP-BLUEPRINT-0610-001` | `BP-BLUEPRINT-0610-AC-001` | `JEST-CASE backend/src/tvet/tvet.service.spec.ts::TvetService competency evidence states BP-BLUEPRINT-0610-AC-001 keeps unassessed missing pending conflicted and invalidated evidence out of Not Yet Competent counts` |
| US-91.2 A plan with different theory and practical hours uses no 40/80 fallback | `PRODUCT-D3-BPB-TVET-COMPETENCY` | `BP-BLUEPRINT-0611-001` | `BP-BLUEPRINT-0611-AC-001` | `JEST-CASE backend/src/tvet/dto/tvet-dto-bounds.spec.ts::TVET DTO bounds BP-BLUEPRINT-0611-AC-001 uses the versioned theory and practical hours with no 40/80 fallback` |
| US-91.3 A practical-only rule is assessable and a both-competent assumption is refused | `PRODUCT-D3-BPB-TVET-COMPETENCY` | `BP-BLUEPRINT-0612-001` | `BP-BLUEPRINT-0612-AC-001` | `JEST-CASE backend/src/tvet/tvet-edge-contracts.spec.ts::TVET edge contracts BP-BLUEPRINT-0612-AC-001 applies the exact component rule and approved accommodations instead of a universal both-competent rule` |
| US-91.4 An accreditor rule unlike the example AND derives the exact result | `PRODUCT-D3-BPB-TVET-COMPETENCY` | `BP-BLUEPRINT-0613-001` | `BP-BLUEPRINT-0613-AC-001` | `JEST-CASE backend/src/tvet/tvet-unit-instructor.service.spec.ts::TvetUnitInstructorService BP-BLUEPRINT-0613-AC-001 derives the result from the exact accreditor rule and refuses a non-independent assessor` |
| US-91.5 Exhausted reassessment policy and a replayed old attempt retain every attempt | `PRODUCT-D3-BPB-TVET-COMPETENCY` | `BP-BLUEPRINT-0614-001` | `BP-BLUEPRINT-0614-AC-001` | `JEST-CASE backend/src/tvet/tvet.service.spec.ts::TvetService reassessment BP-BLUEPRINT-0614-AC-001 retains every attempt and offers support and appeal when the reassessment policy is exhausted` |
| US-91.6 The dashboard stays truthful with unassessed or invalidated evidence | `PRODUCT-D3-BPB-TVET-COMPETENCY` | `BP-BLUEPRINT-0615-001` | `BP-BLUEPRINT-0615-AC-001` | `JEST-CASE backend/src/tvet/tvet-catalog-pagination.service.spec.ts::TVET catalogue pagination progress BP-BLUEPRINT-0615-AC-001 shows truthful denominators and states without counting missing entries as failures` |
| US-91.7 Completing an example competency list without an award rule issues nothing | `PRODUCT-D3-BPB-TVET-COMPETENCY` | `BP-BLUEPRINT-0616-001` | `BP-BLUEPRINT-0616-AC-001` | `JEST-CASE backend/src/tvet/tvet.service.spec.ts::TvetService award decision BP-BLUEPRINT-0616-AC-001 issues no automatic award without a rule and a recorded decision` |
| US-91.8 Units authored under two accreditor fixtures include a practical-only rule and insert no universal vocabulary | `PRODUCT-D3-BPB-TVET-COMPETENCY` | `BP-TERTIARY-COMPETENCY-UNIT-VERSION-001` | `BP-TERTIARY-COMPETENCY-UNIT-VERSION-AC-001` | `JEST-CASE backend/src/tvet/tvet.service.spec.ts::TvetService competency unit versions BP-TERTIARY-COMPETENCY-UNIT-VERSION-AC-001 authors immutable unit versions under distinct accreditor rules without reclassifying learner evidence` |
| US-91.1 Missing, pending and invalidated evidence is never counted Not Yet Competent | `PRODUCT-D4-BPB-TVET-COMPETENCY` | `BP-BLUEPRINT-0610-001` | `BP-BLUEPRINT-0610-AC-001` | `JEST-CASE backend/src/tvet/tvet.controller.spec.ts::TvetController competency evidence BP-BLUEPRINT-0610-AC-001 keeps unassessed missing pending conflicted and invalidated evidence out of Not Yet Competent counts` |
| US-91.2 A plan with different theory and practical hours uses no 40/80 fallback | `PRODUCT-D4-BPB-TVET-COMPETENCY` | `BP-BLUEPRINT-0611-001` | `BP-BLUEPRINT-0611-AC-001` | `VITEST-CASE apps/portal/src/pages/tvet/CompetencyUnitDialog.test.tsx::CompetencyUnitDialog BP-BLUEPRINT-0611-AC-001 uses the versioned theory and practical hours with no 40/80 fallback` |
| US-91.3 A practical-only rule is assessable and a both-competent assumption is refused | `PRODUCT-D4-BPB-TVET-COMPETENCY` | `BP-BLUEPRINT-0612-001` | `BP-BLUEPRINT-0612-AC-001` | `VITEST-CASE apps/portal/src/pages/tvet/CompetencyAssessmentDialog.test.tsx::CompetencyAssessmentDialog BP-BLUEPRINT-0612-AC-001 applies the exact component rule and approved accommodations instead of a universal both-competent rule` |
| US-91.4 An accreditor rule unlike the example AND derives the exact result | `PRODUCT-D4-BPB-TVET-COMPETENCY` | `BP-BLUEPRINT-0613-001` | `BP-BLUEPRINT-0613-AC-001` | `JEST-CASE backend/src/tvet/tvet.controller.spec.ts::TvetController assessment derivation BP-BLUEPRINT-0613-AC-001 derives the result from the exact accreditor rule and refuses a non-independent assessor` |
| US-91.5 Exhausted reassessment policy and a replayed old attempt retain every attempt | `PRODUCT-D4-BPB-TVET-COMPETENCY` | `BP-BLUEPRINT-0614-001` | `BP-BLUEPRINT-0614-AC-001` | `VITEST-CASE apps/portal/src/pages/tvet/CompetencyAssessments.test.tsx::CompetencyAssessments BP-BLUEPRINT-0614-AC-001 retains every attempt and offers support and appeal when the reassessment policy is exhausted` |
| US-91.6 The dashboard stays truthful with unassessed or invalidated evidence | `PRODUCT-D4-BPB-TVET-COMPETENCY` | `BP-BLUEPRINT-0615-001` | `BP-BLUEPRINT-0615-AC-001` | `VITEST-CASE apps/portal/src/pages/tvet/CompetencySummaryPage.test.tsx::CompetencySummaryPage BP-BLUEPRINT-0615-AC-001 shows truthful denominators and states without counting missing entries as failures` |
| US-91.7 Completing an example competency list without an award rule issues nothing | `PRODUCT-D4-BPB-TVET-COMPETENCY` | `BP-BLUEPRINT-0616-001` | `BP-BLUEPRINT-0616-AC-001` | `JEST-CASE backend/src/tvet/tvet.controller.spec.ts::TvetController award decision BP-BLUEPRINT-0616-AC-001 issues no automatic award without a rule and a recorded decision` |
| US-91.8 Units authored under two accreditor fixtures include a practical-only rule and insert no universal vocabulary | `PRODUCT-D4-BPB-TVET-COMPETENCY` | `BP-TERTIARY-COMPETENCY-UNIT-VERSION-001` | `BP-TERTIARY-COMPETENCY-UNIT-VERSION-AC-001` | `VITEST-CASE apps/portal/src/pages/tvet/CompetencyUnits.test.tsx::CompetencyUnits BP-TERTIARY-COMPETENCY-UNIT-VERSION-AC-001 authors immutable unit versions under distinct accreditor rules without reclassifying learner evidence` |
| US-91.1 Missing, pending and invalidated evidence is never counted Not Yet Competent | `PRODUCT-D5-BPB-TVET-COMPETENCY` | `BP-BLUEPRINT-0610-001` | `BP-BLUEPRINT-0610-AC-001` | `JEST-CASE backend/src/common/graph-tvet-competency-acceptance.spec.ts::Graph tvet-competency acceptance BP-BLUEPRINT-0610-AC-001 keeps unassessed missing pending conflicted and invalidated evidence out of Not Yet Competent counts` |
| US-91.2 A plan with different theory and practical hours uses no 40/80 fallback | `PRODUCT-D5-BPB-TVET-COMPETENCY` | `BP-BLUEPRINT-0611-001` | `BP-BLUEPRINT-0611-AC-001` | `JEST-CASE backend/src/common/graph-tvet-competency-acceptance.spec.ts::Graph tvet-competency acceptance BP-BLUEPRINT-0611-AC-001 uses the versioned theory and practical hours with no 40/80 fallback` |
| US-91.3 A practical-only rule is assessable and a both-competent assumption is refused | `PRODUCT-D5-BPB-TVET-COMPETENCY` | `BP-BLUEPRINT-0612-001` | `BP-BLUEPRINT-0612-AC-001` | `JEST-CASE backend/src/common/graph-tvet-competency-acceptance.spec.ts::Graph tvet-competency acceptance BP-BLUEPRINT-0612-AC-001 applies the exact component rule and approved accommodations instead of a universal both-competent rule` |
| US-91.4 An accreditor rule unlike the example AND derives the exact result | `PRODUCT-D5-BPB-TVET-COMPETENCY` | `BP-BLUEPRINT-0613-001` | `BP-BLUEPRINT-0613-AC-001` | `JEST-CASE backend/src/common/graph-tvet-competency-acceptance.spec.ts::Graph tvet-competency acceptance BP-BLUEPRINT-0613-AC-001 derives the result from the exact accreditor rule and refuses a non-independent assessor` |
| US-91.5 Exhausted reassessment policy and a replayed old attempt retain every attempt | `PRODUCT-D5-BPB-TVET-COMPETENCY` | `BP-BLUEPRINT-0614-001` | `BP-BLUEPRINT-0614-AC-001` | `JEST-CASE backend/src/common/graph-tvet-competency-acceptance.spec.ts::Graph tvet-competency acceptance BP-BLUEPRINT-0614-AC-001 retains every attempt and offers support and appeal when the reassessment policy is exhausted` |
| US-91.6 The dashboard stays truthful with unassessed or invalidated evidence | `PRODUCT-D5-BPB-TVET-COMPETENCY` | `BP-BLUEPRINT-0615-001` | `BP-BLUEPRINT-0615-AC-001` | `JEST-CASE backend/src/common/graph-tvet-competency-acceptance.spec.ts::Graph tvet-competency acceptance BP-BLUEPRINT-0615-AC-001 shows truthful denominators and states without counting missing entries as failures` |
| US-91.7 Completing an example competency list without an award rule issues nothing | `PRODUCT-D5-BPB-TVET-COMPETENCY` | `BP-BLUEPRINT-0616-001` | `BP-BLUEPRINT-0616-AC-001` | `JEST-CASE backend/src/common/graph-tvet-competency-acceptance.spec.ts::Graph tvet-competency acceptance BP-BLUEPRINT-0616-AC-001 issues no automatic award without a rule and a recorded decision` |
| US-91.8 Units authored under two accreditor fixtures include a practical-only rule and insert no universal vocabulary | `PRODUCT-D5-BPB-TVET-COMPETENCY` | `BP-TERTIARY-COMPETENCY-UNIT-VERSION-001` | `BP-TERTIARY-COMPETENCY-UNIT-VERSION-AC-001` | `JEST-CASE backend/src/common/graph-tvet-competency-acceptance.spec.ts::Graph tvet-competency acceptance BP-TERTIARY-COMPETENCY-UNIT-VERSION-AC-001 authors immutable unit versions under distinct accreditor rules without reclassifying learner evidence` |

---

## Agent implementation request

Copy when asking an implementation agent to build this feature (`@` this file):

```text
Implement Feature 91 from @features/feature-91-tvet-competency.md on branch `feature/91-tvet-competency` (branch from current `dev`; PR to `dev` only).

Work graph tasks PRODUCT-D2..D5-BPB-TVET-COMPETENCY in order. For each, make every anchor in the Test Coverage Map and in features/anchors/BPB-TVET-COMPETENCY.json real: write the failing test first at the named path and full name, watch it fail, then implement, then watch it pass. Never edit a generated file by hand (Supabase types/client, supabase/config.toml, generated OpenAPI clients); regenerate through the pinned scripts (`cd backend && npm run swagger:export`) and review the whole diff.
Respect CLAUDE.md: tenant plus school/resource predicates in every backend query (Prisma bypasses RLS), validated class-validator DTOs on every endpoint, pages of at most 100, MUI v7 only on web, Flutter Material 3/Cupertino native only, no direct Supabase business-data calls from any client, no queued arbitrary HTTP mutations, god-file caps (service <= 200 lines, controller <= 150, portal src <= 300; extract helpers).
Run the canonical backend verification (`docker info` first, then `node scripts/canonical-backend-verification.mjs run` and `check`) and the relevant portal/Flutter suites before claiming anything is fixed. Record the round in scripts/masterpiece/state.json with spec_clauses.
Do not implement behaviour not in this spec. A choice marked OPEN in Blueprint Reconciliation stays unimplemented (the operation stays absent or denied at the server) until its decision id is DECIDED.
```

**Reference updates for this feature:** `backend/openapi.json` regenerated through the pinned scripts (unit-version, attempt, component, progress, award routes and registered error codes); the migrations under `supabase/migrations/` and `backend/prisma/schema.prisma` once the write-boundary OPEN item is closed (rule, unit-version, attempt, outcome, projection, accommodation, decision tables); `docs/architecture/RBAC.md` (curriculum-editor, assessor, accessibility-approver and award-authority capabilities) and `docs/architecture/ROUTE_CLASSIFICATION.md` (TVET routes). There is no `features/reference/` directory in the repository; a living behaviour note (distinct evidence states, rule-driven derivation, no automatic award) is kept in this file, not in a separate reference file.

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-TVET-COMPETENCY.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPB-TVET-COMPETENCY`: `backend/src/tvet/tvet-competency.controller.ts`, `backend/src/tvet/tvet-competency.helper.ts`, `backend/src/tvet/dto/tvet-competency.dto.ts`

---

## Definition of Done

- [ ] every anchor in the Test Coverage Map and `features/anchors/BPB-TVET-COMPETENCY.json` implemented and passing in its canonical check (JEST via the canonical backend verification; VITEST/PLAYWRIGHT/DART as named)
- [ ] Backend, portal and native work implemented per this spec (every **FR-00N** satisfied); success criteria **SC-00N** met
- [ ] migrations applied and reversible (`supabase/migrations/YYYYMMDDHHMMSS_description.sql`, RLS enabled, `tenant_id` on tenant-scoped tables); OpenAPI (`backend/openapi.json`) and generated TypeScript/Dart clients regenerated and freshness-checked
- [ ] isolation / authorization negative tests pass (wrong tenant, wrong school, wrong resource, stale or revoked authority, role-label-only claim)
- [ ] UX states (loading, empty, error, offline or online-only, denied, conflict, stale) and accessibility (WCAG 2.2 AA) verified for every enabled screen; list pages capped at 100 rows
- [ ] each mutation of the listed transitions proven by the mutation drill: remove one controlling guard, watch the named anchor fail, restore, watch it pass
- [ ] docs and living reference updated (API, data model, behaviour) in the same PR
- [ ] graph product completion recorded for D2..D5; release-profile status updated (see Release Status); no release claim made beyond that status
- [ ] static check proves zero hard-coded `competent`/`not_yet_competent` derivation and zero in-place update/delete of component outcomes remain
- [ ] projection rebuild equals the stored projection for the fixture set; counts of all states equal the denominator (property test)

---

## Out of Scope

- Placement and industry attachment (site evidence, logs, attestations, outcomes): [feature-92](feature-92-tvet-placement.md).
- Transcript, GPA, academic standing, recognition and appeal projections: [feature-90](feature-90-transcript-gpa.md); certificate or document issuance and signing: the issuance features (BPB-API-FILE-ISSUANCE, transcript issuance in feature 90).
- Programme, accreditor and curriculum structure authoring beyond unit versions: BPA-ACADEMIC-STRUCTURE, BPB-INSTITUTION-MODEL, BPB-TERTIARY-REGISTRATION.
- General (non-TVET) assessments and grades: BPA-ACADEMIC-PUBLICATION; the `backend/src/assessments` module is touched only where it provides ownership/CAS patterns reused here.
- Research supervision and examination: BPB-RESEARCH-SUPERVISION, BPB-TERTIARY-EXAMINATION.
- Any pass mark, vocabulary, hours or attempt default (all per-accreditor data).

---

## Release Status

- FIRST_SCHOOL_PORTAL_V1: none of the eight rows is enabled; TVET and competency records are outside the profile (sections 1 and 5) and absent/denied at the server.
- Waiting on owner decisions: a TVET release profile and institution, accreditor rule versions and vocabulary, assessor grant model, ADR-007 acceptance for signed enablement; proposed decision id OWNER-TVET-001.
- Post-launch / full-scope: rule engine, units/versions, attempts, projection, awards, native read-only progress view.

**Activation blockers from the register (generated).** 8 of the 8 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer: only together with the evidence, owner actions and observation window below; repository work alone ends at VERIFIED / CODE-CONVERGED and is reported as FIXED-NOT-LIVE where an owner action remains. This section claims nothing is implemented, enabled, lawful or healthy today.

### 1. Specification integrity

**Objective evidence that this spec is the correct, current, complete-enough expression of the intended outcome:**

- FRs cite `BP-BLUEPRINT-0610-001` .. `0616-001` and `BP-TERTIARY-COMPETENCY-UNIT-VERSION-001`; scenarios cite their acceptance ids; BLUEPRINT.md 5622-5688 and candidates BP-CAND-0610..0616 are listed with classes.
- Current-state deltas (hard-coded AND, failure default, in-place edit/delete, missing states, program_id NOT NULL, catalogue-only summary) were read from `tvet-assessments.service.ts`, `tvet-assessments.helpers.ts`, `schema.prisma` and `CompetencySummaryPage.tsx` on 2026-10-09.
- Scope claims (TVET and competency out of FIRST_SCHOOL_PORTAL_V1) come from the release profile sections 1 and 5.

**Evidence that would prove the specification wrong (falsifiers):**

- A real accreditor rule cannot be expressed by the declarative composition language (for example weighted components with moderation) - the rule model would need extension before any claim of completeness.
- Small institutions cannot supply an independent assessor, making the independence rule unworkable without a defined exception.
- Learners or instructors misread "Not yet assessed" in user testing as failure, or the dashboard states fail the accessibility check.
- Independent review finds a path that writes an overall result without a derivation record, or an award issued without a decision.

### 2. Implementation conformance

Trace per requirement (approved outcome -> reviewed requirement -> acceptance criterion -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control):

| Requirement | Acceptance criterion | Decision record | Implementation boundary | Independent evidence (D5 anchor) | Production signal | Recovery / containment |
|-------------|----------------------|-----------------|-------------------------|----------------------------------|-------------------|------------------------|
| `BP-BLUEPRINT-0610-001` | `BP-BLUEPRINT-0610-AC-001` | `DECISION::BP-BLUEPRINT-0610-001` | `PRODUCT-D3-BPB-TVET-COMPETENCY` / `PRODUCT-D4-BPB-TVET-COMPETENCY` | `JEST-CASE backend/src/common/graph-tvet-competency-acceptance.spec.ts::Graph tvet-competency acceptance BP-BLUEPRINT-0610-AC-001 keeps unassessed missing pending conflicted and invalidated evidence out of Not Yet Competent counts` | `competency_state_gauge{state}`, `competency_derivation_total`, `competency_conflicted_open`, zero derivations without a rule version | re-adjudicate with a reasoned superseding fact; rebuild projection; restrict the tenant or remove the operation from the profile |
| `BP-BLUEPRINT-0611-001` | `BP-BLUEPRINT-0611-AC-001` | `DECISION::BP-BLUEPRINT-0611-001` | `PRODUCT-D3-BPB-TVET-COMPETENCY` / `PRODUCT-D4-BPB-TVET-COMPETENCY` | `JEST-CASE backend/src/common/graph-tvet-competency-acceptance.spec.ts::Graph tvet-competency acceptance BP-BLUEPRINT-0611-AC-001 uses the versioned theory and practical hours with no 40/80 fallback` | `competency_state_gauge{state}`, `competency_derivation_total`, `competency_conflicted_open`, zero derivations without a rule version | re-adjudicate with a reasoned superseding fact; rebuild projection; restrict the tenant or remove the operation from the profile |
| `BP-BLUEPRINT-0612-001` | `BP-BLUEPRINT-0612-AC-001` | `DECISION::BP-BLUEPRINT-0612-001` | `PRODUCT-D3-BPB-TVET-COMPETENCY` / `PRODUCT-D4-BPB-TVET-COMPETENCY` | `JEST-CASE backend/src/common/graph-tvet-competency-acceptance.spec.ts::Graph tvet-competency acceptance BP-BLUEPRINT-0612-AC-001 applies the exact component rule and approved accommodations instead of a universal both-competent rule` | `competency_state_gauge{state}`, `competency_derivation_total`, `competency_conflicted_open`, zero derivations without a rule version | re-adjudicate with a reasoned superseding fact; rebuild projection; restrict the tenant or remove the operation from the profile |
| `BP-BLUEPRINT-0613-001` | `BP-BLUEPRINT-0613-AC-001` | `DECISION::BP-BLUEPRINT-0613-001` | `PRODUCT-D3-BPB-TVET-COMPETENCY` / `PRODUCT-D4-BPB-TVET-COMPETENCY` | `JEST-CASE backend/src/common/graph-tvet-competency-acceptance.spec.ts::Graph tvet-competency acceptance BP-BLUEPRINT-0613-AC-001 derives the result from the exact accreditor rule and refuses a non-independent assessor` | `competency_state_gauge{state}`, `competency_derivation_total`, `competency_conflicted_open`, zero derivations without a rule version | re-adjudicate with a reasoned superseding fact; rebuild projection; restrict the tenant or remove the operation from the profile |
| `BP-BLUEPRINT-0614-001` | `BP-BLUEPRINT-0614-AC-001` | `DECISION::BP-BLUEPRINT-0614-001` | `PRODUCT-D3-BPB-TVET-COMPETENCY` / `PRODUCT-D4-BPB-TVET-COMPETENCY` | `JEST-CASE backend/src/common/graph-tvet-competency-acceptance.spec.ts::Graph tvet-competency acceptance BP-BLUEPRINT-0614-AC-001 retains every attempt and offers support and appeal when the reassessment policy is exhausted` | `competency_state_gauge{state}`, `competency_derivation_total`, `competency_conflicted_open`, zero derivations without a rule version | re-adjudicate with a reasoned superseding fact; rebuild projection; restrict the tenant or remove the operation from the profile |
| `BP-BLUEPRINT-0615-001` | `BP-BLUEPRINT-0615-AC-001` | `DECISION::BP-BLUEPRINT-0615-001` | `PRODUCT-D3-BPB-TVET-COMPETENCY` / `PRODUCT-D4-BPB-TVET-COMPETENCY` | `JEST-CASE backend/src/common/graph-tvet-competency-acceptance.spec.ts::Graph tvet-competency acceptance BP-BLUEPRINT-0615-AC-001 shows truthful denominators and states without counting missing entries as failures` | `competency_state_gauge{state}`, `competency_derivation_total`, `competency_conflicted_open`, zero derivations without a rule version | re-adjudicate with a reasoned superseding fact; rebuild projection; restrict the tenant or remove the operation from the profile |
| `BP-BLUEPRINT-0616-001` | `BP-BLUEPRINT-0616-AC-001` | `DECISION::BP-BLUEPRINT-0616-001` | `PRODUCT-D3-BPB-TVET-COMPETENCY` / `PRODUCT-D4-BPB-TVET-COMPETENCY` | `JEST-CASE backend/src/common/graph-tvet-competency-acceptance.spec.ts::Graph tvet-competency acceptance BP-BLUEPRINT-0616-AC-001 issues no automatic award without a rule and a recorded decision` | `competency_state_gauge{state}`, `competency_derivation_total`, `competency_conflicted_open`, zero derivations without a rule version | re-adjudicate with a reasoned superseding fact; rebuild projection; restrict the tenant or remove the operation from the profile |
| `BP-TERTIARY-COMPETENCY-UNIT-VERSION-001` | `BP-TERTIARY-COMPETENCY-UNIT-VERSION-AC-001` | `DECISION::BP-TERTIARY-COMPETENCY-UNIT-VERSION-001` | `PRODUCT-D3-BPB-TVET-COMPETENCY` / `PRODUCT-D4-BPB-TVET-COMPETENCY` | `JEST-CASE backend/src/common/graph-tvet-competency-acceptance.spec.ts::Graph tvet-competency acceptance BP-TERTIARY-COMPETENCY-UNIT-VERSION-AC-001 authors immutable unit versions under distinct accreditor rules without reclassifying learner evidence` | `competency_state_gauge{state}`, `competency_derivation_total`, `competency_conflicted_open`, zero derivations without a rule version | re-adjudicate with a reasoned superseding fact; rebuild projection; restrict the tenant or remove the operation from the profile |

**Detect, contain, reverse:** detect through the signals above and the projection-rebuild comparison; contain by removing the TVET operations from the profile or restricting the tenant; reverse by appending superseding outcomes or decisions and rebuilding the projection from facts (nothing is edited in place).

### 3. Completion path

| State | What makes it true for this feature |
|-------|--------------------------------------|
| IMPLEMENTED | D2-D5 code and migrations written on `feature/91-tvet-competency`; every anchor exists at its named path and full name |
| VERIFIED | all anchors green on the exact tree under the canonical backend battery (and portal/Flutter suites where named); mutation drills recorded; coverage gate unchanged |
| CODE-CONVERGED | the content-addressed zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H (`MASTERPIECE_WORKFLOW.md`); learning may change the contract only before the zero anchor |
| RELEASE-READY | the exact artifact, expand-only migrations with legacy rows flagged unverified, rule fixtures for at least two accreditors including practical-only, independence and accommodation evidence, and recovery rehearsal (assessor invalidation, rule correction) are ready; not applicable to the controlled first-school release |
| PRODUCTION-COMPLETE | after a TVET profile is enabled, assessment, derivation, progress and award journeys are healthy through the observation window with owned follow-ups |

**FIXED-NOT-LIVE rule:** any item below that needs an owner or provider action is listed with its owner and is never reported as deployed or closed until that action is evidenced:

- Name the TVET institution, accreditor rules, vocabulary, attempt/cost/safety and award policy - owner: product owner (proposed OWNER-TVET-001).
- Define the assessor grant model and independence exceptions for small institutions - owner: institution + product (OWNER-GRANT-001 successor).
- Decide evidence file policy for assessment evidence - owner: product + security (OWNER-FILE-001 successor).
- Sign PROFILE-R1/R2 and, after ADR-007 acceptance, the release trust decisions for any profile enabling these rows - owner: accountable owner.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

---

## Read routes for the portal (J057, J058, J060) - PROVISIONAL 2026-12-30

Three reads the portal already calls. Each is admitted only by the stored grant of its own named capability at the leaf school (OWNER-GRANT-001 reader); a role label or role grant admits nothing. No operation is on a release list: in a release-restricted runtime each answers its not-enabled refusal. The requirement ids are pending registration (ledger BM-242).

| Route | Capability (stored grant) | Pending requirement | Acceptance criterion |
|-------|---------------------------|---------------------|----------------------|
| `GET /tvet/competency-rule-versions/:ruleVersionId` | `tvet.competency.rule_version.read` | `BP-TVET-COMPETENCY-RULE-READ-001` | `BP-TVET-COMPETENCY-RULE-READ-AC-001`: the holder reads an approved rule version of that school exactly as stored (vocabulary, components, composition, policy); no grant, a sibling school, another tenant, an unapproved or unknown version is refused |
| `GET /tvet/students/:studentId/units/:unitKey/attempts` | `tvet.competency.attempt.read` | `BP-TVET-ATTEMPT-LIST-001` | `BP-TVET-ATTEMPT-LIST-AC-001`: the holder reads every attempt of that learner for that unit version, newest first, paged at most 100, each with its recorded outcomes; a learner or unit version outside the school, or a unit key that is not the version's, answers not found |
| `GET /tvet/students/:studentId/awards/decisions` | `tvet.competency.award.decision.read` | `BP-TVET-AWARD-DECISION-LIST-001` | `BP-TVET-AWARD-DECISION-LIST-AC-001`: the holder reads the learner's immutable award decisions for one programme of that school, newest first, paged at most 100; superseded decisions stay listed |

PROVISIONAL (owner confirms before main): a holder of the attempt or decision capability reads every learner of the granted school (no narrowing to assigned units); a learner's own view is not part of these reads; no second factor is required by the catalogue (a grant may still require one).

## Portal approvals screen (J160, J161, J162) - PROVISIONAL 2027-01-01

The screen `/tvet/governed` ("Competency approvals") is the portal surface of the FR-017 request and review chain. It decides nothing: every act is judged by its route.

- J161 AC1: the menu entry opens only for a holder of `tvet.assessor_qualification_request.list`, `tvet.competency_rule_request.list` or `tvet.outcome_invalidation_request.list` in the capability projection, each answered to a person the school named for its family (`competency_assessor_qualifications`, `tvet.competency_rules`, `tvet.evidence_invalidation`); never in a release-restricted runtime.
- J161 AC2: a second person reads every stored value of a request, cleared and zero values included, and approves or rejects that request with a reason and evidence reference under one intent.
- J161 AC3: the author of a request is offered no decision on it.
- J161 AC4: a failed read is shown as "Could not load. Try again.", never as an empty list.
- J161 AC5: a failed read of the qualifications that may be withdrawn is shown as a failure with a retry, never as an empty picker.

The routes still admit by the FR-022 role list and the school-named approver; a holder of only a stored grant waits for staff admission.

## Request routes for rule publications and outcome invalidations (J160, J162) - PROVISIONAL 2027-01-01

`POST|GET /tvet/competency-rule-requests`, `POST /tvet/competency-rule-requests/:requestId/review` and the same three under `/tvet/outcome-invalidation-requests` publish the FR-017 chain over HTTP. Admission is that of the FR-022 sibling routes (role list, staff of the school to draft, school-named approver to read all and decide, never the author); no holder, role or capability is added.

- AC-J160-R1: a draft is stored with the session's actor as author and the request's own values.
- AC-J160-R2: the list answers one family of one school, at most 100, without the stored digest.
- AC-J160-R3: a decision without a proven second factor is refused with 403 MFA_REQUIRED before anything is written.
- AC-J160-R4: a decision with a proven factor reaches the FR-017 review of that family.

Each operation cites its own pending requirement and is on no release list; in a release-restricted runtime it answers its not-enabled refusal.

| Operation | Pending requirement | Acceptance criterion |
|-----------|---------------------|----------------------|
| `tvet.competency_rule_request.create` | `BP-TVET-RULE-REQUEST-CREATE-001` | `BP-TVET-RULE-REQUEST-CREATE-AC-001` |
| `tvet.competency_rule_request.list` | `BP-TVET-RULE-REQUEST-LIST-001` | `BP-TVET-RULE-REQUEST-LIST-AC-001` |
| `tvet.competency_rule_request.review` | `BP-TVET-RULE-REQUEST-REVIEW-001` | `BP-TVET-RULE-REQUEST-REVIEW-AC-001` |
| `tvet.outcome_invalidation_request.create` | `BP-TVET-INVALIDATION-REQUEST-CREATE-001` | `BP-TVET-INVALIDATION-REQUEST-CREATE-AC-001` |
| `tvet.outcome_invalidation_request.list` | `BP-TVET-INVALIDATION-REQUEST-LIST-001` | `BP-TVET-INVALIDATION-REQUEST-LIST-AC-001` |
| `tvet.outcome_invalidation_request.review` | `BP-TVET-INVALIDATION-REQUEST-REVIEW-001` | `BP-TVET-INVALIDATION-REQUEST-REVIEW-AC-001` |
