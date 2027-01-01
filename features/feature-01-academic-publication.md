# Feature: Academic Publication: Deliberate Attendance Marks and the Grade Lifecycle from Draft to Appeal

**Feature ID:** 01
**BrightPath feature:** BPA-ACADEMIC-PUBLICATION
**Branch pattern:** `feature/01-academic-publication`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Let teachers mark attendance deliberately from an explicit unmarked state and take every grade through distinct, versioned, separately authorized transitions (draft, submit, moderate, approve, publish, correct, withdraw, appeal), so that nothing is defaulted, skipped, overwritten, leaked before publication or turned into rank, conduct or progression decisions.
**Graph tasks:** PRODUCT-D1-BPA-ACADEMIC-PUBLICATION (spec) · PRODUCT-D2..D5-BPA-ACADEMIC-PUBLICATION (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-02](feature-02-academic-structure.md) `PRODUCT-D3-BPA-ACADEMIC-STRUCTURE` (before this feature's D4/D5); [feature-08](feature-08-cohort-profiles.md) `PRODUCT-D3-BPA-COHORT-PROFILES` (before this feature's D4/D5); [feature-09](feature-09-communication-moderation.md) `PRODUCT-D3-BPA-COMMUNICATION-MODERATION` (before this feature's D4/D5); [feature-15](feature-15-durable-process.md) `PRODUCT-D3-BPA-DURABLE-PROCESS` (before this feature's D4/D5); [feature-31](feature-31-record-boundaries.md) `PRODUCT-D3-BPA-RECORD-BOUNDARIES` (before this feature's D4/D5); [feature-57](feature-57-api-sync.md) `PRODUCT-D3-BPB-API-SYNC` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Co-delivered cluster (mutual D3 prerequisites, delivered together): 02, 05, 14, 15, 18, 19, 21, 30, 31, 36, 37, 39, 42, 52, 73. Functional context (informative, not graph edges): [feature-02-academic-structure.md](feature-02-academic-structure.md) (graph: PRODUCT-D3-BPA-ACADEMIC-STRUCTURE must be proved before this feature's D4/D5, and the reverse); [feature-08-cohort-profiles.md](feature-08-cohort-profiles.md) (graph: PRODUCT-D3-BPA-COHORT-PROFILES); graph tasks PRODUCT-D3-BPA-COMMUNICATION-MODERATION, PRODUCT-D3-BPA-DURABLE-PROCESS, PRODUCT-D3-BPA-RECORD-BOUNDARIES (calendar, cohort, assignment, enrolment and the attendance policy/session/commit/correct/projection rows) and PRODUCT-D3-BPB-API-SYNC; GRAPH-SETUP and BLUEPRINT-SEMANTICS.
**Related:** PRODUCT_SPEC: BP-ATTENDANCE-CAPTURE-001, BP-ATTENDANCE-BULK-001, BP-BLUEPRINT-0183-001, BP-GRADE-DRAFT-001, BP-GRADE-BULK-DRAFT-001, BP-GRADE-SUBMIT-001, BP-GRADE-MODERATE-001, BP-GRADE-APPROVE-001, BP-GRADE-PUBLISH-001, BP-GRADE-CORRECT-001, BP-GRADE-WITHDRAW-001, BP-GRADE-APPEAL-001. ADR-005, ADR-006, ADR-007. OWNER_DECISIONS_2026-10-07 LB-05, LB-07-ACADEMIC, LB-07-ATTENDANCE, OWNER-UX-001-Q2, LB-06-F16, LB-18. UX_SPEC section 4 (attendance journey).

---

## User Stories

### US-01.1: Keep core grading free of rank, conduct, ability and progression
**As a** principal and product owner  
**I want** the grade lifecycle to publish only grades  
**So that** no report, API or event output carries rank, inferred ability, risk or a progression decision unless its own accepted operation exists

**Priority:** P1  
**Independent test:** Publish grades and inspect report, API and event output: no rank, class position, inferred ability, risk label or progression decision appears.  
**Acceptance scenarios:** see US-01.1 under Acceptance Criteria

### US-01.2: Mark each learner deliberately from an explicit unmarked state
**As an** assigned teacher  
**I want to** open a roster where every learner is unmarked and mark each one deliberately  
**So that** no default, blank, scroll, focus, gesture or navigation ever marks present, a stale roster never overwrites another teacher and missing marks are never absence

**Priority:** P1  
**Independent test:** Open a roster, scroll and focus every row (nothing marked), mark some learners, submit from a stale roster: unmarked stay unmarked, the stale submission is a typed conflict with both versions retained.  
**Acceptance scenarios:** see US-01.2 under Acceptance Criteria

### US-01.3: Apply an approved bulk status only after deliberate review
**As an** assigned teacher at a school that approved bulk marking  
**I want to** apply one named status to the remaining unmarked learners after a confirmation that shows the exact scope  
**So that** the control is absent when disabled, never silently defaults present and is fully reversible before commit

**Priority:** P3  
**Independent test:** With bulk disabled the control is absent; with it enabled, apply it to the remaining learners with confirmation, undo before commit, and verify already-marked entries were excluded.  
**Acceptance scenarios:** see US-01.3 under Acceptance Criteria

### US-01.4: Save an authorized grade draft with exact provenance
**As a** teacher assigned to the subject and cohort  
**I want to** save a draft grade for my learners against the exact assessment, policy and roster versions  
**So that** range, type, wrong-learner and stale-assignment errors are refused, concurrent edits conflict instead of overwriting and a draft never publishes

**Priority:** P1  
**Independent test:** Save drafts with out-of-range values, a wrong learner, an expired assignment, a changed scale and a replayed offline draft: refused or conflicted with both versions kept; nothing is published.  
**Acceptance scenarios:** see US-01.4 under Acceptance Criteria

### US-01.5: Apply an explicitly confirmed bulk grade-draft transformation
**As a** teacher at a school that approved bulk draft changes  
**I want to** preview the exact learner and value changes of a bulk transformation and confirm it deliberately  
**So that** blanks never become zero, stale versions refuse and every change is reversible before authoritative submission

**Priority:** P3  
**Independent test:** With the feature off it is unavailable; with it on, preview before/after values, confirm, undo before submit, and attempt it on a stale version: refused.  
**Acceptance scenarios:** see US-01.5 under Acceptance Criteria

### US-01.6: Submit a draft for the configured next review state
**As a** teacher  
**I want to** submit a complete draft to the review state my school's policy configures  
**So that** missing or incomplete grades, stale inputs, replays and concurrent corrections can neither skip a required review nor expose the grade

**Priority:** P1  
**Independent test:** Submit with a missing grade, after the assessment changed, twice, and during a concurrent correction: refused, conflicted or collapsed to one submission; the configured review is never skipped.  
**Acceptance scenarios:** see US-01.6 under Acceptance Criteria

### US-01.7: Record a configured moderation outcome
**As a** moderator (only if the school's policy has that stage)  
**I want to** record a moderation outcome with author and reviewer provenance  
**So that** reviewer conflicts, stale versions, partial cohorts and revision requests never publish and deterministic auto-grading never discloses results before authorization

**Priority:** P2  
**Independent test:** Moderate with a conflicted reviewer, a stale version and a partial cohort: refused or recorded as a revision request; nothing is published; auto-graded scores are stored but hidden from learners.  
**Acceptance scenarios:** see US-01.7 under Acceptance Criteria

### US-01.8: Approve or reject under separation of duties
**As an** authorized approver  
**I want to** approve or reject an eligible grade version  
**So that** self-approval where forbidden, stale moderation, revoked authority and duplicate decisions never create two outcomes or a publication

**Priority:** P1  
**Independent test:** Approve as the preparer, with revoked authority, on a stale version and twice: denied or collapsed to one outcome; an independent authorized reviewer succeeds.  
**Acceptance scenarios:** see US-01.8 under Acceptance Criteria

### US-01.9: Publish one approved grade version to its exact audience
**As an** authorized publisher  
**I want to** publish an approved grade version to the school's authorized staff audience  
**So that** draft, rejected, withdrawn or stale grades, relationship changes, partial cohorts and notification failures never leak a grade or silently omit authoritative state

**Priority:** P1  
**Independent test:** Probe lists, aggregates, exports, notifications, events, files and caches for unpublished-grade canaries; publish a draft, a rejected and a stale version: each is refused and no channel exposes the value.  
**Acceptance scenarios:** see US-01.9 under Acceptance Criteria

### US-01.10: Correct a published grade by appending a reasoned version
**As an** authorized corrector  
**I want to** append a reasoned correction that supersedes a published value without erasing it  
**So that** the prior value stays immutable as authorized history, stale or concurrent corrections follow the approval path and cached projections are fenced through catch-up

**Priority:** P1  
**Independent test:** Correct a published grade while a projection is cached, concurrently with another correction, and attempt to delete the original value: new linked version, one winner, integrity check fails on deletion.  
**Acceptance scenarios:** see US-01.10 under Acceptance Criteria

### US-01.11: Withdraw a published grade from the current projection
**As an** authorized withdrawer  
**I want to** withdraw a published grade with a reason without erasing history  
**So that** every channel exposes one current state, cached or offline projections are fenced and evidence is preserved

**Priority:** P1  
**Independent test:** Withdraw a published grade and probe lists, exports, events and caches: one current state, history retained, no withdrawn value visible to unauthorized audiences.  
**Acceptance scenarios:** see US-01.11 under Acceptance Criteria

### US-01.12: File and resolve a grade appeal through an independent path
**As an** authorized appellant and independent reviewer (only if the school's policy has an appeal stage)  
**I want to** submit, decide and close an appeal within the configured procedure  
**So that** deadline, standing, reviewer conflict and evidence minimum are explicit and an appeal never rewrites a grade by itself

**Priority:** P3  
**Independent test:** File an appeal after the deadline, with a conflicted reviewer and with no evidence: refused with notice; a valid appeal is decided by an impartial reviewer and links to a correction without overwriting the published grade.  
**Acceptance scenarios:** see US-01.12 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-BLUEPRINT-0183-001): The platform MUST NOT produce rank, class position, inferred ability, conduct, risk or progression from the core grade lifecycle; report, API and event output MUST carry none of them without their own separate accepted operation. This control prerequisite grants no end-user capability by itself.
  - Acceptance `BP-BLUEPRINT-0183-AC-001`: Publish grades and inspect report/API/event output: no rank, inferred ability, risk or progression decision appears without its separate accepted operation.
- **FR-002** (BP-ATTENDANCE-CAPTURE-001): The platform MUST let the assigned teacher deliberately assign one enabled attendance status to one roster learner while retaining local intent and provenance. Every learner MUST initialize `UNMARKED`; no default, blank, scroll, focus, gesture or navigation MAY mark present; every enabled status MUST be accessible and reversible before commit; a stale roster MUST NOT overwrite another teacher's commit; missing marks MUST NOT count as absence or trigger risk, promotion or guardian messages; course-session reuse MUST NOT be treated as approval of course variants. The list of classes the caller may mark (`GET /attendance/markable-classes`) MUST also be admitted by a current teacher grant of `BP-ATTENDANCE-CAPTURE-001` when the caller holds no role label that admits it. On that grant path it MUST list only the classes of the granted schools in the current academic year that the configured session open accepts for that teacher (homeroom teacher of the class or of one of its sections, or a live teaching assignment), under explicit tenant and school predicates, and MUST refuse an impersonated request and a caller with no live grant. The role-label admission and its scope are unchanged.
  - Acceptance `FR-002-AC-MARKABLE-CATALOGUE` (PROVISIONAL, ledger BM-296; owner confirms before main): `GET /attendance/markable-classes` is the catalogued operation `attendance.class.markable_list`. A release-restricted runtime refuses it until an active manifest admits that exact id. It cites `BP-ATTENDANCE-MARKABLE-CLASS-LIST-001`, pending registration, so it is on no release list. It pages by the class-id cursor only, with no offset page (INV-VERIFY-202). *Verified by:* `backend/src/release-catalogue/release-catalogue-last-piece-reads.spec.ts`.
  - Acceptance `FR-002-AC-COMMIT-GRANT`: over the real school-capability guard, a teacher who holds only a stored grant commits a configured session and a replay of the intent returns the same commit; with no grant, or a role label only, the commit answers 403 and writes nothing. *Verified by:* `backend/src/attendance/attendance-configured-commit.teacher-grant.spec.ts`.
  - Acceptance `BP-ATTENDANCE-CAPTURE-AC-001`: every learner initializes `UNMARKED`; no default, blank, scroll, focus, gesture or navigation marks present; every enabled status is accessible and reversible before commit
  - Acceptance `BP-BLUEPRINT-0186-R01-AC-001`: Leave a mark UNMARKED and compute projection under named denominator/exclusions; it cannot count as absence or trigger risk/promotion, and bulk present needs deliberate approved review.
  - Acceptance `BP-BLUEPRINT-0316-R01-AC-001`: A stale roster submission cannot overwrite another teacher's commit; default learners stay unmarked and bulk present requires deliberate confirmation while both versions remain recoverable.
  - Acceptance `BP-BLUEPRINT-0366-R01-AC-001`: Walk an authorized teacher through changed roster, unmarked defaults, confirmed bulk mark, device-only save, conflict and reasoned correction; selecting absent creates no unapproved guardian message.
  - Acceptance `BP-BLUEPRINT-0473-R02-AC-001`: Load a roster, change enrollment elsewhere, then replay offline marks; return a typed roster conflict without overwriting another teacher correction or defaulting missing learners to present.
  - Acceptance `BP-BLUEPRINT-0518-R03-AC-001`: Reuse existing attendance capture/commit IDs for a course session; require extra course-enrollment, evidence-source and eligibility criteria rather than treating reuse as approval. Remove the separate course eligibility, warning or disclosure mapping while retaining attendance capture/commit mappings: the candidate cannot claim coverage for the removed outcome. Each reused attendance operation retains its own distinct criterion and current course-enrolment/evidence-source checks.
  - Acceptance `BP-BLUEPRINT-0524-R01-AC-001`: Lose acknowledgement after offline aggregate attendance commit; reconcile one complete roster intent with current assignment and preserve conflicts instead of replaying arbitrary HTTP. For native course capture, a missing preload/queue bound or custody rule refuses before saved/available UI. Exhaust storage, interrupt schema/key migration, revoke the relationship, switch principal/tenant and lose the device before sync: retain permitted intent or an explicit lock/repair/loss state, never another principal's data or an invented server commit.
- **FR-003** (BP-ATTENDANCE-BULK-001): The platform MUST, only if separately approved, let a teacher deliberately apply one named status to the remaining eligible learners before commit. The control MUST be absent when disabled; when enabled it MUST announce its scope, require confirmation, exclude already marked or changed entries, be fully reversible before commit and force review, and MUST NEVER silently default present.
  - Acceptance `BP-ATTENDANCE-BULK-AC-001`: the control is absent when disabled; when enabled it announces scope, requires confirmation, excludes already marked/changed roster entries, is fully reversible pre-commit and forces review—never silently defaults present
  - Acceptance `BP-BLUEPRINT-0186-R02-AC-001`: Leave a mark UNMARKED and compute projection under named denominator/exclusions; it cannot count as absence or trigger risk/promotion, and bulk present needs deliberate approved review.
  - Acceptance `BP-BLUEPRINT-0316-R02-AC-001`: A stale roster submission cannot overwrite another teacher's commit; default learners stay unmarked and bulk present requires deliberate confirmation while both versions remain recoverable.
  - Acceptance `BP-BLUEPRINT-0366-R02-AC-001`: Walk an authorized teacher through changed roster, unmarked defaults, confirmed bulk mark, device-only save, conflict and reasoned correction; selecting absent creates no unapproved guardian message.
  - Acceptance `BP-BLUEPRINT-0473-R03-AC-001`: Load a roster, change enrollment elsewhere, then replay offline marks; return a typed roster conflict without overwriting another teacher correction or defaulting missing learners to present.
  - Acceptance `BP-BLUEPRINT-0518-R04-AC-001`: Reuse existing attendance capture/commit IDs for a course session; require extra course-enrollment, evidence-source and eligibility criteria rather than treating reuse as approval. Remove the separate course eligibility, warning or disclosure mapping while retaining attendance capture/commit mappings: the candidate cannot claim coverage for the removed outcome. Each reused attendance operation retains its own distinct criterion and current course-enrolment/evidence-source checks.
- **FR-004** (BP-GRADE-DRAFT-001): The platform MUST save one authorized learner assessment grade draft with exact base and provenance. Range/type errors, a wrong learner, cohort or subject, concurrent edits, offline replay and a lost response MUST retain authored intent without publishing; focus, scroll, navigation and blank fields MUST NOT set scores; NestJS MUST recompute totals under the bound policy and a client total MUST NOT override it; an expired assignment MUST deny even with the same role and tenant; a changed scale after a device draft MUST conflict without rounding or default scores. The read of one assessment (`GET /assessments/{id}`, the name and bounds of the assessment being entered) MUST also be admitted by a current teacher grant of `BP-GRADE-DRAFT-001` when no role label of the caller admits it (INV-AUTHZ-046). On that grant path it MUST return only an assessment of a granted school whose class and subject the caller is assigned to teach now, under explicit tenant and school predicates: an assessment outside the granted schools answers not found, another class or subject is refused, and an impersonated request or a caller with no live grant is refused. The grant admits neither the statistics nor the grades of an assessment, and the role-label admission is unchanged. PROVISIONAL (ledger BM-241): the assessment read joins a release list only by the owner's signed profile; until the owner registers its requirement its catalogue row cites the pending id `BP-ASSESSMENT-READ-001`.
  - Acceptance `BP-GRADE-DRAFT-AC-001`: range/type, wrong learner/cohort/subject, concurrent edit, offline replay and lost response retain authored intent without publishing it
  - Acceptance `BP-ASSESSMENT-READ-AC-001` (the read of one assessment, `GET /assessments/{id}`; PROVISIONAL, ledger BM-241, pending id `BP-ASSESSMENT-READ-001`): a caller with no role label and a current teacher grant of `BP-GRADE-DRAFT-001` reads an assessment of a granted school whose class and subject they are assigned to teach now; another class or subject, a homeroom-only class and an ended assignment are refused; an assessment of a school outside the grant or of another tenant, or a missing one, answers not found; no grant, a revoked, other-tenant or non-teacher grant and an impersonated request are refused; the grant admits neither the statistics nor the grades of the assessment; a labelled teacher reads as before; and the route is not served without its own manifest admission.
  - Acceptance `BP-BLUEPRINT-0055-R01-AC-001`: Attempt to publish a draft or mutate a prior published grade: deny; authorized correction follows configured review with prior provenance retained.
  - Acceptance `BP-BLUEPRINT-0176-R01-AC-001`: Tamper with a client-calculated total and submit exact source values: NestJS recomputes under the bound policy; binary-float rounding or client total cannot override result.
  - Acceptance `BP-BLUEPRINT-0178-R02-AC-001`: Remove or expire subject assignment just before grade save; deny even with the same teacher role and same tenant.
  - Acceptance `BP-BLUEPRINT-0184-R01-AC-001`: Focus/scroll/navigation and blank fields do not set scores; a bulk change previews exact learner/value set, confirms deliberately and can be reversed before authoritative commit.
  - Acceptance `BP-BLUEPRINT-0185-R01-AC-001`: Restart offline after drafting, change server assignment/policy and reconnect: retain both versions with explicit conflict; no queued draft may publish a grade.
  - Acceptance `BP-BLUEPRINT-0317-R01-AC-001`: Changing assessment scale after a device draft causes conflict without rounding/default scores; offline controls cannot moderate, publish, correct or withdraw authoritative grades.
  - Acceptance `BP-BLUEPRINT-0474-R01-AC-001`: Publish a draft grade without required independent moderation or expose a withdrawn grade; both fail while authorized correction appends a new version.
- **FR-005** (BP-GRADE-BULK-DRAFT-001): The platform MUST apply an optional bulk transformation to a named grade draft cohort only when separately approved and explicitly confirmed. The feature MUST remain unavailable unless approved; the preview MUST show exact learners and before/after values; blanks MUST NOT become zero; stale versions MUST refuse; draft changes MUST remain reversible before commit.
  - Acceptance `BP-GRADE-BULK-DRAFT-AC-001`: The feature remains unavailable unless separately approved; preview shows exact learners and before/after values, blanks never become zero, stale versions refuse and draft changes remain reversible before commit.
- **FR-006** (BP-GRADE-SUBMIT-001): The platform MUST submit one draft grade for the configured next review state. Missing or incomplete grades, a stale assessment, assignment, roster or policy, replay and a concurrent correction MUST NOT skip a required review or expose the grade; compare-and-set MUST reject a stale base and retain both the authored intent and the current authorized version.
  - Acceptance `BP-GRADE-SUBMIT-AC-001`: missing/incomplete grades, stale assessment/assignment, replay and concurrent correction cannot skip a required review or expose the grade
  - Acceptance `BP-BLUEPRINT-0055-R02-AC-001`: Attempt to publish a draft or mutate a prior published grade: deny; authorized correction follows configured review with prior provenance retained.
  - Acceptance `BP-BLUEPRINT-0177-R01-AC-001`: Attempt to skip required moderation/approval or overwrite publication: refuse; return/correction/appeal retains actor, policy, reason and previous-version link.
  - Acceptance `BP-BLUEPRINT-0180-R01-AC-001`: Change roster, assignment, assessment or grading policy between draft and commit; CAS rejects stale base and retains both authored intent and current authorized version.
  - Acceptance `BP-BLUEPRINT-0184-R02-AC-001`: Focus/scroll/navigation and blank fields do not set scores; a bulk change previews exact learner/value set, confirms deliberately and can be reversed before authoritative commit.
  - Acceptance `BP-BLUEPRINT-0317-R02-AC-001`: Changing assessment scale after a device draft causes conflict without rounding/default scores; offline controls cannot moderate, publish, correct or withdraw authoritative grades.
  - Acceptance `BP-BLUEPRINT-0474-R02-AC-001`: Publish a draft grade without required independent moderation or expose a withdrawn grade; both fail while authorized correction appends a new version.
- **FR-007** (BP-GRADE-MODERATE-001): The platform MUST record one configured moderation outcome without implicit approval. Reviewer conflict, a stale version, a partial cohort and a revision request MUST preserve author and reviewer provenance and MUST NOT publish; deterministic auto-graded scores MUST be stored as evidence while learner disclosure stays denied until separate publication authority permits it, and human-reviewed responses MUST retain grader, rubric, moderation and correction provenance.
  - Acceptance `BP-GRADE-MODERATE-AC-001`: reviewer conflict, stale version, partial cohort and revision request preserve author/reviewer provenance and do not publish
  - Acceptance `BP-BLUEPRINT-0055-R03-AC-001`: Attempt to publish a draft or mutate a prior published grade: deny; authorized correction follows configured review with prior provenance retained.
  - Acceptance `BP-BLUEPRINT-0177-R02-AC-001`: Attempt to skip required moderation/approval or overwrite publication: refuse; return/correction/appeal retains actor, policy, reason and previous-version link.
  - Acceptance `BP-BLUEPRINT-0474-R03-AC-001`: Publish a draft grade without required independent moderation or expose a withdrawn grade; both fail while authorized correction appends a new version.
  - Acceptance `BP-BLUEPRINT-0659-R01-AC-001`: Auto-grade deterministic questions while moderation/publication is pending; persist score evidence but deny learner result disclosure until authorized. Grade deterministic responses using the exact immutable key; human-reviewed responses retain current grader, rubric, moderation and correction provenance. Final calculation binds approved scoring/accommodation versions and remains unavailable to learners until separate publication authority permits it.
- **FR-008** (BP-GRADE-APPROVE-001): The platform MUST approve or reject one eligible grade version under configured separation of duties. Self-approval where forbidden (including through another held role), stale moderation, revoked authority and a duplicate decision MUST NOT create two outcomes or a publication; omitting a stage MUST never auto-approve it.
  - Acceptance `BP-GRADE-APPROVE-AC-001`: self-approval where forbidden, stale moderation, revoked authority and duplicate decision cannot create two outcomes or publication
  - Acceptance `BP-BLUEPRINT-0055-R04-AC-001`: Attempt to publish a draft or mutate a prior published grade: deny; authorized correction follows configured review with prior provenance retained.
  - Acceptance `BP-BLUEPRINT-0177-R03-AC-001`: Attempt to skip required moderation/approval or overwrite publication: refuse; return/correction/appeal retains actor, policy, reason and previous-version link.
  - Acceptance `BP-BLUEPRINT-0179-R01-AC-001`: Preparer attempts approval/publication where policy forbids it, including through another held role: deny; independent authorized reviewer may act.
  - Acceptance `BP-BLUEPRINT-0474-R04-AC-001`: Publish a draft grade without required independent moderation or expose a withdrawn grade; both fail while authorized correction appends a new version.
- **FR-009** (BP-GRADE-PUBLISH-001): The platform MUST publish one approved grade version to its exact authorized audience (authorized staff only in FIRST_SCHOOL_PORTAL_V1). A draft, rejected, withdrawn or stale grade, a learner/guardian relationship change, a partial cohort and a notification failure MUST NOT leak or silently omit authoritative publication state; no list, aggregate, export, notification, event, file or cached/offline channel MAY expose an unpublished value; offline controls MUST NOT moderate, publish, correct or withdraw authoritative grades.
  - Acceptance `BP-GRADE-PUBLISH-AC-001`: draft/rejected/withdrawn/stale grade, learner/guardian relationship change, partial cohort and notification failure cannot leak or silently omit authoritative publication state
  - Acceptance `BP-BLUEPRINT-0055-R05-AC-001`: Attempt to publish a draft or mutate a prior published grade: deny; authorized correction follows configured review with prior provenance retained.
  - Acceptance `BP-BLUEPRINT-0177-R04-AC-001`: Attempt to skip required moderation/approval or overwrite publication: refuse; return/correction/appeal retains actor, policy, reason and previous-version link.
  - Acceptance `BP-BLUEPRINT-0182-R01-AC-001`: Probe lists, aggregates, exports, notifications, events, files and cached/offline data for unpublished grade canaries; no channel may expose the value outside current authorized history policy.
  - Acceptance `BP-BLUEPRINT-0317-R03-AC-001`: Changing assessment scale after a device draft causes conflict without rounding/default scores; offline controls cannot moderate, publish, correct or withdraw authoritative grades.
  - Acceptance `BP-BLUEPRINT-0474-R05-AC-001`: Publish a draft grade without required independent moderation or expose a withdrawn grade; both fail while authorized correction appends a new version.
  - Acceptance `BP-BLUEPRINT-0659-R02-AC-001`: Auto-grade deterministic questions while moderation/publication is pending; persist score evidence but deny learner result disclosure until authorized. Grade deterministic responses using the exact immutable key; human-reviewed responses retain current grader, rubric, moderation and correction provenance. Final calculation binds approved scoring/accommodation versions and remains unavailable to learners until separate publication authority permits it.
- **FR-010** (BP-GRADE-CORRECT-001): The platform MUST append one reasoned authorized grade correction as a linked version. The prior published value MUST remain immutable and visible only as authorized history; stale or concurrent correction and re-publication MUST follow the configured approval path; stale current projections MUST be fenced through catch-up; deleting the original value MUST fail integrity checks because original, new value and reason stay linked; a correction on appeal MUST atomically supersede affected standing and transcript projections without erasing the historically verifiable issued artifact.
  - Acceptance `BP-GRADE-CORRECT-AC-001`: prior published value remains immutable and visible only as authorized history; stale/concurrent correction and re-publication follow the configured approval path
  - Acceptance `BP-BLUEPRINT-0055-R06-AC-001`: Attempt to publish a draft or mutate a prior published grade: deny; authorized correction follows configured review with prior provenance retained.
  - Acceptance `BP-BLUEPRINT-0177-R05-AC-001`: Attempt to skip required moderation/approval or overwrite publication: refuse; return/correction/appeal retains actor, policy, reason and previous-version link.
  - Acceptance `BP-BLUEPRINT-0181-R01-AC-001`: Correct/withdraw a published value while guardian caches it: retain prior authorized history, append a linked version and fence stale current projections through catch-up.
  - Acceptance `BP-BLUEPRINT-0474-R06-AC-001`: Publish a draft grade without required independent moderation or expose a withdrawn grade; both fail while authorized correction appends a new version.
  - Acceptance `BP-BLUEPRINT-0592-R02-AC-001`: Correct a grade on appeal during transcript publication; retain independent reviewer reasons, append a new result and atomically supersede affected standing/transcript projections. An appeal affected by outage, inaccessible notice or required accommodation follows the approved exception rule. An impartial reviewer can confirm, remand or correct with reason and notice of the next review path; corrected results supersede projections without erasing the historically verifiable issued artifact.
  - Acceptance `BP-BLUEPRINT-0593-R02-AC-001`: Correct a grade and delete the original audit value; integrity checks fail because original/new values and the reason must remain linked.
- **FR-011** (BP-GRADE-WITHDRAW-001): The platform MUST withdraw one published grade from the current projection without erasing history. Authorization, reason, notice/appeal, cached/offline projection and reissue cases MUST expose one current state and preserve evidence; a withdrawn grade MUST stay invisible to unauthorized audiences and every probed channel.
  - Acceptance `BP-GRADE-WITHDRAW-AC-001`: authorization, reason, notice/appeal, cached/offline projection and reissue cases expose one current state and preserve evidence
  - Acceptance `BP-BLUEPRINT-0055-R07-AC-001`: Attempt to publish a draft or mutate a prior published grade: deny; authorized correction follows configured review with prior provenance retained.
  - Acceptance `BP-BLUEPRINT-0177-R06-AC-001`: Attempt to skip required moderation/approval or overwrite publication: refuse; return/correction/appeal retains actor, policy, reason and previous-version link.
  - Acceptance `BP-BLUEPRINT-0181-R02-AC-001`: Correct/withdraw a published value while guardian caches it: retain prior authorized history, append a linked version and fence stale current projections through catch-up.
  - Acceptance `BP-BLUEPRINT-0182-R02-AC-001`: Probe lists, aggregates, exports, notifications, events, files and cached/offline data for unpublished grade canaries; no channel may expose the value outside current authorized history policy.
  - Acceptance `BP-BLUEPRINT-0474-R07-AC-001`: Publish a draft grade without required independent moderation or expose a withdrawn grade; both fail while authorized correction appends a new version.
- **FR-012** (BP-GRADE-APPEAL-001): The platform MUST submit, decide and close one grade appeal under an approved procedure. Deadline, standing/relationship, reviewer conflict, evidence minimum, decision notice and correction linkage MUST be explicit; an appeal MUST NOT rewrite a grade; the reviewer MAY confirm, remand or correct with reason and notice of the next review path, and an outage, inaccessible notice or accommodation MUST follow the approved exception rule.
  - Acceptance `BP-GRADE-APPEAL-AC-001`: deadline, standing/relationship, reviewer conflict, evidence minimum, decision notice and correction linkage are explicit; appeal existence does not rewrite a grade
  - Acceptance `BP-BLUEPRINT-0055-R08-AC-001`: Attempt to publish a draft or mutate a prior published grade: deny; authorized correction follows configured review with prior provenance retained.
  - Acceptance `BP-BLUEPRINT-0177-R07-AC-001`: Attempt to skip required moderation/approval or overwrite publication: refuse; return/correction/appeal retains actor, policy, reason and previous-version link.
  - Acceptance `BP-BLUEPRINT-0474-R08-AC-001`: Publish a draft grade without required independent moderation or expose a withdrawn grade; both fail while authorized correction appends a new version.
  - Acceptance `BP-BLUEPRINT-0592-R01-AC-001`: Correct a grade on appeal during transcript publication; retain independent reviewer reasons, append a new result and atomically supersede affected standing/transcript projections. An appeal affected by outage, inaccessible notice or required accommodation follows the approved exception rule. An impartial reviewer can confirm, remand or correct with reason and notice of the next review path; corrected results supersede projections without erasing the historically verifiable issued artifact.
- **FR-013** (BP-RELEASE-AC-001, LB-05, LB-07-ACADEMIC): Operations enabled by FIRST_SCHOOL_PORTAL_V1 (attendance capture and grade draft, submit, approve, publish, correct, withdraw: list A rows 25 and 30-35) MUST be reachable only through their catalogue operation ids; grade moderation and appeal are enabled only if the school's written policy has that stage; attendance bulk and grade bulk draft stay absent or denied at the server; the grade rows leave the profile if the school's written assessment policy is not supplied by 2026-11-06.
- **FR-014** (BP-GRADE-APPROVE-001, BP-GRADE-PUBLISH-001, BP-GRADE-CORRECT-001, BP-GRADE-WITHDRAW-001, BP-GRADE-DRAFT-001, LB-07-ACADEMIC): A grade's submitter MUST NOT approve their own grade; publication MUST be an explicit act to the school's authorized staff only (no learner or guardian sees it through BrightPath in the first profile); a published grade is corrected or withdrawn only by appending a reasoned version; no scale, weight, rounding rule, pass mark or quorum is invented.
- **FR-015** (LB-07-ATTENDANCE, OWNER-UX-001-Q2, LB-06-F16, LB-18): In the first profile attendance capture runs in the web portal online-only (a profile-approved exception that ends when the native app ships to the school); there is no mark-all-present and no default-present; a register commits only when complete (owned by BP-ATTENDANCE-COMMIT-001); corrections append superseding versions; the portal offline queue is disabled and nothing is saved locally on connectivity loss.
- **FR-016** (INV-TENANCY-001, ADR-006, INV-AUTHZ-022): Every attendance and grade query and write MUST carry explicit `tenant_id` and the school leaf `organization_id`, resolve learner, subject, cohort and assignment inside that scope and use one immutable authorization snapshot per request; the live `grades`, `assessments` and attendance tables carry `tenant_id` and need the leaf before new operations are enabled.
- **FR-017** (INV-CONC-002, INV-CONC-008, INV-CONC-015, INV-CONC-019): Every mutating operation MUST declare `ZERO_OR_ONE` effect cardinality bound to the operation, actor/scope, `intent_id` and effect digest; every replayable entity MUST have conflict evidence and snapshot replays MUST prove and atomically consume their base version; both authored intent and the current authoritative version MUST remain available to the authorized resolution path.
- **FR-018** (INV-TRUTH-015, INV-SEC-004, INV-SEC-005): Unknown or unrecorded state (unmarked, unentered, unpublished) MUST be displayed as such and never as present, zero or published; no client-supplied total, role, scope or publication state is authority; logs, events and errors MUST NOT carry grades or learner names.
- **FR-019** (BP-GRADE-PUBLISH-001, FR-009, FR-014, FR-018, INV-TRUTH-001; CTO decision of 2026-12-23 under the owner's delegation, numbered O81 in the build brief `docs/evidence/cloud-tasks/lead-build-j006.md` on branch `chore/b86-cloud-briefs-20261222`; this repository holds no owner-decisions record for it): The portal grade list MUST read grade values only from the paged published projection (`GET /academic-publication/grades/published`, `LIVE_KEYSET`, at most 100 rows per page) for one chosen assessment, and MUST NOT call the retired list read `GET /grades/list`. The server decides who reads from the person's session. In FIRST_SCHOOL_PORTAL_V1 there is no learner or guardian audience (FR-014), so for a student or guardian the list shows no grade at all. Showing a student or guardian their own published grades is not delivered by this requirement; it needs its own server-scoped read.
  - Acceptance `FR-019-AC-001`: choose an assessment: the list requests its published page with a bounded `limit`, requests no `/grades/list`, shows only projection fields and offers the next page while the server returns a cursor; a value never entered shows "Not entered", never zero.
  - Acceptance `FR-019-AC-002`: a failed read, or a read paused before it answered (for example offline), shows "Could not load. Try again." with a retry and never the empty state; an operation the release does not offer, reported with either the dotted or the underscore error code, shows "This is not available in your school's release."
  - Acceptance `FR-019-AC-003`: a student or guardian session without a staff publication grant is refused by the server both the assessment list and the published read, and the grade list shows no assessment choice, no grade row and no grade value. This criterion does not show that a student or guardian can see their own grades.
  - Acceptance `FR-019-AC-004`: a signed-in user whose capability projection admits `BP-GRADE-PUBLISH-001` opens the routed screen `/grades/manager`, finds the grade list on its "Published grades" tab and, after choosing an assessment, sees that assessment's published rows as AC-001 requires. No role name decides it.
  - Acceptance `FR-019-AC-005`: without that operation admitted (including while the projection has not answered), a user whom no role table gives `/grades/manager` is refused the screen, and a user who can open the screen is offered no "Published grades" tab; neither causes a published read.
  - Acceptance `FR-019-AC-006` (PROVISIONAL, ledger BM-296; owner confirms before main): the chooser's read `GET /assessments` is the catalogued operation `assessments.assessment.list`. A release-restricted runtime refuses it until an active manifest admits that exact id. It cites `BP-ASSESSMENT-LIST-READ-001`, pending registration, so it is on no release list. *Verified by:* `backend/src/release-catalogue/release-catalogue-last-piece-reads.spec.ts`.
  - Acceptance `FR-002-AC-MARKABLE-CATALOGUE` (PROVISIONAL, ledger BM-296; owner confirms before main): `GET /attendance/markable-classes` is the catalogued operation `attendance.class.markable_list`. A release-restricted runtime refuses it until an active manifest admits that exact id. It cites `BP-ATTENDANCE-MARKABLE-CLASS-LIST-001`, pending registration, so it is on no release list. *Verified by:* `backend/src/release-catalogue/release-catalogue-last-piece-reads.spec.ts`.
  - Acceptance `FR-002-AC-MARKABLE-NAMES` (PROVISIONAL 2026-12-31): each item of `GET /attendance/markable-classes` carries the class `id` and `name`, so a holder of a capture grant and no role label chooses their own classes by name; the marking screen reads no other class list. *Verified by:* `backend/src/attendance/attendance-markable-classes.service.spec.ts`, `apps/portal/src/tests/pages/attendance/g52-commit-receipt.test.tsx`.
  - `GET /assessments` (`assessments.assessment.list`, `BP-ASSESSMENT-LIST-READ-001`) has its own pending id and is on no release list: a release-restricted runtime keeps refusing it until the owner's applicability cell for the assessment reads exists.
- **FR-020** (BP-REPORT-VIEW-001, FR-001, FR-009, FR-011, FR-018; feature 37 FR-011 and FR-012; journey J008, mean score only; PROVISIONAL figure definition, decided by the build session, the owner or CTO confirms): The school mean score report MUST be the report projection `assessment-mean-scores` on `GET /reports/{projection}`, admitted only by a live school grant holding BP-REPORT-VIEW-001 and predicated on the session tenant and the granted leaf schools. It gives one row for each assessment, per granted school, that has at least one currently published grade (a deleted assessment is not reported), with the assessment and subject name, `published_count` (learners whose current version is published), `scored_count` (of those, a value was entered), `not_entered_count`, the shared maximum and `mean_score`: the arithmetic mean of the entered current published values, rounded half-up to two decimals and serialized as a string.
  - Only the current published projection counts. Draft, submitted, moderated, approved, rejected, superseded and withdrawn versions never do, and a value never entered is left out of the mean, never read as zero.
  - There is no weighting across assessments, no percentage, pass rate, grade band, rank or position (FR-001), and no learner id or name. The row states `decision_use: NONE`.
  - No mean is shown where the current versions of one assessment carry different maxima (`MIXED_MAXIMUM`) or no value is entered (`NO_ENTERED_VALUE`).
  - Rows are keyset paged (`LIVE_KEYSET`, at most 100); the figures of one row are computed over the whole published set of that assessment in the database, never over a page of learners.
  - Department scoping, transcript requests and any learner or guardian view are outside this requirement.
  - Acceptance `FR-020-AC-001`: a school administrator whose grant was issued through the role grant operation (BP-GRANT-ISSUE-001) receives, for each assessment with a published grade, the counts and the mean over its current published entered values, and `GET /me/capabilities` lists BP-REPORT-VIEW-001 for that person where the release names it.
  - Acceptance `FR-020-AC-002`: a person without that grant is refused, and another tenant's or a sibling school's grades never enter a count, a mean or a row.
  - Acceptance `FR-020-AC-003`: mixed maxima and no entered value show no mean and say why.
  - Acceptance `FR-020-AC-004`: a grant-only administrator opens `/principal/reports/projections/assessment-mean-scores` from a navigation entry and reads the figures; without BP-REPORT-VIEW-001 there is no entry and the page does not open; a failed read is shown as a failure with a retry, never as "no records".
- **FR-021** (BP-GRADE-APPROVE-001, FR-008, BP-UX-WORKFLOW-SURFACE-001, INV-TRUTH-001; journey J051): The person admitted to approve grades MUST reach the submitted grade versions of an assessment from a menu entry, with no role label and no hand-typed address or id. The entry opens `/grades/manager` (admitted by `BP-GRADE-PUBLISH-001`, which the school administrator's grant carries with the approve duty), which offers a "Submitted grades" section only while the capability projection admits `BP-GRADE-APPROVE-001`; choosing a defined assessment also needs `BP-ASSESSMENT-DEFINE-001`. There the person chooses a defined assessment of an academic period, or an older assessment record, and the grade review of FR-007 and FR-008 opens for it. No list across assessments is offered: no published read provides one.
  - Acceptance `FR-021-AC-001`: a signed-in person with no role label, holding the school administrator's grants, follows the menu entry, opens the "Submitted grades" section, chooses a period and a defined assessment, sees the submitted grade and approves it.
  - Acceptance `FR-021-AC-002`: without `BP-GRADE-APPROVE-001` there is no "Submitted grades" section and no review read; with no operation there is no entry and the screen is refused.
  - Acceptance `FR-021-AC-003`: a failed read of the periods, the assessments or the older records shows "Could not load. Try again." with a retry and never reads as none.
  - Acceptance `FR-021-AC-004`: over the real routes a person holding only stored access grants reads the assessment list and the review queue of their school; a person without the grant is refused.
  - Acceptance `FR-021-AC-005` (PROVISIONAL, ledger BM-296; owner confirms before main): the reads `GET /academic-publication/grades/review-queue`, `GET /academic/assessments` and `GET /academic/assessment-assignments/school` are the catalogued operations `publication.grade.review_queue.read`, `academic.assessment_definition.list` and `academic.assessment_assignment.list_school`. A release-restricted runtime refuses each until an active manifest admits that exact id. Each cites its own id pending registration, so none is on a release list. *Verified by:* `backend/src/release-catalogue/release-catalogue-last-piece-reads.spec.ts`.
- **AC-ASSESSMENT-LIST-CATALOGUE (PROVISIONAL, ledger BM-296)**: `GET /academic/assessments` is the catalogued operation `academic.assessment_definition.list`, citing `BP-ASSESSMENT-DEFINITION-LIST-001` (pending registration, on no release list); a release-restricted runtime refuses it until an active manifest admits that id. *Verified by:* `backend/src/release-catalogue/release-catalogue-last-piece-reads.spec.ts`.
- **FR-022** (BP-GRADE-PUBLICATION-LIST-001, BP-GRADE-PUBLISH-001, FR-009, FR-014, FR-016, FR-018, INV-TRUTH-001; roadmap items 127 and 128, journeys J053 and J054; PROVISIONAL b1229): The publisher MUST make a first publication without typing or carrying any id. `GET /academic-publication/grades/awaiting-publication` MUST give the grade versions of the caller's school whose NEWEST version of that assessment and learner is `APPROVED` (an approved first version or an approved correction), across assessments, keyset paginated (`LIVE_KEYSET`, at most 100 rows). It MUST be admitted only by a live school grant holding BP-GRADE-PUBLISH-001 and MUST predicate the session tenant and the granted leaf school on every query. An older approved version whose chain has moved on, and every draft, submitted, moderated, rejected, published or withdrawn newest version, MUST NOT appear. It changes no grade, publication or separation-of-duties rule. `BP-GRADE-PUBLICATION-LIST-001` is pending registration (ledger BM-242), is on no release list, and a release-restricted runtime refuses the route.
  - Acceptance `BP-GRADE-PUBLICATION-LIST-AC-001`: a publisher holding only stored grants reads the approved, unpublished versions of their own school with each assessment's name and the learner's name or admission number (a learner outside that school is never named); another school's, another tenant's and every moved-on chain are absent; a person without the publish grant is refused.
  - Acceptance `FR-022-AC-002`: on the routed `/grades/manager`, a session admitting BP-GRADE-PUBLISH-001 opens "Awaiting publication", chooses a row, confirms the audience and publishes that version with no text entry and no history read; the row then leaves the list.
  - Acceptance `FR-022-AC-003`: a failed or paused read shows "Could not load. Try again." with a retry and never the empty state; a release that does not offer the read shows "This is not available in your school's release."; without the operation admitted there is no section and no read.
- **J006/J051/J052 (PROVISIONAL, FR-008/009/016/017/019/021/022)**: grade and policy writes recheck exact duty and required session proof under the school grant lock at database time. Stored answers require current authority. Only proven pre-write refusals release the request key. The publication picker uses a grant-only `publication` view of GET /assessments; the unqualified register retains legacy readers.
  - AC1: HTTP decision and publication refuse revocation at lock, permit the same key after restoration, and refuse revoked replay, labels alone, wrong scope, support and missing or expired proof (`SECURITY.STEP_UP.REQUIRED`).
  - AC2: refresh inactive and returning awaiting and published lists within the school; the transport resends once with identical intent and key; the approval field enforces and counts 500 characters.
  - AC3: both surfaces type-check, touched files lint and the affected grade, assessment and catalogue specifications do not regress.
- **FR-025** (BP-ASSESSMENT-POLICY-001, PROVISIONAL, ledger BM-296; CTO ruling 2026-12-31 for J004): The school publication policy the grade workflow reads (`academic_publication_policies`, `loadSignedAcademicPolicy`) is the store that counts, so its template read, draft and sign MUST each be listed once in the release catalogue under their own pending id, on no release list and with no registry handler. They are not writes of `BP-ASSESSMENT-POLICY-001`, and the other assessment-policy store's publish and supersede stay uncatalogued. No intent id is replayed yet. PROVISIONAL (CTO ruling 2026-12-31): the signer MUST be another person than the drafter, checked in the signing transaction and by a table constraint; a draft with no recorded drafter is not signable; any holder can open the newest unsigned draft (`publication.policy.draft.read`) to read and sign exactly that version.
  - Acceptance `publication.policy.sign`: a holder of the stored grant drafts, a holder signs, and the grade workflow of that school then finds the policy; no grant, a sibling school, another tenant and a support session are refused. *Verified by:* `backend/src/academic-publication/J004.academic-screen-route-admission.http.spec.ts`, `backend/src/release-catalogue/release-catalogue-rows15-22.spec.ts`.

- **FR-021** (BP-GRADE-APPROVE-001, BP-GRADE-PUBLISH-001, FR-007, FR-014; PROVISIONAL (decided for dev by the CTO session, 2026-12-23; the owner confirms before main)): A school administrator provisioned by grants alone MUST reach the approval screen and the publication action of an assessment from what the product shows them, never by a typed address or a carried identifier: the "Grades" sidebar entry opens `/grades/manager`, whose assessment list links to that assessment's approval screen (`/grades/assessment/:id`) while the projection admits `BP-GRADE-APPROVE-001`, and offers "Manage publication".
  - Acceptance `FR-021-AC-001`: from the list, following "Review approvals for <assessment>" opens the approval screen of that assessment, where the administrator records a decision; without the approve operation there is no such link.
  - Acceptance `FR-021-AC-002`: the sidebar of a grant-only administrator shows the entries that open the list, the grading policy screen and the definition screen.
  - Acceptance `FR-021-AC-003`: for the publication duties that list and the approval screen hold both kinds of assessment the draft, approve and publish services accept (legacy rows and definitions of the granted schools), paged by keyset; a definition of a sibling school or another tenant is absent.
  - Acceptance `FR-021-AC-004`: no screen of the grade chain asks for a typed identifier: an assessment is chosen from a list, and a learner's history is opened by choosing the learner from the school's student list (`GET /students`).
- **FR-023** (BP-GRADE-DRAFT-001, BP-GRADE-SUBMIT-001, FR-004, FR-014; PROVISIONAL (decided for dev by the CTO session, 2026-12-23; the owner confirms before main)): A teacher provisioned by grants alone MUST reach grade entry for their own assessments from what the product shows them: the "Grade Entry" sidebar entry opens `/grades/class-entry`, which lists the assessments that match the teacher's current teaching assignments in their own school (`GET /academic-publication/grades/draft-assessments`, `LIVE_KEYSET`, at most 100 rows per page), each with an action that opens it. The read is admitted by a live `BP-GRADE-DRAFT-001` grant alone and carries the assessment identifier, name, subject, class and maximum, and no learner data.
  - Acceptance `FR-023-AC-001`: a grant-only teacher sees their assessments, of either kind the draft routes accept, and opens class entry from the list without typing an identifier.
  - Acceptance `FR-023-AC-002`: a teacher without the assignment sees none of it, a teacher of another school sees nothing of this school, and a person with only a role label is refused.
  - Acceptance `FR-023-AC-003` (PROVISIONAL, CTO ruling on the b1229 repair): grade entry says "This is not available in your school's release." only when the release does not offer the list (the projection's release authority is unavailable, or the list read answers a release refusal). A person the release offers it to who holds no live grant is told they do not have permission, never that the release does not offer it. Neither refusal is shown as an empty list or as a failed load with a retry.
  - Acceptance `FR-023-AC-004`: an identifier taken from the list answer reads that assessment's roster and saves a draft of it over the real routes, for each kind the draft routes accept.
- **FR-024** (BP-GRADE-PUBLISH-001, BP-GRADE-CORRECT-001, BP-GRADE-WITHDRAW-001, FR-014; PROVISIONAL (decided for dev by the CTO session, 2026-12-23; the owner confirms before main)): The portal offers Publish, Correct and Withdraw only while the capability projection admits `BP-GRADE-PUBLISH-001`, `BP-GRADE-CORRECT-001` and `BP-GRADE-WITHDRAW-001` respectively; no role name decides it, and the server still decides every call.
  - Acceptance `FR-024-AC-001`: Publish, Correct and Withdraw are each absent for a user whose projection does not admit that operation.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-ATTENDANCE-BULK-001` | ATOMIC_REQUIREMENT / PILOT_TEMPLATE_UNAPPROVED | 001..004, 006..013 | 005 |
| `BP-ATTENDANCE-CAPTURE-001` | ATOMIC_REQUIREMENT / PILOT_TEMPLATE_UNAPPROVED | 001..013 | none |
| `BP-BLUEPRINT-0183-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-GRADE-APPEAL-001`, `BP-GRADE-APPROVE-001`, `BP-GRADE-CORRECT-001`, `BP-GRADE-MODERATE-001`, `BP-GRADE-PUBLISH-001`, `BP-GRADE-SUBMIT-001`, `BP-GRADE-WITHDRAW-001` | ATOMIC_REQUIREMENT / PILOT_TEMPLATE_UNAPPROVED | 001..004, 007..013 | 005..006 |
| `BP-GRADE-BULK-DRAFT-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-GRADE-DRAFT-001` | ATOMIC_REQUIREMENT / PILOT_TEMPLATE_UNAPPROVED | 001..005, 007..013 | 006 |

---

## Assumptions

- FIRST_SCHOOL_PORTAL_V1 (draft) lists `BP-ATTENDANCE-CAPTURE-001` and the grade rows draft, submit, approve, publish, correct and withdraw in list A; `BP-GRADE-MODERATE-001`, `BP-GRADE-APPEAL-001` and `BP-ATTENDANCE-BULK-001` are list B (moderation and appeal enabled only if the school's written policy has that stage, bulk disabled); `BP-GRADE-BULK-DRAFT-001` and `BP-BLUEPRINT-0183-001` are full-scope rows. LB-05 and LB-07-ACADEMIC: if the school's written assessment policy is not supplied by 2026-11-06 the eight grade rows leave the profile.
- The graph write footprint is `backend/src/assessments/**`, `backend/src/grades/**`, `backend/src/exams/**` and portal/Flutter grade screens; it does not include `backend/src/attendance/**` or the portal attendance pages although two requirements here are attendance rows. Attendance anchors therefore use new test files under the attendance directories (recorded in `new_paths`), and the footprint gap is an open question for the graph maintainers.
- Live grade state is legacy: the `grades` table has `marks_obtained Decimal(6,2)`, an integer `max_marks`, `letter_grade`, `entered_by`/`verified_by`, soft delete and a unique key per student, subject, assessment and term (no version rows, no immutability); `PATCH /grades/:id` and `DELETE /grades/:id` mutate in place; publication is `POST /grades/:id/publish`, bulk publish and `assessments/publish`; the HOD and exam-officer verification, release and reject steps live in `grades-verification.controller.ts`; the Flutter grade entry has an offline enqueue. Existing specs in the declared files (for example grade publish helper, learner visibility, assessment edit CAS, release-edit race) cover legacy behaviour and, at most, fragments of a criterion; none is reused as an anchor.
- Live attendance state is legacy: marking is in `backend/src/attendance` (mark, bulk, markable classes, record version helpers) and the portal `AttendanceTracker`; session identity, completeness and policy rows belong to BPA-RECORD-BOUNDARIES (`BP-ATTENDANCE-POLICY/SESSION/COMMIT/CORRECT/PROJECTION-001`); this feature owns deliberate marking (`CAPTURE`) and the optional bulk control only.
- Tertiary and course variants of attendance (course sessions, enrolment/evidence/eligibility criteria, native course capture) belong to BPB-TERTIARY-ATTENDANCE-CAPTURE and BPB-TERTIARY-ATTENDANCE-DECISIONS; the course-reuse and native-offline acceptance rows here only prove that reusing the school operations never approves the course variants and that any native offline profile uses an allowlisted operation record, never arbitrary HTTP.
- Learners and guardians do not see grades through BrightPath in the first profile (staff-only cohort); publication targets the school's authorized staff audience. Guardian caches, learner views and transcript projections are specified so a later profile can enable them without redesign.
- Capability names are working labels; `catalogue_operation_id` values come from the ADR-007 catalogue (LB-09).

---

## Edge Cases

- Teacher opens a roster and scrolls, focuses and navigates through every row: nothing is marked; every learner remains `UNMARKED`; leaving without marking commits nothing.
- Learners are added, removed or moved to another class after the roster was loaded: the stale roster submission returns a typed conflict; no learner defaults to present; both the authored intent and the server version stay available.
- Two teachers mark the same session aggregate: the later stale submission cannot overwrite the first commit; resolution is by an authorized person with both versions visible.
- Selecting absent creates no guardian message (communication is a separate operation); an unmarked learner is not counted as absent in any projection.
- Subject assignment removed or expired just before grade save: denied even with the same role and tenant; in the online-only first profile the unsent draft stays on screen only (nothing is stored on the device) and the UI says it is lost if the tab closes; a later native profile may retain it as a device-only intent.
- Draft saved on a device, then scale, policy or assignment changes on the server: reconnect shows an explicit conflict retaining both versions; no rounding, no default score, no queued draft can publish.
- Client sends its own total or letter: ignored; NestJS recomputes under the bound policy (see feature 02).
- Blank score cells: shown as "Not entered"; never zero; a bulk change previews the exact learner/value set and is reversible until authoritative commit.
- Submission with a missing grade, after the assessment changed, replayed, or during a concurrent correction: refused or conflicted; a required moderation or approval stage is never skipped; omitting a stage never auto-approves.
- Preparer attempts to approve or publish through another held role where separation of duties forbids it: denied; an independent authorized reviewer may act.
- Publication of a draft, rejected, withdrawn or stale version, or after a learner/guardian relationship change: refused; no list, aggregate, export, notification, event, file or cache exposes the value.
- Correction of a published grade while a guardian device caches it: prior authorized history retained, a linked version appended, stale current projections fenced through catch-up; deleting the original audit value fails integrity checks.
- Withdrawal followed by reissue: one current state is exposed at any time; superseded versions stay as authorized history only.
- Appeal during transcript publication or after an outage, inaccessible notice or required accommodation: the approved exception rule applies; an impartial reviewer confirms, remands or corrects; no published grade is overwritten.
- Offline attendance or grade work on a native device (later profile): permitted intent or an explicit lock, repair or loss state is retained; another principal's data is never shown; no arbitrary HTTP is replayed.

---

## Success Criteria

- **SC-001**: Every Gherkin scenario in this file has an executable anchor for each of PRODUCT-D1..D5-BPA-ACADEMIC-PUBLICATION (65 rows x 5 tasks = 325 rows).
- **SC-002**: A scan of every roster response and projection finds no learner with a status other than `UNMARKED` unless a deliberate mark exists, and no projection counts `UNMARKED` as absence (mutation proof: default a status to present and watch the D3 and D5 anchors fail).
- **SC-003**: A seeded unpublished-grade canary never appears in any list, aggregate, export, notification, event, file or cached/offline response (INV-TRUTH-004 style channel probe), before publication and after withdrawal.
- **SC-004**: No grade is created or changed in place: every correction, withdrawal and republication appends a linked version; deleting an original value fails an integrity check.
- **SC-005**: A submitter cannot approve or publish their own grade where separation of duties forbids it, including through a second held role (mutation proof: drop the duty check).
- **SC-006**: No report, API or event carries rank, class position, inferred ability, conduct, risk or progression from the core grade lifecycle.
- **SC-007**: With the release profile lacking bulk attendance and bulk grade draft, the inventory test finds no reachable success path and the portal renders no bulk control.
- **SC-008**: Second tenant and sibling-leaf actors cannot read, mark, draft, submit, approve, publish, correct, withdraw or appeal anything of the first (two tenants, two sibling leaves in test).

---

## Data Ownership & Isolation

Scope discriminant: **SCHOOL** scope (exact `tenant_id` plus the leaf `organization_id` of ADR-006) plus the academic relationship: for attendance, the live teacher assignment to the cohort/session; for grades, the live subject and cohort assignment, the assessment definition and the learner's active membership. A tenant-wide actor never reads or changes a school's grades without the separately required school relationship (SCHOOL-SCOPE-AC-008).

| Rule | Requirement |
|------|-------------|
| Read scope | Teachers read drafts and submitted grades only for their assigned subject/cohort; reviewers read the versions routed to them; published grades are readable by the school's authorized staff audience; unpublished and withdrawn values are readable only as authorized history. Learners and guardians read nothing in the first profile; a later profile adds relationship-checked projections. |
| Write scope | Attendance capture, bulk mark, draft, bulk draft, submit, moderate, approve, publish, correct, withdraw and appeal are separate capabilities; none implies another; a role label or rank (`teacher`, `hod`, `exam_officer`, `principal`) grants none (INV-AUTHZ-001, gate [37]). |
| Delegation ceiling | A delegator cannot grant publish, approve or correct beyond their own grants; an assignment must be live at commit (INV-AUTHZ-018, INV-AUTHZ-022); a moderator or approver with a declared conflict is denied. |
| Separation of duties | Preparer, submitter, moderator, approver, publisher and corrector are configured per the school's policy; the submitter cannot approve their own grade; an omitted stage never auto-approves (INV-AUTHZ-023). |
| Cross-scope access | Wrong tenant, wrong leaf, unknown id and unauthorized resource answer an identical not-found/denied body (INV-AUTHZ-025). |
| Implementation | One academic scope helper per resource family (extend `grades-ownership.service.ts`, `grades-assessment-publish-authz.helper.ts` and `attendance-class-ownership.helper.ts`); equivalent routes share relationship authority (INV-AUTHZ-007, INV-AUTHZ-021). |

---

## Key Entities

- **AttendanceRoster / RosterVersion / AttendanceMark**: server-issued roster version per configured session; mark states `UNMARKED` plus the school's enabled statuses; device intent with provenance (aggregate commit and correction are owned by BPA-RECORD-BOUNDARIES).
- **GradeDraft / GradeVersion**: immutable versions with state (draft, submitted, returned, moderated, approved, published, corrected, withdrawn, appealed), actor, reason, time, source and policy version and prior-version link.
- **ReviewDecision (Moderation / Approval)**: reviewer, conflict declaration, outcome, stale-base check.
- **PublicationRecord**: version, audience, published-by, time; withdrawal record.
- **CorrectionLink / AppealCase**: correction reason and approval path; appeal deadline, standing, reviewer, evidence minimum, decision and notice.
- **ProjectionVersion**: learner/guardian/standing/transcript projection versions fenced by catch-up.
- **AssessmentDefinition, PolicyVersion** (feature 02), **Assignment, Membership** (BPA-RECORD-BOUNDARIES): read-only inputs with versions; **Audit fact**.

---

## API Requirements

Proposed operations (`catalogue_operation_id` assigned by LB-09). Legacy `/grades/**`, `/assessments/**` and `/attendance/**` routes stay behind the release gate and are not extended with these semantics. All mutations require `Idempotency-Key` plus a stable `intent_id`, declare `ZERO_OR_ONE` cardinality and write a required audit fact atomically.

| Method | Path (proposed) | Requirement | DTO / response | Notable errors |
|--------|-----------------|-------------|----------------|----------------|
| `GET` | `/attendance/sessions/{sessionId}/roster` | BP-ATTENDANCE-CAPTURE-001 | `RosterDto` with `roster_version`, `policy_version`, all entries `UNMARKED` | 403 not assigned |
| `POST` | `/attendance/sessions/{sessionId}/marks` | BP-ATTENDANCE-CAPTURE-001 | `SubmitMarksDto` (`roster_version`, entries with explicit status) | 409 `STALE_ROSTER` (both versions kept) |
| `POST` | `/attendance/sessions/{sessionId}/bulk-mark` (disabled) | BP-ATTENDANCE-BULK-001 | `BulkMarkDto` (`status`, `confirmed_scope_digest`) | 403 disabled; 409 scope changed |
| `PUT` | `/grades/drafts/{assessmentId}/{learnerId}` | BP-GRADE-DRAFT-001 | `SaveGradeDraftDto` (`value` decimal string or status, `base_version`) | 422 `OUT_OF_RANGE`, 409 `STALE_BASE_VERSION`, 403 assignment expired |
| `POST` | `/grades/drafts/{assessmentId}/bulk-transform` (disabled) | BP-GRADE-BULK-DRAFT-001 | `PreviewBulkDto` then `ConfirmBulkDto` | 403 disabled; 409 stale |
| `POST` | `/grades/submissions` | BP-GRADE-SUBMIT-001 | `SubmitGradesDto` (`assessment_id`, `base_versions`) | 422 `INCOMPLETE`, 409 stale, replay returns original |
| `POST` | `/grades/{versionId}/moderation` | BP-GRADE-MODERATE-001 | `ModerateDto` (`outcome`, `conflict_declaration`) | 403 conflicted, 409 stale |
| `POST` | `/grades/{versionId}/decision` | BP-GRADE-APPROVE-001 | `ApproveDto` (`decision`, `reason`) | 403 `SELF_APPROVAL_FORBIDDEN`, 409 duplicate |
| `POST` | `/grades/{versionId}/publication` | BP-GRADE-PUBLISH-001 | `PublishDto` (`audience`) | 422 `NOT_APPROVED`, 409 stale |
| `POST` | `/grades/{versionId}/corrections` | BP-GRADE-CORRECT-001 | `CorrectGradeDto` (`base_version`, `value`, `reason`) | 409 stale/concurrent; original immutable |
| `POST` | `/grades/{versionId}/withdrawal` | BP-GRADE-WITHDRAW-001 | `WithdrawGradeDto` (`reason`, `notice`) | 409 already withdrawn (idempotent) |
| `POST` | `/grades/{versionId}/appeals` and `/grades/appeals/{id}/resolution` | BP-GRADE-APPEAL-001 | `FileAppealDto`, `ResolveAppealDto` | 422 deadline/standing, 403 conflicted reviewer |
| `GET` | `/grades/awaiting-publication` (FR-022, PROVISIONAL) | BP-GRADE-PUBLICATION-LIST-001 | approved, unpublished versions of the school with assessment and subject names; `limit` <= 100, `LIVE_KEYSET` | 403 not granted |
| `GET` | `/grades/published`, `/grades/history/{learnerId}` | BP-BLUEPRINT-0183-001 | published projection only (no rank, ability, risk, progression fields); history for authorized actors | 403 unpublished |

Authorization predicate for every row: authenticated principal, exact capability, `tenant_id` + leaf `organization_id`, live assignment (teacher/cohort/subject) or reviewer assignment, then fresh roster/assessment/policy/duty state at commit. Rate limits: authenticated default with per-actor buckets (provisional defaults until LB-34 calibrates them for one school behind a shared NAT; `429` with `Retry-After`, and a retry reuses the same `intent_id` so throttling never creates a second effect): roster open 60/min, marks submit 30/min, grade draft save 300/min (cell-by-cell entry for a class of up to 60 learners), submit/approve/publish/withdraw 30/min, correction 10/min, appeal filing 5/hour per actor. Lists use cursor pagination with `limit` <= 100 and declare `LIVE_KEYSET`/`SNAPSHOT`; decimals serialize as strings; DTOs use class-validator and Swagger decorators; OpenAPI and generated clients are regenerated through the pinned scripts.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI v7) is the surface of the draft profile for both journeys (attendance runs in the portal as the LB-06-F16 exception); Flutter Material 3 screens exist in the D4 footprint (`grades/screens/*`, attendance screens) and become evidence only under a native profile.

| Screen | States that MUST exist |
|--------|------------------------|
| Attendance roster (`AttendanceTracker`) | every row `Unmarked` at open (no pre-selected status, no colour-only state); all enabled statuses reachable without long-press or gesture-only interaction; undo before commit; stale-roster conflict view showing both versions; changed-roster banner; "device-only" label for unsent marks; loading, empty, error, denied; online-only notice (nothing saved locally) |
| Bulk attendance (disabled) | control absent; when a profile enables it: scope announcement, confirmation, exclusion of marked rows, undo |
| Grade entry (`GradeEntry`) | blank = "Not entered" (never 0); max score and unit shown; policy and base version shown; per-field validation; draft preserved on error; conflict dialog with both versions; "assignment changed" blocking error; bulk preview (disabled) |
| Grade entry assessment choice (`GradeEntry`, PROVISIONAL BM-216) | a holder of BP-GRADE-DRAFT-001 opens one of the assessments in their own list (FR-023), which also supplies its name, with loading, empty, failed read with retry and "Load more", and the screen asks for no typed identifier (FR-021-AC-004) |
| Submission / review (`AssessmentDetail`) | configured stages visible; reviewer conflict declaration; stale-base error; revision request; "pending, not published" chips; self-approval blocked with reason |
| Awaiting publication (`GradesManager`, PROVISIONAL b1229) | a holder of BP-GRADE-PUBLISH-001 sees approved, unpublished versions (assessment, subject, learner name or admission number of that school, version, value) and publishes the chosen row through the publish confirmation with audience; no id is typed; loading; empty; failed or paused read with retry; release-unavailable notice; further pages on request |
| Publication and history (`GradesManager`) | publish confirmation with audience; correction dialog with reason and prior value shown as history; withdrawn state with notice; "one current state" banner; no learner/guardian view in the first profile |
| Report cards (`ReportCardGenerator`) | no rank, class position, ability or progression columns |

Accessibility: WCAG 2.2 AA, keyboard-complete tables and dialogs, status chips with text, no gesture-only actions, long and multi-part names; native 48 dp targets under a native profile.

### Publication policy draft and signature (BP-ASSESSMENT-POLICY-001)

The school's publication policy is drafted and signed on the portal's assessment policy screen, only through the published operations of `academic-publication/policy`.

- **PG-01-1** The portal MUST take each policy operation's path from the generated `@brightpath/shared/api` operation list, never from a hand-written path string. Each write carries an `Idempotency-Key`, and the screen shows a signature only from the server's receipt.
- **PG-01-2** The person who drafted a policy version MUST NOT sign it. The server MUST record the drafter, refuse the drafter's signature with a stable code, and let a different current holder of the school capability read the unsigned draft before signing it. The portal shows the refusal by its code.
- **PG-01-2a** (PROVISIONAL, BM-296) Only the school-named `academic.publication_policy` approver may sign the latest immutable draft. Open and write require current session proof. A correction or missing author requires a new version. Refresh on opening, reload and either write; never offer cached drafts.
- **PG-01-3** While the release catalogue has not admitted the draft and sign operations, the screen MUST show "not available" for them without sending the request.

Current state (2026-12-22), neither clause below is met yet. PG-01-2: the policy row has no drafter column (the audit log records who drafted), `sign` compares no actors, and no published operation reads an unsigned draft. PG-01-3: no backend route reports per-operation availability to the portal, so the server's refusal is the only control.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Migrations only, RLS on every new table, `tenant_id` and leaf `organization_id` on each school-scoped table.

| Table (proposed) | Key columns and constraints |
|------------------|-----------------------------|
| `attendance_roster_versions` / `attendance_marks` | session, `roster_version`, policy version; mark status CHECK in (`UNMARKED`, enabled statuses) with `UNMARKED` as the only default; unique `(session_id, learner_id)` per version; aggregate commit/correction tables belong to BPA-RECORD-BOUNDARIES |
| `grade_versions` | `assessment_id`, `learner_id`, `version`, `state`, `value numeric(12,4)` or status, `policy_version_id`, `base_version`, `acted_by`, `reason`, `supersedes_version`; immutable; unique `(assessment_id, learner_id, version)` |
| `grade_reviews` | `grade_version_id`, `reviewer_id`, `kind` (moderation, approval), `outcome`, `conflict_declared`; unique one decision per (version, kind, reviewer) |
| `grade_publications` | `grade_version_id`, `audience`, `published_by`, `published_at`, `withdrawn_at`, `withdrawn_reason` |
| `grade_appeals` | `grade_version_id`, `appellant`, `deadline_policy_ref`, `reviewer_id`, `outcome`, `correction_version_id` |

Legacy `grades` (unique per student, subject, assessment and term; in-place updates; soft delete) is migrated forward by expand/contract: backfill the leaf, copy current rows into first `grade_versions` (state mapped from `verified_at`/release status, never auto-published), dual-read, switch writes to version appends, then contract once verification passes. `grades.max_marks Int` and `percentage` generated column are replaced by policy-bound decimals (feature 02). Published history is never deleted; no grade is republished by migration. Never hand-edit generated Prisma/Supabase types.

---

## Security, Privacy & Offline

**Threats:** defaulted or inferred attendance, stale-roster overwrite, grade leakage through lists, aggregates, exports, notifications, events, files and caches before publication or after withdrawal, self-approval and role-stacking, in-place edits of published grades, deletion of audit values, client-calculated totals, offline replay of authoritative transitions, cross-leaf access by a group-wide actor, assignment drift, guardian caches showing a withdrawn grade.

**PII classes:** minor identity, attendance status, assessment results (high-impact educational record), reviewer identities, appeal evidence. Grades never appear in logs, events or error bodies.

**Audit events (atomic, redacted):** roster opened, marks submitted/conflicted, bulk applied, draft saved, submitted, moderated, approved/rejected, published, corrected, withdrawn, appeal filed/resolved, refusals by reason. Original and corrected values and the reason stay linked in the audit chain (BP-CAND-0593). A missing required audit write blocks the mutation (BP-AUDIT-WRITE-001).

**Offline:** none in the first profile (portal online-only; queue disabled; unsaved input is lost with the tab and the UI says so). A later native profile may keep a locally saved roster intent with explicit unmarked state and a grade draft, queue only allowlisted, key-bound operation records (attendance aggregate commit, grade draft save) with conflict and indeterminate states, and must refuse before any "saved/available" UI when a preload, queue bound or custody rule is missing; moderate, publish, correct, withdraw and appeal are never queued (CLAUDE.md rule 6).

---

## Non-Functional Requirements

Budgets are planning values; thresholds are versioned profile evidence measured on a current, obtainable low-end Android phone and a constrained mobile network (CLAUDE.md rule 7). OWNER-UX-001-Q2 gates attendance: if a 50-learner register cannot be committed end to end on the named phone over the constrained profile, the attendance rows are withdrawn rather than shipped unmeasured.

| Area | Requirement |
|------|-------------|
| Latency (server, p95) | Roster open <= 400 ms for 50 learners; marks submit <= 600 ms; grade draft save <= 300 ms; submit/approve/publish <= 500 ms; correction <= 500 ms; list reads <= 300 ms at `limit=100`. |
| Portal / phone | Roster and grade entry are lazy-loaded route chunks; a roster of 50 renders without virtual-scroll surprises; tables keyboard-navigable; usable on 2-3 GB RAM Android over a Slow-4G-or-worse profile; no learner photos on these pages. |
| Scale | Planning ceiling per school: 1,500 learners, 60 classes, 40 sessions/day, 20,000 assessments/year, 600,000 grade versions/year retained; indexes on `(organization_id, assessment_id, learner_id)` and `(organization_id, session_id)`. |
| Concurrency | Roster and grade compare-and-set on `roster_version`/`base_version`; unique decision per (version, kind); publication unique per version (INV-CONC-001/019). |
| Availability / RPO / RTO | Online-only; acknowledged commits are durable in the primary database (a durability statement, not a platform RPO); paper dual-running for the first four weeks bounds the risk of a failed commit (OWNER-UX-001-Q2). Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent. |
| Localisation | English-only UI in the draft profile; school-local dates and session times resolved once from the tenant timezone (INV-TIME-001/003); names long and multi-part safe; grade labels come from versioned policy data, never a country default. |
| Accessibility | WCAG 2.2 AA; every attendance status and every grade state is accessible without gestures or colour alone. |
| Retention | Attendance and grade versions are retained as history for the life of the learner record plus a counsel-set period (LB-08); no cascade deletes; soft-deleted learners keep history by design. |

---

## Observability & Operations

- **Logs:** structured, redacted; operation id, intent id, outcome code, tenant/leaf hashes; no grades, names or free text.
- **Metrics:** transition counts and latency per operation; refusal counters by reason (`STALE_ROSTER`, `STALE_BASE_VERSION`, `OUT_OF_RANGE`, `INCOMPLETE`, `SELF_APPROVAL_FORBIDDEN`, `NOT_APPROVED`, `CONFLICT_DECLARED`); conflict rate; submitted-but-unreviewed age; publication mismatch (stored state versus projection) must be zero; cache-fence catch-up lag.
- **Traces:** spans for assignment check, base-version compare-and-set, duty check and audit write.
- **Alerts / SLO impact:** page on any published value visible through an unpublished-canary probe, any `UNMARKED` counted as absence, any grade version updated in place, audit-write failure and publication/projection mismatch; thresholds and runbook owner from OWNER-OPS-001, none invented.
- **Audit events:** as listed under Security; searchable by authorized audit search.
- **Runbook entries:** "wrong grade published" (withdraw current projection, append reasoned correction, notify through the approved path), "stale roster overwrite suspected", "grade leaked through a channel" (stop the channel, withdraw, assess, notify per LB-08), "missing register at end of day".
- **Support tooling:** read-only version timeline for one assessment or session for authorized purpose; support staff see state metadata, never grade values.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Reconciliation / recovery |
|---------|-----------|------------------------|---------------------------|
| Network loss during mark or grade save | client timeout | "not confirmed", nothing queued, unsent input stays on screen | retry with same `intent_id`/key (INV-CONC-006); unsaved input lost if the tab is lost and the UI says so |
| Lost response after commit | retry with same key | original outcome shown | idempotency record returns the committed `effect_id` |
| Stale roster / stale grade base | `roster_version` / `base_version` mismatch | conflict dialog with both versions | author re-bases deliberately; nothing overwritten |
| Concurrent correction or approval | CAS / unique decision | one winner, other conflict | superseded attempt retained |
| Assignment or policy changes mid-flow | live check at commit | blocking error with reason | draft preserved; re-open under the current version |
| Capability revoked mid-flow | authorization snapshot (INV-AUTHZ-022) | denied on next call | no partial write |
| Notification fails after publication | delivery state | grade stays published; delivery shown failed | retry notification only; never silently omit publication state |
| Cached projection shows stale grade | catch-up fence | projection refreshed to one current state | version-fenced catch-up; history retained |
| Audit write fails | atomic transaction | mutation fails closed | retry; no unaudited grade change |
| Wrong grade published | report / canary alert | grade withdrawn from current view | reasoned correction version; notices through the approved path |
| Device lost or storage exhausted (native, later) | custody checks | explicit lock/repair/loss state | retained permitted intent only; never another principal's data or an invented server commit |
| Platform outage at register time | health signal | outage banner | paper register authoritative; late entry marked as such |

---

## Rollout, Migration & Feature Flags

- **Gating:** `BP-ATTENDANCE-CAPTURE-001` and the grade rows draft, submit, approve, publish, correct and withdraw are list A of FIRST_SCHOOL_PORTAL_V1 (draft); the grade rows leave the profile if the school's written assessment policy is not supplied by 2026-11-06; moderation and appeal are enabled only with the school's policy stage; attendance bulk and grade bulk draft stay absent or denied. Attendance in the portal is a profile-approved exception that ends when the native app ships and is withdrawn by narrowing receipt if the first measurement fails the 50-learner gate. Profile membership is the kill switch.
- **Migration order (expand / contract):** (1) add leaf `organization_id` to `grades`, attendance tables and `assessments` and backfill, failing closed on ambiguity; (2) add roster/mark, grade-version, review, publication and appeal tables with RLS; (3) copy current grades into first versions (never auto-published); (4) dual-read through the new scope helper; (5) switch writes to appends and remove in-place `PATCH`/`DELETE` semantics; (6) retire the portal offline queue and purge stored entries (LB-18); (7) contract legacy columns after verification. Every step additive first and reversible; history never cascade-deleted.
- **Import from existing systems:** nothing historical is imported (LB-06-F01 constraint 4: no prior attendance or grades); the school keeps paper for earlier periods.
- **Flags:** profile membership only; bulk controls have their own approval entries.
- **Rollback:** disable the operation in the profile; keep tables and history; supersede forward with a reasoned version; paper registers remain authoritative during rollback.

---

## Dependencies, Risks & Open Questions

| Item | Type | Mitigation / owner |
|------|------|--------------------|
| School's written assessment policy not yet supplied | owner fact | principal via LB-07-ACADEMIC; due 2026-11-06, else the grade rows leave the profile |
| Declared write footprint omits `backend/src/attendance/**` and portal attendance pages | scope risk | graph maintainers add the paths; anchors use new files recorded in `new_paths` |
| Attendance measurement gate (50-learner register on the named phone) may fail | schedule risk | withdraw attendance by narrowing receipt rather than ship unmeasured (OWNER-UX-001-Q2) |
| Live grades mutate in place and publish by flag; verification/release live in the grades controller | risk | version tables and dual-read; gate legacy routes; never auto-publish migrated rows |
| Unpublished-grade leakage channels (lists, aggregates, exports, notifications, events, files, caches) | risk | canary probe test across every channel; mutation proof; alert on probe hit |
| Portal offline queue and stale service worker replay Bearer-token requests | risk | disable and purge before activation (LB-18) |
| Feature 02 policy/definition versions not yet proved | upstream dependency | typed read interface with contract-test fakes |
| Enrolment/cohort/assignment versions (BPA-RECORD-BOUNDARIES) not yet proved | upstream dependency | typed read interface with contract-test fakes |
| Tertiary course attendance and native offline capture are out of the first profile | dependency | BPB-TERTIARY-ATTENDANCE-*; native profile and custody ADR |
| Does the school's policy include moderation and an appeal stage? | open question | principal via LB-07-ACADEMIC; default: neither stage enabled |
| Do guardians or learners see published grades in a later profile, and through which relationship checks? | open question | owner: LB-04 revision with the guardian-actor profile; default: staff-only |

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-MODULE-PATH-WIDEN** (DECIDED). Per-feature module and test paths outside the declared write sets (PATH-GAP items and 'amend graph write paths' questions): audit, academic, gdpr, hr, mentorship, platform, security/maintenance, attendance pages, sync, scripts/, .github/workflows, vercel.json, portal and Flutter test files. How are they admitted? **Decided value:** Same mechanism as STRUCT-CATALOGUE-REBIND but a separate, per-feature GRAPH-TASKS edit; it is NOT covered by the four-glob rebind and must not be reported as done. Each exact path is added to the owning D2-D5 task before that task starts. Defaults per feature where the spec offers an in-boundary alternative: 02 delivers assessment persistence under feature 01's footprint; 35 keeps manifests and bindings as signed content-addressed files (no table); 37 keeps principal/ anchors as shared-contract proof and records BP-BLUEPRINT-0249-R03, 0274-R04 and 0511-REPORT as unverified at module level; 45 hosts mentorship under backend/src/alumni/** until widened; 75 and 85 deliver pure policy and observe-only admission first; 77 wraps the academic/research-projects prototype through the university facade instead of widening into academic/. Paths to add: 01 backend/src/attendance/** and portal attendance pages; 04 lead route and reviewer screens; 07 clinical-* files and backend/src/sync/* (removal of clinic_visits from ALLOWED_SYNC_TABLES stays a feature 57 obligation); 15 backend/src/audit/** and storage modules; 17 backend/src/hr/** and pages/staff; 24 backend/src/academic/** and backend/src/gdpr/**; 33 backend/src/security/** and backend/src/maintenance/**; 36 platform slug/domain/deletion modules; 46 apps/portal/src/pages/alumni/ operator page; 49, 50, 51, 52, 53, 54, 55, 56 the named portal *.test.tsx and one Flutter widget test path per touched screen; 73 portal OAuth/Bearer files; 76 webhook processor, integrations-webhooks controller/service/DTO and the platform probe/SSRF guard; 78 settings/security/platform audit-read code; 80 scripts/, .github/workflows/, vercel.json and Flutter tests (workflow edits keep the protected-path rules).
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-07-VALUES** (DECIDED-PENDING-EVIDENCE). School policy values needed by many specs (README: LB-07 in 8 specs; plus every spec item owned by 'school via LB-07'): assessment moderation/appeal (01), eligibility/recognition (03), admission policy and states (04), safeguarding/placement/handover and clinical protocols (06, 07), emergency authority (09), fee schedule, cash custody, allocation, discounts, due policy (18, 19), promotion/repeat/graduation (22), curriculum, calendar and levels (24), library fines (23), attendance registers/statuses/correction window (31), vehicle safety evidence (38), event holds/waitlists (46), quiet hours (47), alumni fund catalogue (48), asset approval thresholds and accounting fields (58, 59), independent safety reviewer (60), cue reviewer and window (63), review rules (64), late/missing work and text ceiling (65), content categories (66), topic publishers and appeal windows (67, 68), quiz policy and categories (70, 71), timetable values (89). **Decided value:** LB-07 Option A governs: the school's own written policies are encoded as versioned configuration the school signs off; BrightPath invents no policy value. Product-safety defaults that bind until a signed version exists: every dependent operation is disabled (absent); no default-present attendance, no mark-all; no self-approval of grades, no preparer-approver overlap in finance; corrections append with a reason; allocation is an explicit preparer act; no fine, penalty, waitlist, hold, appeal window or category exists until the school supplies it (create is refused, not defaulted); quiz post-deadline saves are not authorised; late/missing treatment is the explicit value 'none'. Dates: assessment policy 2026-11-06 (else the eight grade rows leave the profile), attendance and finance 2026-11-13. Evidence that changes it: the school's signed policy version for that domain.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-01-2** (DECIDED). Do guardians or learners see published grades in a later profile (01)? **Decided value:** Release 1 publishes to authorised staff only; no learner or guardian sees grades through BrightPath. A later guardian/learner view needs the guardian-actor profile (LB-04 revision), verified relationship checks from feature 21 and counsel's matrix.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

Test pyramid for this feature. Anchor counts come from the Test Coverage Map: D1 65 `SPEC-CASE requirement-trace`; D2 65; D3 65; D4 65; D5 65 (one anchor per `ac_map` entry per task; no AC is closed by another task's evidence).

| Layer | Scope for this feature | Runner / gate |
|---|---|---|
| Unit | Roster state machine (`UNMARKED` default, deliberate marks only), grade-version state machine and duty checks, stale-base compare-and-set, exact-decimal handling shared with feature 02, projection allow-lists, DTO bounds (Jest in `backend/src/grades/**`, `backend/src/assessments/**` and the new attendance files; Vitest for the declared portal pages; Dart widget tests for the declared grade screens). | Jest (backend), Vitest (portal), `flutter test` (only where a Dart anchor exists) |
| Integration (real PostgreSQL) | Real PostgreSQL: mark status CHECK with `UNMARKED` default, unique roster/mark and grade-version keys, unique decision per (version, kind), publication unique per version, append-only version tables (UPDATE/DELETE denied), channel probe over lists, aggregates, exports, notifications, events, files and caches, two-tenant and sibling-leaf isolation, audit row in the same transaction. | canonical backend verification in Docker (`node scripts/canonical-backend-verification.mjs run` then `check`) |
| Contract (OpenAPI / generated clients) | OpenAPI documents the new DTOs and typed errors (`STALE_ROSTER`, `STALE_BASE_VERSION`, `OUT_OF_RANGE`, `INCOMPLETE`, `SELF_APPROVAL_FORBIDDEN`, `NOT_APPROVED`); published projections contain no rank, ability, risk or progression property; decimals are strings; generated TypeScript/Dart projections refreshed. | `pnpm --filter backend swagger:export`; gates [25]-[27] (OpenAPI freshness, deterministic export, Dart SDK match); TypeScript projection typecheck gate [23] |
| End-to-end (Playwright) | Playwright against a fresh production build: open a roster (all unmarked), mark and commit with a stale-roster conflict, draft -> submit -> approve -> publish -> correct -> withdraw, and the unpublished-canary probe through the UI (`apps/portal/e2e/grades-unpublished-canary.spec.ts`, which seeds an unpublished and a withdrawn grade canary and probes lists, aggregates, exports, notifications, events, files and cached data); a check that no service worker registers and no business data reaches IndexedDB/localStorage (LB-18). | Playwright chromium against a fresh production build, gate [32] |
| Device (Flutter integration) | Flutter widget/integration tests for the declared grade screens and attendance capture on the named device class once a native profile exists (offline draft conflict, explicit lock/repair/loss states, no arbitrary HTTP replay). | `flutter test` / integration_test; gate [40] and [58] when a Dart anchor exists |
| Load / performance | Roster open for 50 learners and marks submit p95 within the measured budget on the named phone over the constrained profile (gate for the attendance rows); 100 concurrent publishes of distinct versions without cross-leakage; conflict storm on one session aggregate yields one winner. | measured against the profile budgets (CLAUDE.md rule 7), thresholds are profile evidence |
| Security (authz / IDOR / isolation negative) | IDOR across tenants/leaves for session, assessment, learner and version ids; role-label-only teacher/HOD/exam officer; self-approval via a second role; expired assignment; unpublished canary in every channel; offline replay of authoritative transitions; seeded grade values in logs, events and error bodies. | Jest negative suites with two tenants and two sibling leaves; semgrep ratchet gate [8]; gate [37] (role rank is never authorization) |

Anchor files (all new test names; an existing test is never reused as an anchor):

| File | Runner | Anchors by task | Status |
|---|---|---|---|
| `backend/src/common/graph-academic-publication-policy-helper.spec.ts` | jest | D2: 65 | declared write path |
| `backend/src/attendance/attendance-bulk-publication.spec.ts` | jest | D3: 6 | new file (declared in `new_paths`) |
| `backend/src/attendance/attendance-capture-publication.spec.ts` | jest | D3: 7 | new file (declared in `new_paths`) |
| `backend/src/grades/grades-student-report.service.spec.ts` | jest | D3: 1 | declared write path |
| `backend/src/grades/grades-workflow.controller.spec.ts` | jest | D3: 5 | declared write path |
| `backend/src/grades/grades-assessment-route-authorization.spec.ts` | jest | D3: 5 | declared write path |
| `backend/src/grades/grades-bulk-ownership.helper.spec.ts` | jest | D3: 1 | declared write path |
| `backend/src/grades/grades-authorization-edge-cases.spec.ts` | jest | D3: 7 | declared write path |
| `backend/src/grades/grades.service.spec.ts` | jest | D3: 8 | declared write path |
| `backend/src/grades/hod-department-guard.spec.ts` | jest | D3: 5 | declared write path |
| `backend/src/grades/grades-publish.helper.spec.ts` | jest | D3: 7 | declared write path |
| `backend/src/grades/grades-assessment-context.helper.spec.ts` | jest | D3: 7 | declared write path |
| `backend/src/grades/grades-learner-visibility.spec.ts` | jest | D3: 6 | declared write path |
| `apps/portal/src/pages/attendance/AttendanceTracker.test.tsx` | vitest | D4: 8 | new file (declared in `new_paths`) |
| `apps/flutter/test/features/attendance/attendance_capture_offline_test.dart` | dart | D4: 5 | new file (declared in `new_paths`) |
| `apps/portal/src/pages/grades/ReportCardGenerator.test.tsx` | vitest | D4: 1 | new file (declared in `new_paths`) |
| `apps/portal/src/pages/grades/AssessmentDetail.test.tsx` | vitest | D4: 20 | new file (declared in `new_paths`) |
| `apps/portal/src/pages/grades/GradeEntry.test.tsx` | vitest | D4: 13 | new file (declared in `new_paths`) |
| `apps/portal/src/pages/grades/GradesManager.test.tsx` | vitest | D4: 12 | new file (declared in `new_paths`) |
| `apps/flutter/test/features/grades/grade_entry_offline_test.dart` | dart | D4: 4 | new file (declared in `new_paths`) |
| `apps/portal/e2e/grades-unpublished-canary.spec.ts` | playwright | D4: 2 | new file (declared in `new_paths`) |
| `backend/src/common/graph-academic-publication-acceptance.spec.ts` | jest | D5: 65 | declared write path |

**Coverage and mutation expectation.** Mutation proof: default a status to present, count unmarked as absent, drop the duty check, update a grade in place, let a draft publish, drop the cache fence, trust a client total and let a stale roster overwrite; each must make its D3 and D5 anchor fail, then restore and watch them pass. Backend coverage gate stays 99/99/99/81 (lines/statements/functions/branches); a test that cannot fail does not count (gates [11], [34], [34b] reject assertion-free and vacuous specs; gate [44] requires a behavioural proof for an invokable subject).

**Static and structural gates that must pass:** backend lint and the `tsc` build (ts-jest is transpile-only, so type errors are not caught by unit tests; gate [6]); god-file caps (gates [1]-[4]: backend `*.service.ts` <= 200 lines, `*.controller.ts` <= 150, portal src <= 300, Flutter lib <= 200 - extract to `-helper.ts`/`-guard.ts`); no unbounded `findMany` (gate [5]); DTO runtime validation and column bounds (gates [42], [46], [54]); only applied-schema dependencies (gates [43], [52]); schema changes only via migrations (gate [55]); money and calendar semgrep rules (gates [8], [38]); spec-clause gate [41]. Run the whole mirror with `bash scripts/ci-local-gates.sh` before any claim of done.

**Canonical backend battery.** Check `docker info` first (a dead daemon gives an empty-log false green), then run the canonical backend verification and, immediately before reporting, its `check`; the receipt binds PASS to the exact HEAD and tracked/untracked backend inputs. Run the relevant section of `docs/audit/VERIFICATION.md` before marking any register entry closed.

---

## DevSecOps & Supply Chain

**STRIDE per operation group.** Rows below are the threats this feature adds beyond the platform baseline (SECURITY_SPEC, ADR-005 session boundary, ADR-006 scope).

| Operation group | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
|---|---|---|---|---|---|---|
| Attendance capture / bulk | Colleague marking for the duty teacher | Stale roster overwriting a commit; client defaulting present | Teacher denies a mark | Roster shows more than the assignment allows | Large roster submit loops | Unmarked treated as absent triggering risk or promotion |
| Grade draft / submit | Teacher outside their live assignment | Client-calculated total; scale change after draft | Teacher denies a saved draft | Draft visible to learners or other teachers | Bulk import loops | Draft published by a queued offline transition |
| Moderate / approve / publish | Reviewer impersonation; role stacking | Altering a version after approval | Approver denies a decision | Unpublished or withdrawn value exposed in a channel | Publish storms | Self-approval; skipping a required stage |
| Correct / withdraw / appeal | Appellant posing as another learner's representative | Editing or deleting the original value | Corrector denies a correction | Withdrawn value readable from a guardian cache | Appeal spam | Conflicted reviewer resolving own case |

**OWASP mapping (API Security Top 10 2023 and ASVS 4.0).**

| Item | How this feature addresses it |
|---|---|
| API1 Broken object level authorization | Session, assessment, learner and version ids resolved inside `tenant_id` + leaf with the live assignment or reviewer assignment; foreign ids answer the same not-found body. |
| API3 Broken object property level authorization | Totals, letters, publication state and duty flags are response-only properties; request DTOs reject them; projections are allow-lists (no rank/ability/risk/progression). |
| API4 Unrestricted resource consumption | Lists capped at 100; roster bounded by cohort size; per-actor buckets on submit, publish and correction. |
| API5 Broken function level authorization | One capability per transition; separation of duties enforced in the service; no role-rank authority (gate [37]). |
| API6 Unrestricted access to sensitive business flows | Publication and correction are idempotent, ordered, duty-checked and audited; bulk controls disabled by default. |
| API8 Security misconfiguration | No service worker or offline queue for authoritative transitions; cache headers prevent credential-bearing or grade-bearing responses being cached. |
| ASVS V4 / V5 / V8 / V13 | Access control, validation (decimal strings, bounds), protection of minors' educational records, API schema validation with runtime DTOs. |

**SAST / DAST / semgrep.** Rules touched or relied on in `.claude/semgrep/brightpath-invariants.yml`: `brightpath-tenant-scope-on-service-id-lookups`, `brightpath-tenant-scope-on-skiproles-lookups`, `brightpath-no-success-false-200-in-controllers`, `brightpath-no-unguarded-console-log`, `brightpath-no-unlocked-count-then-cascade-delete`, `brightpath-no-float-money`/`brightpath-no-parsefloat-on-money` (same exact-decimal discipline for scores), `brightpath-no-device-school-weekday` (session dates). The finding count may never exceed `.semgrep-baseline` (gate [8]); new invariants are added as rules there, not as one-off scripts. DAST: authorized active scans only against an allowlisted non-production origin (INV-SEC-019).

**Secrets and keys.** No secret, token or provider credential in code, tests, fixtures, logs or migrations (INV-SEC-001, gate [16]); test data is synthetic; any new configuration is read from the environment through the validated config module, and rotation follows OWNER-OPS-001 / OPS-KEYS-001. No new secret.

**Dependencies and supply chain.** No new runtime dependency is introduced; any addition needs a licence check (INV-SEC-016), a pinned lockfile entry, CVE policy review, and appears in the SBOM (once feature 80, BPB-SECURITY-KEYS-SUPPLY-CHAIN, delivers the SBOM generator; none exists in `scripts/` or `.github/workflows/` today, only `scripts/check-production-licenses.mjs`) / signed-release impact assessment of the release-trust work (ADR-007). Generated clients (`backend/openapi.json`, `packages/shared`, `packages/dart-sdk`) are regenerated only through the pinned scripts and never hand-edited.

**Least privilege.** The backend uses `service_role` and bypasses RLS, so least privilege is enforced in code: capability + tenant + school-leaf + resource predicates on every query, no caller-selected scope, no role-rank authority. Version tables are INSERT-only for the backend service role (UPDATE/DELETE denied); publication tables have a minimal grant; no direct client grant.

---

## Code Quality & Consistency

**Layering.** controller (thin: DTO binding, guards, capability decorator, Swagger) -> service (use case, transaction, idempotency, audit) -> helper/guard files (`-helper.ts`, `-guard.ts`, uncapped) -> Prisma with explicit `tenant_id` and school-leaf predicates. DTOs use class-validator with bounds that fit the columns they write (gate [42]) and every input binding is a runtime-validated class (gates [46], [54]). Errors use the shared error envelope and registered error codes (INV-TRUTH-009: a failed mutation has a visible outcome; no `success:false` with HTTP 200).

**Existing modules to reuse (extend, do not duplicate):**

- `backend/src/grades/grades-ownership.service.ts`, `grades-assessment-publish-authz.helper.ts`, `grades-assessment-context.helper.ts`, `grades-assessment-write-lock.helper.ts` (ownership, publish authorization, context and write locks)
- `backend/src/grades/grades-publish.helper.ts`, `grades-workflow.controller.ts` and `grades-verification.controller.ts` (publication and HOD/exam-officer verification flow to be split into versioned transitions)
- `backend/src/assessments/assessment-edit-cas.ts` (compare-and-set pattern) and `assessment-status-transition.ts` (state transitions)
- `backend/src/attendance/attendance-class-ownership.helper.ts`, `attendance-record-version.helper.ts`, `attendance-mark-transaction.helper.ts` (assignment, versioning and transaction helpers; not in the declared footprint)
- `apps/flutter/lib/features/grades/**` (declared grade screens, `grade_versioned_online_save.dart`, `grade_offline_enqueue.dart`)
- `apps/portal/src/pages/grades/*`, `assessments/AssessmentsManagement.tsx` (declared portal pages)
- `backend/src/common/dto/pagination.dto.ts` (cursor lists capped at 100)

**Declared write-path footprint of the D3 task** (from `PRODUCT_DEVELOPMENT_TASKS.json`; nothing outside these paths may change): `backend/src/assessments/` (14 files); `backend/src/assessments/dto/` (3 files); `backend/src/exams/dto/` (2 files); `backend/src/exams/` (26 files); `backend/src/grades/` (93 files); `backend/src/grades/assessments/` (2 files); `backend/src/grades/dto/` (26 files).

**New code to add:**

- `backend/src/common/graph-academic-publication-policy-helper.ts` (D2): pure decision functions for unmarked-by-default, duty separation, stale-base checks and publication eligibility, no I/O
- Grade-version and publication services split into `*-helper.ts` files to respect the 200-line service cap
- Typed error classes and registered error codes for each refusal reason
- New attendance capture test files and portal/Dart tests listed under `new_paths`

**Naming and consistency.** Files are kebab-case with role suffixes (`*.controller.ts`, `*.service.ts`, `*-helper.ts`, `*.dto.ts`, `*.spec.ts`); DTO class names end in `Dto`; operation vocabulary is `catalogue_operation_id`, `intent_id`, `request_id`, `idempotency_key`, `effect_id` (never a bare `operation_id`); dates are school-calendar days resolved once from the tenant timezone; money (where present) is exact minor units. Web code uses MUI `sx`/`styled()` only (gate [49]); the portal uses `@brightpath/shared/api` and never calls Supabase for business data. Generated code (`backend/openapi.json`, `packages/*` generated files, `apps/portal/src/integrations/supabase/*`, `supabase/config.toml`) is never hand-edited.

- Exams, seating plans and practice tests in `backend/src/exams/**` are left untouched; rubrics scoring is left untouched.

---

## UX Content, Design System & Accessibility

**Design system.** Web: MUI v7 components with `sx`/`styled()` and the portal theme tokens (spacing, palette, typography); no Tailwind in new web code. Native (later profile only): Flutter Material 3 / Cupertino, no WebView. Information architecture follows `docs/architecture/ROUTE_CLASSIFICATION.md`. Attendance and grade journeys stay in their existing portal areas (Attendance, Grades, Assessments); review and publication screens are reachable only with their own capabilities; the report-card area shows no rank or ability columns.

**Copy and microcopy.** Plain language, one idea per message, every error says what happened and what to do next, no blame, no internal codes in the visible text (codes appear only as a support reference). Registered messages for this feature:

| Situation | User-facing copy (English, draft profile) |
|---|---|
| Unmarked | Not marked yet. Choose a status for each learner. Nothing is recorded as present for you. |
| Roster changed | The class list changed after you opened it. Review both versions and choose what to keep. |
| Not entered | Not entered. A blank is not zero. |
| Assignment changed | You're no longer assigned to this subject and class, so this draft can't be saved. It stays on this screen until you leave; nothing is stored on this device. |
| Self-approval blocked | You prepared this grade, so someone else must approve it. |
| Not published | Approved, not published. Staff can't see it until it is published. |
| Correction notice | A correction was added. The earlier value is kept as history. |
| Online only | You're offline. Nothing was saved. Reconnect and try again. |

**Localisation and RTL readiness.** The draft profile is English-only (OWNER-UX-001); all strings live in message catalogues keyed by id so later locales add translations without code changes; layouts use logical properties (`margin-inline`, `padding-inline`) so right-to-left scripts do not need a redesign; names, dates and numbers use locale-aware formatters with the school timezone; no string concatenation of sentence fragments. No language availability is claimed by this file.

**Responsive and low-bandwidth behaviour.** Rosters and grade tables are cursor-paged at <= 100 rows, text-first, with lazy chunks and no learner images; marks and grade cells save in a single request per intent with an explicit "not confirmed" state on loss; unsent input is clearly labelled as device-only.

**WCAG 2.2 AA checks and how they are tested.**

- Every attendance status is reachable by keyboard, switch and screen reader without long-press; Unmarked is announced as a state, not as absence.
- Grade cells expose label, maximum, unit and base version; "Not entered" is announced; conflict dialogs announce both versions.
- Keyboard-only walkthrough, visible focus, no focus traps in dialogs, logical tab order, target size >= 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception), contrast >= 4.5:1 text and 3:1 UI, status never by colour alone, labels and error text programmatically associated, live regions for async outcomes; verified by Vitest + Testing Library role/label queries, an axe pass in the existing Playwright accessibility spec pattern (`apps/portal/e2e/accessibility.spec.ts`), and a manual screen-reader pass recorded as profile evidence (BP-GLOBAL-AC-008).

---

## Compliance & Data Governance

**Data classes and minimisation.** Collect only what the operation needs; a field absent from the approved data inventory is not collected (FIRST_SCHOOL_PORTAL_V1 section 5 lists what V1 does not collect).

| Data class | Fields | Lawful basis / consent | Retention and deletion | Subject access / export |
|---|---|---|---|---|
| Attendance record | learner id, session, status, marker, time | School education and safeguarding purpose; counsel matrix (LB-08) | History retained; counsel-set period; no cascade delete | Through the school as controller |
| Assessment result (high-impact) | learner id, assessment, value or status, versions, reasons | School education purpose | History retained for the life of the learner record plus counsel-set period | Through the school; staff-only in the first profile |
| Review and appeal records | reviewer, outcome, reasons, evidence references | School education and fairness duties | Retained as history | Through the school; accessible notice |
| Audit facts | actor, capability, scope, outcome, reference ids | Legal duty / legitimate interest | Counsel-set audit retention | Authorized audit search |

**Lawful basis and consent.** Set by the legal and data-class matrix of the school's jurisdiction (LB-08, SECURITY_SPEC section 3); no basis, period or deadline is invented here and no real learner or staff data enters any environment, staging included, until the matrix exists. The school is the controller and BrightPath acts on its written instruction.

**Retention and deletion.** Periods are counsel-set planning values; history is retained by design (no cascading deletes of academic, financial, safeguarding or audit history); deletion periods must exceed the longest backup age-out or the procedure must purge backups on request (LB-08-RIGHTS-INCIDENT).

**Subject access, correction, restriction, erasure.** Handled manually through the school as controller in release 1 (BP-RIGHTS-* rows are list B, disabled), performed through an enabled product operation where one exists and otherwise by holding the record restricted; this is a planning assumption until counsel accepts it, not a legal conclusion.

**Cross-border transfer and processors.** Hosting regions and the subprocessor list are chosen once under LB-08-SUBPROCESSORS after counsel's transfer analysis; this feature adds no new processor.

**Audit trail.** Every protected mutation writes a required, redacted audit fact atomically with the effect (BP-AUDIT-WRITE-001); audit search is authorized and scope-limited (BP-AUDIT-SEARCH-001); audit retention is a counsel-set value.

- Grades and attendance of children are high-impact educational records; no automated rank, risk or progression decision may be derived from them by this feature, and rights requests are handled through the school as controller (LB-08-RIGHTS-INCIDENT).

---

## Documentation & Support

- **API documentation:** Swagger decorators on every controller and DTO (`@ApiOperation`, `@ApiResponse` for each typed error); `backend/openapi.json` regenerated with `pnpm --filter backend swagger:export`; generated clients refreshed through the pinned scripts; operation entries carry the `catalogue_operation_id` once LB-09 assigns it.
- Teacher guide: marking attendance from an unmarked roster, saving and submitting grades, what a conflict means.
- Reviewer and publisher guide: moderation, approval under separation of duties, publishing to staff, correcting and withdrawing.
- Runbooks: wrong grade published, grade leaked through a channel, stale roster overwrite suspected, missing register at end of day.
- Admin note: grade rows are conditional on the school's written assessment policy (LB-07-ACADEMIC); attendance runs in the portal under the OWNER-UX-001-Q2 exception.
- **Release notes and living references:** release note entry stating the enabled/disabled state under the active release profile (never an availability claim beyond the profile); `docs/architecture/RBAC.md` and the route/operation inventory updated when capabilities or routes change; register cells changed only through the governed rebind.
- **Support routes:** the school administrator contacts the BrightPath operator through the controlled-release support channel defined with OWNER-OPS-001; operator runbooks above are the escalation path; support staff see operation metadata, never protected content.

---

## Blueprint Reconciliation

BLUEPRINT.md spans behind this feature are section 2.6 (L468-474, assessment and grade aggregates), 6.2-6.4 (L1524-1577, exact grading, lifecycle, safe grade entry), 6.5 (L1586-1592, attendance integration), 11.4-11.5 (L2467-2495, conflict and per-journey activation), 13.5 (L2880-2902, attendance reference interaction), 17.4-17.5 (L3822-3842, attendance aggregate and grades), 19.x/20.x appeal and course attendance spans (L4489-4501, L4576-4587, L5452-5470) and the transcript audit span, reconciled as candidates BP-CAND-0055, 0176-0178, 0179, 0180-0186, 0316, 0317, 0366, 0473, 0474, 0518, 0524, 0592, 0593 and 0659. All spans are NORMATIVE and ACCEPTED; canonical Blueprint admission (`INV-VERIFY-056`) is still pending, so nothing here is canonically approved.

| Candidate | Reviewed outcome | Blueprint spans | Disposition | Requirements in this feature |
|---|---|---|---|---|
| BP-CAND-0186 | Attendance reports state factual completeness without high-impact inference. | BP-SPAN-0305 (BLUEPRINT.md L1586-1592, 6.5 Attendance integration) | ACCEPTED | `BP-ATTENDANCE-BULK-001`, `BP-ATTENDANCE-CAPTURE-001` |
| BP-CAND-0316 | Offline attendance preserves a complete unmarked roster intent. | BP-SPAN-0490 (BLUEPRINT.md L2467-2472, 11.4 Conflict and reconciliation semantics); BP-SPAN-0498 (BLUEPRINT.md L2494-2495, 11.5 Per-journey activation contract) | ACCEPTED | `BP-ATTENDANCE-BULK-001`, `BP-ATTENDANCE-CAPTURE-001` |
| BP-CAND-0366 | Attendance interaction preserves deliberate marks, scope and aggregate commitment. | BP-SPAN-0577 (BLUEPRINT.md L2880-2902, 13.5 Attendance candidate reference interaction) | ACCEPTED | `BP-ATTENDANCE-BULK-001`, `BP-ATTENDANCE-CAPTURE-001` |
| BP-CAND-0473 | Commit attendance from deliberately marked versioned rosters with explicit correction and offline conflict. | BP-SPAN-0744 (BLUEPRINT.md L3822-3834, 17.4 Attendance aggregate) | ACCEPTED | `BP-ATTENDANCE-BULK-001`, `BP-ATTENDANCE-CAPTURE-001` |
| BP-CAND-0518 | Reuse attendance operation identities while preserving course-specific capture and decision criteria. | BP-SPAN-0848 (BLUEPRINT.md L4489-4501, 19.5 Tertiary Attendance Management) | ACCEPTED | `BP-ATTENDANCE-BULK-001`, `BP-ATTENDANCE-CAPTURE-001` |
| BP-CAND-0524 | Commit complete authorized course rosters with bounded native offline custody and replay. | BP-SPAN-0860 (BLUEPRINT.md L4576-4587, Marking Attendance) | ACCEPTED | `BP-ATTENDANCE-CAPTURE-001` |
| BP-CAND-0183 | Core grading cannot infer rank, conduct, ability or progression. | BP-SPAN-0300 (BLUEPRINT.md L1564-1567, 6.3 Grade lifecycle and separation of duties) | ACCEPTED | `BP-BLUEPRINT-0183-001` |
| BP-CAND-0055 | Grades retain separate authoring, review, publication and appeal transitions. | BP-SPAN-0082 (BLUEPRINT.md L468-474, 2.6 Assessment, grade and report-card aggregates) | ACCEPTED | `BP-GRADE-APPEAL-001`, `BP-GRADE-APPROVE-001`, `BP-GRADE-CORRECT-001`, `BP-GRADE-DRAFT-001`, `BP-GRADE-MODERATE-001`, `BP-GRADE-PUBLISH-001`, `BP-GRADE-SUBMIT-001`, `BP-GRADE-WITHDRAW-001` |
| BP-CAND-0177 | Grade transitions preserve required review and immutable history. | BP-SPAN-0294 (BLUEPRINT.md L1550-1557, 6.3 Grade lifecycle and separation of duties) | ACCEPTED | `BP-GRADE-APPEAL-001`, `BP-GRADE-APPROVE-001`, `BP-GRADE-CORRECT-001`, `BP-GRADE-MODERATE-001`, `BP-GRADE-PUBLISH-001`, `BP-GRADE-SUBMIT-001`, `BP-GRADE-WITHDRAW-001` |
| BP-CAND-0474 | Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal. | BP-SPAN-0746 (BLUEPRINT.md L3836-3842, 17.5 Grades and report cards) | ACCEPTED | `BP-GRADE-APPEAL-001`, `BP-GRADE-APPROVE-001`, `BP-GRADE-CORRECT-001`, `BP-GRADE-DRAFT-001`, `BP-GRADE-MODERATE-001`, `BP-GRADE-PUBLISH-001`, `BP-GRADE-SUBMIT-001`, `BP-GRADE-WITHDRAW-001` |
| BP-CAND-0592 | Handle accessible grade appeals through independent decisions and immutable dependent-projection supersession. | BP-SPAN-1002 (BLUEPRINT.md L5452-5470, Appeal Process) | ACCEPTED | `BP-GRADE-APPEAL-001`, `BP-GRADE-CORRECT-001` |
| BP-CAND-0179 | Grade approval preserves configured separation of duties. | BP-SPAN-0296 (BLUEPRINT.md L1558-1559, 6.3 Grade lifecycle and separation of duties) | ACCEPTED | `BP-GRADE-APPROVE-001` |
| BP-CAND-0184 | Grade entry begins deliberately and preserves reviewable drafts. | BP-SPAN-0302 (BLUEPRINT.md L1569-1577, 6.4 Safe grade-entry interaction) | ACCEPTED | `BP-GRADE-BULK-DRAFT-001`, `BP-GRADE-DRAFT-001`, `BP-GRADE-SUBMIT-001` |
| BP-CAND-0181 | Corrections reconcile projections without editing published history. | BP-SPAN-0298 (BLUEPRINT.md L1560-1562, 6.3 Grade lifecycle and separation of duties) | ACCEPTED | `BP-GRADE-CORRECT-001`, `BP-GRADE-WITHDRAW-001` |
| BP-CAND-0593 | Retain original and corrected grade provenance in the audit chain. | BP-SPAN-1004 (BLUEPRINT.md L5472-5476, Appeal Process) | ACCEPTED | `BP-GRADE-CORRECT-001` |
| BP-CAND-0176 | Client calculations cannot become authoritative academic results. | BP-SPAN-0292 (BLUEPRINT.md L1544-1548, 6.2 Assessment and exact grading semantics) | ACCEPTED | `BP-GRADE-DRAFT-001` |
| BP-CAND-0178 | Teachers act only within current subject/cohort assignments. | BP-SPAN-0295 (BLUEPRINT.md L1557-1558, 6.3 Grade lifecycle and separation of duties) | ACCEPTED | `BP-GRADE-DRAFT-001` |
| BP-CAND-0185 | Offline grade drafts survive conflict while publication remains authoritative online. | BP-SPAN-0303 (BLUEPRINT.md L1577-1584, 6.4 Safe grade-entry interaction) | ACCEPTED | `BP-GRADE-DRAFT-001` |
| BP-CAND-0317 | Offline grade drafts retain exact score and assessment versions. | BP-SPAN-0491 (BLUEPRINT.md L2472-2476, 11.4 Conflict and reconciliation semantics); BP-SPAN-0499 (BLUEPRINT.md L2495-2496, 11.5 Per-journey activation contract) | ACCEPTED | `BP-GRADE-DRAFT-001`, `BP-GRADE-PUBLISH-001`, `BP-GRADE-SUBMIT-001` |
| BP-CAND-0659 | Separate deterministic grading, human review and authorized result publication. | BP-SPAN-1129 (BLUEPRINT.md L6449-6456, Quiz Workflow) | ACCEPTED | `BP-GRADE-MODERATE-001`, `BP-GRADE-PUBLISH-001` |
| BP-CAND-0182 | Draft and withdrawn grades stay out of unauthorized channels. | BP-SPAN-0299 (BLUEPRINT.md L1562-1564, 6.3 Grade lifecycle and separation of duties) | ACCEPTED | `BP-GRADE-PUBLISH-001`, `BP-GRADE-WITHDRAW-001` |
| BP-CAND-0180 | Stale academic inputs cannot commit a grade. | BP-SPAN-0297 (BLUEPRINT.md L1559-1560, 6.3 Grade lifecycle and separation of duties) | ACCEPTED | `BP-GRADE-SUBMIT-001` |

### Contradictions and resolutions

| # | BLUEPRINT.md statement / PRODUCT_SPEC position | Conflict with | Resolution | Status |
|---|---|---|---|---|
| 1 | Blueprint 6.3 and 17.5: grade draft, submission, moderation, approval, publication, correction, withdrawal and appeal are distinct immutable/versioned states; omitting a stage never auto-approves. | Live code: `grades` rows are updated in place (`PATCH /grades/:id`, `DELETE /grades/:id`), publication is a flag-style `POST /grades/:id/publish`, verification/release live in `grades-verification.controller.ts`. | Target: append-only `grade_versions` with a linked history; legacy routes release-gated; migrated rows never auto-publish. | RESOLVED (design); implementation pending D3 |
| 2 | Blueprint 6.4 and 13.5: every learner starts unmarked/unentered; no default present, no blank-to-zero; bulk actions are deliberate, previewed and reversible. | LB-07-ATTENDANCE: no mark-all-present, no default-present; FIRST_SCHOOL_PORTAL_V1 recommends `BP-ATTENDANCE-BULK-001` disabled. | Consistent: capture enabled, bulk absent; grade bulk draft is a full-scope row and stays unavailable. | RESOLVED |
| 3 | CLAUDE.md surface table and ROUTE_CLASSIFICATION route daily attendance and grade viewing to the native app. | OWNER-UX-001-Q2 and LB-06-F16: for this cohort only, attendance runs in the portal online-only as a profile-approved exception that ends when the native app ships; FIRST_SCHOOL_PORTAL_V1 is portal-only. | Portal screens are authoritative for the first profile; native Flutter screens in the D4 footprint are evidence only under a native profile; the exception is annotated in the governed edit. | RESOLVED (decision); OPEN: PROFILE-R1 and the governed edit |
| 4 | Blueprint 11.4-11.5 and 17.4: offline attendance and grade drafts are locally saved intent that conflicts rather than overwrites; native offline needs bounded encrypted custody and allowlisted operation records. | LB-18: the portal is online-only, the generic offline queue is disabled and purged; no offline portion in the first profile. | The offline acceptance rows are specified for a later native profile; for the first profile they are proved by the denial of any queued authoritative transition and the purge test. | RESOLVED (scope) / OPEN: native release profile |
| 5 | Blueprint 20.x/19.5: course-session attendance reuses school operations with extra course criteria; native course capture needs queue and custody rules. | Tertiary attendance is a separate graph family (BPB-TERTIARY-ATTENDANCE-CAPTURE/DECISIONS) and outside the first profile. | The reuse rows prove that reusing capture/commit ids never approves the course variants; course criteria stay in the tertiary family. | RESOLVED (scope) |
| 6 | Blueprint 6.3: published grades visible to learners and guardians with relationship checks and cache fencing. | LB-07-ACADEMIC and FIRST_SCHOOL_PORTAL_V1 section 2: staff-only cohort; publication is to authorized staff only. | Learner/guardian projections are specified (cache fencing, withdrawal) but not enabled; the channel probe still covers every channel. | RESOLVED (scope) / OPEN: LB-04 revision |
| 7 | Blueprint 6.3: rank, class position, inferred ability, conduct or progression are not produced by the core grade lifecycle. | Live report cards, GPA/performance endpoints (`grades-academic-standing`, `grades-teacher-stats`) compute standing and performance. | The control scenario proves the core lifecycle outputs carry none; standing and GPA remain separate accepted operations (BPB-TRANSCRIPT-GPA) and are out of the first profile. | RESOLVED (control) / OPEN: footprint split with graph maintainers |
| 8 | Many candidates (0055, 0177, 0474, 0184, 0317, 0182, 0181, 0592, 0659) are shared across several requirements; the AC texts repeat with R-suffixes. | PRODUCT_DEVELOPMENT_PLAN: each phase requires its own evidence and cannot close another phase. | One scenario per AC with its own anchor in every task, even where the AC text repeats under different requirements. | RESOLVED |

---

## Acceptance Criteria (Gherkin)

### US-01.1 — Keep core grading free of rank, conduct, ability and progression

#### Scenario: Grade scope control: no rank, inferred ability, risk or progression appears in report, API or event output (`BP-BLUEPRINT-0183-AC-001`, `BP-BLUEPRINT-0183-001`)
*   **Given** published grades and their report, API and event outputs
*   **When** the following case is exercised: Publish grades and inspect report/API/event output
*   **Then** no rank, inferred ability, risk or progression decision appears without its separate accepted operation

---

### US-01.2 — Mark each learner deliberately from an explicit unmarked state

#### Scenario: Attendance capture: every learner starts UNMARKED and no default, scroll or gesture marks present (`BP-ATTENDANCE-CAPTURE-AC-001`, `BP-ATTENDANCE-CAPTURE-001`)
*   **Given** an authorized roster for one configured session with a server-issued roster and policy version, assigned to the teacher
*   **When** the teacher marks learners, saves, loses the response, or submits from a stale roster
*   **Then** every learner initializes `UNMARKED`
*   **And** no default, blank, scroll, focus, gesture or navigation marks present
*   **And** every enabled status is accessible and reversible before commit

#### Scenario: Attendance capture: Attendance reports state factual completeness without high-impact inference (`BP-BLUEPRINT-0186-R01-AC-001`, `BP-ATTENDANCE-CAPTURE-001`)
*   **Given** an authorized roster for one configured session with a server-issued roster and policy version, assigned to the teacher
*   **When** a mark is left UNMARKED and the projection is computed under a named denominator and exclusions
*   **Then** the projection is computed under a named denominator and exclusions
*   **And** an unmarked learner cannot count as absence or trigger risk or promotion
*   **And** bulk present needs deliberate approved review

#### Scenario: Attendance capture: Offline attendance preserves a complete unmarked roster intent (`BP-BLUEPRINT-0316-R01-AC-001`, `BP-ATTENDANCE-CAPTURE-001`)
*   **Given** an authorized roster for one configured session with a server-issued roster and policy version, assigned to the teacher
*   **When** a stale roster is submitted over another teacher's commit, with default learners left unmarked and a bulk present requested
*   **Then** the stale roster cannot overwrite the other teacher's commit
*   **And** default learners stay unmarked
*   **And** bulk present requires deliberate confirmation
*   **And** both versions remain recoverable

#### Scenario: Attendance capture: Attendance interaction preserves deliberate marks, scope and aggregate commitment (`BP-BLUEPRINT-0366-R01-AC-001`, `BP-ATTENDANCE-CAPTURE-001`)
*   **Given** an authorized roster for one configured session with a server-issued roster and policy version, assigned to the teacher
*   **When** an authorized teacher is walked through a changed roster, unmarked defaults, a confirmed bulk mark, a device-only save, a conflict and a reasoned correction
*   **Then** each step behaves as specified (changed roster visible, defaults unmarked, bulk mark confirmed, device-only save labelled, conflict surfaced, correction reasoned)
*   **And** selecting absent creates no unapproved guardian message

#### Scenario: Attendance capture: Commit attendance from deliberately marked versioned rosters with explicit correction and offline conflict (`BP-BLUEPRINT-0473-R02-AC-001`, `BP-ATTENDANCE-CAPTURE-001`)
*   **Given** an authorized roster for one configured session with a server-issued roster and policy version, assigned to the teacher
*   **When** a roster is loaded, enrolment is changed elsewhere and offline marks are then replayed
*   **Then** a typed roster conflict is returned
*   **And** another teacher's correction is not overwritten
*   **And** missing learners are not defaulted to present

#### Scenario: Attendance capture: Reuse attendance operation identities while preserving course-specific capture and decision criteria (`BP-BLUEPRINT-0518-R03-AC-001`, `BP-ATTENDANCE-CAPTURE-001`)
*   **Given** an authorized roster for one configured session with a server-issued roster and policy version, assigned to the teacher
*   **When** existing attendance capture and commit ids are reused for a course session
*   **Then** extra course-enrolment, evidence-source and eligibility criteria are required rather than treating reuse as approval
*   **And** removing the separate course eligibility, warning or disclosure mapping while retaining attendance capture/commit mappings means the candidate cannot claim coverage for the removed outcome
*   **And** each reused attendance operation retains its own distinct criterion and current course-enrolment and evidence-source checks

#### Scenario: Attendance capture: Commit complete authorized course rosters with bounded native offline custody and replay (`BP-BLUEPRINT-0524-R01-AC-001`, `BP-ATTENDANCE-CAPTURE-001`)
*   **Given** an authorized roster for one configured session with a server-issued roster and policy version, assigned to the teacher
*   **When** the acknowledgement is lost after an offline aggregate attendance commit
*   **Then** one complete roster intent is reconciled with the current assignment and conflicts are preserved instead of replaying arbitrary HTTP
*   **And** for native course capture, a missing preload, queue bound or custody rule refuses before any saved or available UI
*   **And** when storage is exhausted, schema or key migration is interrupted, the relationship is revoked, the principal or tenant switches or the device is lost before sync, permitted intent or an explicit lock, repair or loss state is retained and never another principal's data or an invented server commit

---

### US-01.3 — Apply an approved bulk status only after deliberate review

#### Scenario: Attendance bulk mark: the control is absent when disabled and never silently defaults present (`BP-ATTENDANCE-BULK-AC-001`, `BP-ATTENDANCE-BULK-001`)
*   **Given** a roster where bulk marking is separately approved or disabled by the school policy
*   **When** the teacher opens a roster to apply one named status to the remaining eligible learners, first with bulk marking disabled and then with it enabled
*   **Then** the control is absent when disabled
*   **And** when enabled it announces scope, requires confirmation, excludes already marked/changed roster entries, is fully reversible pre-commit and forces review—never silently defaults present

#### Scenario: Attendance bulk mark: Attendance reports state factual completeness without high-impact inference (`BP-BLUEPRINT-0186-R02-AC-001`, `BP-ATTENDANCE-BULK-001`)
*   **Given** a roster where bulk marking is separately approved or disabled by the school policy
*   **When** a mark is left UNMARKED and the projection is computed under a named denominator and exclusions
*   **Then** the projection is computed under a named denominator and exclusions
*   **And** an unmarked learner cannot count as absence or trigger risk or promotion
*   **And** bulk present needs deliberate approved review

#### Scenario: Attendance bulk mark: Offline attendance preserves a complete unmarked roster intent (`BP-BLUEPRINT-0316-R02-AC-001`, `BP-ATTENDANCE-BULK-001`)
*   **Given** a roster where bulk marking is separately approved or disabled by the school policy
*   **When** a stale roster is submitted over another teacher's commit, with default learners left unmarked and a bulk present requested
*   **Then** the stale roster cannot overwrite the other teacher's commit
*   **And** default learners stay unmarked
*   **And** bulk present requires deliberate confirmation
*   **And** both versions remain recoverable

#### Scenario: Attendance bulk mark: Attendance interaction preserves deliberate marks, scope and aggregate commitment (`BP-BLUEPRINT-0366-R02-AC-001`, `BP-ATTENDANCE-BULK-001`)
*   **Given** a roster where bulk marking is separately approved or disabled by the school policy
*   **When** an authorized teacher is walked through a changed roster, unmarked defaults, a confirmed bulk mark, a device-only save, a conflict and a reasoned correction
*   **Then** each step behaves as specified (changed roster visible, defaults unmarked, bulk mark confirmed, device-only save labelled, conflict surfaced, correction reasoned)
*   **And** selecting absent creates no unapproved guardian message

#### Scenario: Attendance bulk mark: Commit attendance from deliberately marked versioned rosters with explicit correction and offline conflict (`BP-BLUEPRINT-0473-R03-AC-001`, `BP-ATTENDANCE-BULK-001`)
*   **Given** a roster where bulk marking is separately approved or disabled by the school policy
*   **When** a roster is loaded, enrolment is changed elsewhere and offline marks are then replayed
*   **Then** a typed roster conflict is returned
*   **And** another teacher's correction is not overwritten
*   **And** missing learners are not defaulted to present

#### Scenario: Attendance bulk mark: Reuse attendance operation identities while preserving course-specific capture and decision criteria (`BP-BLUEPRINT-0518-R04-AC-001`, `BP-ATTENDANCE-BULK-001`)
*   **Given** a roster where bulk marking is separately approved or disabled by the school policy
*   **When** existing attendance capture and commit ids are reused for a course session
*   **Then** extra course-enrolment, evidence-source and eligibility criteria are required rather than treating reuse as approval
*   **And** removing the separate course eligibility, warning or disclosure mapping while retaining attendance capture/commit mappings means the candidate cannot claim coverage for the removed outcome
*   **And** each reused attendance operation retains its own distinct criterion and current course-enrolment and evidence-source checks

---

### US-01.4 — Save an authorized grade draft with exact provenance

#### Scenario: Grade draft: range, wrong learner, concurrent edit, offline replay and lost response keep authored intent unpublished (`BP-GRADE-DRAFT-AC-001`, `BP-GRADE-DRAFT-001`)
*   **Given** a teacher with a live subject and cohort assignment and an assessment under a bound policy version
*   **When** the teacher saves a grade draft, including invalid, stale, concurrent and replayed attempts
*   **Then** range/type, wrong learner/cohort/subject, concurrent edit, offline replay and lost response retain authored intent without publishing it

#### Scenario: Grade draft: Grades retain separate authoring, review, publication and appeal transitions (`BP-BLUEPRINT-0055-R01-AC-001`, `BP-GRADE-DRAFT-001`)
*   **Given** a teacher with a live subject and cohort assignment and an assessment under a bound policy version
*   **When** the following case is exercised: Attempt to publish a draft or mutate a prior published grade
*   **Then** the system must deny
*   **And** authorized correction follows configured review with prior provenance retained

#### Scenario: Grade draft: Client calculations cannot become authoritative academic results (`BP-BLUEPRINT-0176-R01-AC-001`, `BP-GRADE-DRAFT-001`)
*   **Given** a teacher with a live subject and cohort assignment and an assessment under a bound policy version
*   **When** the following case is exercised: Tamper with a client-calculated total and submit exact source values
*   **Then** NestJS recomputes under the bound policy
*   **And** binary-float rounding or client total cannot override result

#### Scenario: Grade draft: Teachers act only within current subject/cohort assignments (`BP-BLUEPRINT-0178-R02-AC-001`, `BP-GRADE-DRAFT-001`)
*   **Given** a teacher with a live subject and cohort assignment and an assessment under a bound policy version
*   **When** the following case is exercised: Remove or expire subject assignment just before grade save
*   **Then** the system must deny even with the same teacher role and same tenant

#### Scenario: Grade draft: Grade entry begins deliberately and preserves reviewable drafts (`BP-BLUEPRINT-0184-R01-AC-001`, `BP-GRADE-DRAFT-001`)
*   **Given** a teacher with a live subject and cohort assignment and an assessment under a bound policy version
*   **When** focus, scroll, navigation and blank fields are exercised and a bulk change is previewed
*   **Then** no score is set by focus, scroll, navigation or a blank field
*   **And** the bulk preview shows the exact learner and value set
*   **And** the change is confirmed deliberately and can be reversed before authoritative commit

#### Scenario: Grade draft: Offline grade drafts survive conflict while publication remains authoritative online (`BP-BLUEPRINT-0185-R01-AC-001`, `BP-GRADE-DRAFT-001`)
*   **Given** a teacher with a live subject and cohort assignment and an assessment under a bound policy version
*   **When** the following case is exercised: Restart offline after drafting, change server assignment/policy and reconnect
*   **Then** the system must retain both versions with explicit conflict
*   **And** no queued draft may publish a grade

#### Scenario: Grade draft: Offline grade drafts retain exact score and assessment versions (`BP-BLUEPRINT-0317-R01-AC-001`, `BP-GRADE-DRAFT-001`)
*   **Given** a teacher with a live subject and cohort assignment and an assessment under a bound policy version
*   **When** the assessment scale is changed after a device draft
*   **Then** the draft conflicts without rounding or default scores
*   **And** offline controls cannot moderate, publish, correct or withdraw authoritative grades

#### Scenario: Grade draft: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal (`BP-BLUEPRINT-0474-R01-AC-001`, `BP-GRADE-DRAFT-001`)
*   **Given** a teacher with a live subject and cohort assignment and an assessment under a bound policy version
*   **When** the following case is exercised: Publish a draft grade without required independent moderation or expose a withdrawn grade
*   **Then** both fail while authorized correction appends a new version

---

### US-01.5 — Apply an explicitly confirmed bulk grade-draft transformation

#### Scenario: Grade bulk draft: unavailable unless approved; exact preview; blanks never zero; reversible (`BP-GRADE-BULK-DRAFT-AC-001`, `BP-GRADE-BULK-DRAFT-001`)
*   **Given** a named grade draft cohort, in a school where bulk draft changes have not been separately approved and then have been
*   **When** the teacher tries to preview and apply a bulk transformation, then previews and applies an explicitly confirmed one
*   **Then** the feature remains unavailable unless separately approved
*   **And** preview shows exact learners and before/after values, blanks never become zero, stale versions refuse and draft changes remain reversible before commit

---

### US-01.6 — Submit a draft for the configured next review state

#### Scenario: Grade submission: incomplete, stale, replayed or concurrent submissions cannot skip review or expose the grade (`BP-GRADE-SUBMIT-AC-001`, `BP-GRADE-SUBMIT-001`)
*   **Given** a complete grade draft and the school's configured next review state
*   **When** the teacher submits the draft, replays it or submits during a concurrent correction
*   **Then** missing/incomplete grades, stale assessment/assignment, replay and concurrent correction cannot skip a required review or expose the grade

#### Scenario: Grade submission: Grades retain separate authoring, review, publication and appeal transitions (`BP-BLUEPRINT-0055-R02-AC-001`, `BP-GRADE-SUBMIT-001`)
*   **Given** a complete grade draft and the school's configured next review state
*   **When** the following case is exercised: Attempt to publish a draft or mutate a prior published grade
*   **Then** the system must deny
*   **And** authorized correction follows configured review with prior provenance retained

#### Scenario: Grade submission: Grade transitions preserve required review and immutable history (`BP-BLUEPRINT-0177-R01-AC-001`, `BP-GRADE-SUBMIT-001`)
*   **Given** a complete grade draft and the school's configured next review state
*   **When** the following case is exercised: Attempt to skip required moderation/approval or overwrite publication
*   **Then** the system must refuse
*   **And** return/correction/appeal retains actor, policy, reason and previous-version link

#### Scenario: Grade submission: Stale academic inputs cannot commit a grade (`BP-BLUEPRINT-0180-R01-AC-001`, `BP-GRADE-SUBMIT-001`)
*   **Given** a complete grade draft and the school's configured next review state
*   **When** the following case is exercised: Change roster, assignment, assessment or grading policy between draft and commit
*   **Then** CAS rejects stale base and retains both authored intent and current authorized version

#### Scenario: Grade submission: Grade entry begins deliberately and preserves reviewable drafts (`BP-BLUEPRINT-0184-R02-AC-001`, `BP-GRADE-SUBMIT-001`)
*   **Given** a complete grade draft and the school's configured next review state
*   **When** focus, scroll, navigation and blank fields are exercised and a bulk change is previewed
*   **Then** no score is set by focus, scroll, navigation or a blank field
*   **And** the bulk preview shows the exact learner and value set
*   **And** the change is confirmed deliberately and can be reversed before authoritative commit

#### Scenario: Grade submission: Offline grade drafts retain exact score and assessment versions (`BP-BLUEPRINT-0317-R02-AC-001`, `BP-GRADE-SUBMIT-001`)
*   **Given** a complete grade draft and the school's configured next review state
*   **When** the assessment scale is changed after a device draft
*   **Then** the draft conflicts without rounding or default scores
*   **And** offline controls cannot moderate, publish, correct or withdraw authoritative grades

#### Scenario: Grade submission: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal (`BP-BLUEPRINT-0474-R02-AC-001`, `BP-GRADE-SUBMIT-001`)
*   **Given** a complete grade draft and the school's configured next review state
*   **When** the following case is exercised: Publish a draft grade without required independent moderation or expose a withdrawn grade
*   **Then** both fail while authorized correction appends a new version

---

### US-01.7 — Record a configured moderation outcome

#### Scenario: Grade moderation: conflict, stale version, partial cohort and revision request never publish (`BP-GRADE-MODERATE-AC-001`, `BP-GRADE-MODERATE-001`)
*   **Given** a submitted grade version and a moderator, where the school policy has a moderation stage
*   **When** the moderator records a moderation outcome, with a conflict, a stale version, a partial cohort or a revision request
*   **Then** reviewer conflict, stale version, partial cohort and revision request preserve author/reviewer provenance and do not publish

#### Scenario: Grade moderation: Grades retain separate authoring, review, publication and appeal transitions (`BP-BLUEPRINT-0055-R03-AC-001`, `BP-GRADE-MODERATE-001`)
*   **Given** a submitted grade version and a moderator, where the school policy has a moderation stage
*   **When** the following case is exercised: Attempt to publish a draft or mutate a prior published grade
*   **Then** the system must deny
*   **And** authorized correction follows configured review with prior provenance retained

#### Scenario: Grade moderation: Grade transitions preserve required review and immutable history (`BP-BLUEPRINT-0177-R02-AC-001`, `BP-GRADE-MODERATE-001`)
*   **Given** a submitted grade version and a moderator, where the school policy has a moderation stage
*   **When** the following case is exercised: Attempt to skip required moderation/approval or overwrite publication
*   **Then** the system must refuse
*   **And** return/correction/appeal retains actor, policy, reason and previous-version link

#### Scenario: Grade moderation: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal (`BP-BLUEPRINT-0474-R03-AC-001`, `BP-GRADE-MODERATE-001`)
*   **Given** a submitted grade version and a moderator, where the school policy has a moderation stage
*   **When** the following case is exercised: Publish a draft grade without required independent moderation or expose a withdrawn grade
*   **Then** both fail while authorized correction appends a new version

#### Scenario: Grade moderation: Separate deterministic grading, human review and authorized result publication (`BP-BLUEPRINT-0659-R01-AC-001`, `BP-GRADE-MODERATE-001`)
*   **Given** a submitted grade version and a moderator, where the school policy has a moderation stage
*   **When** deterministic questions are auto-graded while moderation and publication are pending
*   **Then** score evidence is persisted
*   **And** learner result disclosure is denied until authorized
*   **And** deterministic responses are graded using the exact immutable key
*   **And** human-reviewed responses retain current grader, rubric, moderation and correction provenance
*   **And** the final calculation binds approved scoring and accommodation versions and stays unavailable to learners until separate publication authority permits it

---

### US-01.8 — Approve or reject under separation of duties

#### Scenario: Grade approval: self-approval, stale moderation, revoked authority and duplicates create one outcome and no publication (`BP-GRADE-APPROVE-AC-001`, `BP-GRADE-APPROVE-001`)
*   **Given** an eligible grade version and an approver under the configured separation of duties
*   **When** the approver approves or rejects, including as the preparer, with revoked authority, on a stale version or twice
*   **Then** self-approval where forbidden, stale moderation, revoked authority and duplicate decision cannot create two outcomes or publication

#### Scenario: Grade approval: Grades retain separate authoring, review, publication and appeal transitions (`BP-BLUEPRINT-0055-R04-AC-001`, `BP-GRADE-APPROVE-001`)
*   **Given** an eligible grade version and an approver under the configured separation of duties
*   **When** the following case is exercised: Attempt to publish a draft or mutate a prior published grade
*   **Then** the system must deny
*   **And** authorized correction follows configured review with prior provenance retained

#### Scenario: Grade approval: Grade transitions preserve required review and immutable history (`BP-BLUEPRINT-0177-R03-AC-001`, `BP-GRADE-APPROVE-001`)
*   **Given** an eligible grade version and an approver under the configured separation of duties
*   **When** the following case is exercised: Attempt to skip required moderation/approval or overwrite publication
*   **Then** the system must refuse
*   **And** return/correction/appeal retains actor, policy, reason and previous-version link

#### Scenario: Grade approval: Grade approval preserves configured separation of duties (`BP-BLUEPRINT-0179-R01-AC-001`, `BP-GRADE-APPROVE-001`)
*   **Given** an eligible grade version and an approver under the configured separation of duties
*   **When** the following case is exercised: Preparer attempts approval/publication where policy forbids it, including through another held role
*   **Then** the system must deny
*   **And** independent authorized reviewer may act

#### Scenario: Grade approval: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal (`BP-BLUEPRINT-0474-R04-AC-001`, `BP-GRADE-APPROVE-001`)
*   **Given** an eligible grade version and an approver under the configured separation of duties
*   **When** the following case is exercised: Publish a draft grade without required independent moderation or expose a withdrawn grade
*   **Then** both fail while authorized correction appends a new version

---

### US-01.9 — Publish one approved grade version to its exact audience

#### Scenario: Grade publication: draft, rejected, withdrawn or stale grades and failed notifications cannot leak or omit publication state (`BP-GRADE-PUBLISH-AC-001`, `BP-GRADE-PUBLISH-001`)
*   **Given** an approved grade version and the school's authorized staff audience
*   **When** the publisher publishes, or a draft, rejected, withdrawn or stale version or a changed relationship is offered
*   **Then** draft/rejected/withdrawn/stale grade, learner/guardian relationship change, partial cohort and notification failure cannot leak or silently omit authoritative publication state

#### Scenario: Grade publication: Grades retain separate authoring, review, publication and appeal transitions (`BP-BLUEPRINT-0055-R05-AC-001`, `BP-GRADE-PUBLISH-001`)
*   **Given** an approved grade version and the school's authorized staff audience
*   **When** the following case is exercised: Attempt to publish a draft or mutate a prior published grade
*   **Then** the system must deny
*   **And** authorized correction follows configured review with prior provenance retained

#### Scenario: Grade publication: Grade transitions preserve required review and immutable history (`BP-BLUEPRINT-0177-R04-AC-001`, `BP-GRADE-PUBLISH-001`)
*   **Given** an approved grade version and the school's authorized staff audience
*   **When** the following case is exercised: Attempt to skip required moderation/approval or overwrite publication
*   **Then** the system must refuse
*   **And** return/correction/appeal retains actor, policy, reason and previous-version link

#### Scenario: Grade publication: Draft and withdrawn grades stay out of unauthorized channels (`BP-BLUEPRINT-0182-R01-AC-001`, `BP-GRADE-PUBLISH-001`)
*   **Given** an approved grade version and the school's authorized staff audience
*   **When** the following case is exercised: Probe lists, aggregates, exports, notifications, events, files and cached/offline data for unpublished grade canaries
*   **Then** no channel may expose the value outside current authorized history policy

#### Scenario: Grade publication: Offline grade drafts retain exact score and assessment versions (`BP-BLUEPRINT-0317-R03-AC-001`, `BP-GRADE-PUBLISH-001`)
*   **Given** an approved grade version and the school's authorized staff audience
*   **When** the assessment scale is changed after a device draft
*   **Then** the draft conflicts without rounding or default scores
*   **And** offline controls cannot moderate, publish, correct or withdraw authoritative grades

#### Scenario: Grade publication: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal (`BP-BLUEPRINT-0474-R05-AC-001`, `BP-GRADE-PUBLISH-001`)
*   **Given** an approved grade version and the school's authorized staff audience
*   **When** the following case is exercised: Publish a draft grade without required independent moderation or expose a withdrawn grade
*   **Then** both fail while authorized correction appends a new version

#### Scenario: Grade publication: Separate deterministic grading, human review and authorized result publication (`BP-BLUEPRINT-0659-R02-AC-001`, `BP-GRADE-PUBLISH-001`)
*   **Given** an approved grade version and the school's authorized staff audience
*   **When** deterministic questions are auto-graded while moderation and publication are pending
*   **Then** score evidence is persisted
*   **And** learner result disclosure is denied until authorized
*   **And** deterministic responses are graded using the exact immutable key
*   **And** human-reviewed responses retain current grader, rubric, moderation and correction provenance
*   **And** the final calculation binds approved scoring and accommodation versions and stays unavailable to learners until separate publication authority permits it

---

### US-01.10 — Correct a published grade by appending a reasoned version

#### Scenario: Grade correction: the prior published value stays immutable and stale or concurrent corrections follow the approval path (`BP-GRADE-CORRECT-AC-001`, `BP-GRADE-CORRECT-001`)
*   **Given** a published grade and an authorized corrector under the configured approval path
*   **When** the corrector appends a correction, including concurrently, on appeal or after a guardian cached the value
*   **Then** prior published value remains immutable and visible only as authorized history
*   **And** stale/concurrent correction and re-publication follow the configured approval path

#### Scenario: Grade correction: Grades retain separate authoring, review, publication and appeal transitions (`BP-BLUEPRINT-0055-R06-AC-001`, `BP-GRADE-CORRECT-001`)
*   **Given** a published grade and an authorized corrector under the configured approval path
*   **When** the following case is exercised: Attempt to publish a draft or mutate a prior published grade
*   **Then** the system must deny
*   **And** authorized correction follows configured review with prior provenance retained

#### Scenario: Grade correction: Grade transitions preserve required review and immutable history (`BP-BLUEPRINT-0177-R05-AC-001`, `BP-GRADE-CORRECT-001`)
*   **Given** a published grade and an authorized corrector under the configured approval path
*   **When** the following case is exercised: Attempt to skip required moderation/approval or overwrite publication
*   **Then** the system must refuse
*   **And** return/correction/appeal retains actor, policy, reason and previous-version link

#### Scenario: Grade correction: Corrections reconcile projections without editing published history (`BP-BLUEPRINT-0181-R01-AC-001`, `BP-GRADE-CORRECT-001`)
*   **Given** a published grade and an authorized corrector under the configured approval path
*   **When** the following case is exercised: Correct/withdraw a published value while guardian caches it
*   **Then** the system must retain prior authorized history, append a linked version and fence stale current projections through catch-up

#### Scenario: Grade correction: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal (`BP-BLUEPRINT-0474-R06-AC-001`, `BP-GRADE-CORRECT-001`)
*   **Given** a published grade and an authorized corrector under the configured approval path
*   **When** the following case is exercised: Publish a draft grade without required independent moderation or expose a withdrawn grade
*   **Then** both fail while authorized correction appends a new version

#### Scenario: Grade correction: Handle accessible grade appeals through independent decisions and immutable dependent-projection supersession (`BP-BLUEPRINT-0592-R02-AC-001`, `BP-GRADE-CORRECT-001`)
*   **Given** a published grade and an authorized corrector under the configured approval path
*   **When** a grade is corrected on appeal during transcript publication
*   **Then** independent reviewer reasons are retained and a new result is appended
*   **And** affected standing and transcript projections are atomically superseded
*   **And** an appeal affected by outage, inaccessible notice or required accommodation follows the approved exception rule
*   **And** an impartial reviewer can confirm, remand or correct with reason and notice of the next review path
*   **And** corrected results supersede projections without erasing the historically verifiable issued artifact

#### Scenario: Grade correction: Retain original and corrected grade provenance in the audit chain (`BP-BLUEPRINT-0593-R02-AC-001`, `BP-GRADE-CORRECT-001`)
*   **Given** a published grade and an authorized corrector under the configured approval path
*   **When** the following case is exercised: Correct a grade and delete the original audit value
*   **Then** integrity checks fail because original/new values and the reason must remain linked

---

### US-01.11 — Withdraw a published grade from the current projection

#### Scenario: Grade withdrawal: withdrawal exposes one current state and preserves evidence across caches and reissue (`BP-GRADE-WITHDRAW-AC-001`, `BP-GRADE-WITHDRAW-001`)
*   **Given** a published grade and an authorized withdrawer
*   **When** the grade is withdrawn and cached or offline projections, notices and reissue are exercised
*   **Then** authorization, reason, notice/appeal, cached/offline projection and reissue cases expose one current state and preserve evidence

#### Scenario: Grade withdrawal: Grades retain separate authoring, review, publication and appeal transitions (`BP-BLUEPRINT-0055-R07-AC-001`, `BP-GRADE-WITHDRAW-001`)
*   **Given** a published grade and an authorized withdrawer
*   **When** the following case is exercised: Attempt to publish a draft or mutate a prior published grade
*   **Then** the system must deny
*   **And** authorized correction follows configured review with prior provenance retained

#### Scenario: Grade withdrawal: Grade transitions preserve required review and immutable history (`BP-BLUEPRINT-0177-R06-AC-001`, `BP-GRADE-WITHDRAW-001`)
*   **Given** a published grade and an authorized withdrawer
*   **When** the following case is exercised: Attempt to skip required moderation/approval or overwrite publication
*   **Then** the system must refuse
*   **And** return/correction/appeal retains actor, policy, reason and previous-version link

#### Scenario: Grade withdrawal: Corrections reconcile projections without editing published history (`BP-BLUEPRINT-0181-R02-AC-001`, `BP-GRADE-WITHDRAW-001`)
*   **Given** a published grade and an authorized withdrawer
*   **When** the following case is exercised: Correct/withdraw a published value while guardian caches it
*   **Then** the system must retain prior authorized history, append a linked version and fence stale current projections through catch-up

#### Scenario: Grade withdrawal: Draft and withdrawn grades stay out of unauthorized channels (`BP-BLUEPRINT-0182-R02-AC-001`, `BP-GRADE-WITHDRAW-001`)
*   **Given** a published grade and an authorized withdrawer
*   **When** the following case is exercised: Probe lists, aggregates, exports, notifications, events, files and cached/offline data for unpublished grade canaries
*   **Then** no channel may expose the value outside current authorized history policy

#### Scenario: Grade withdrawal: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal (`BP-BLUEPRINT-0474-R07-AC-001`, `BP-GRADE-WITHDRAW-001`)
*   **Given** a published grade and an authorized withdrawer
*   **When** the following case is exercised: Publish a draft grade without required independent moderation or expose a withdrawn grade
*   **Then** both fail while authorized correction appends a new version

---

### US-01.12 — File and resolve a grade appeal through an independent path

#### Scenario: Grade appeal: deadline, standing, conflict, evidence and notice are explicit and an appeal never rewrites a grade (`BP-GRADE-APPEAL-AC-001`, `BP-GRADE-APPEAL-001`)
*   **Given** a published grade, an authorized appellant and an independent conflict-checked reviewer, where the school policy has an appeal stage
*   **When** an appeal is submitted, decided and closed
*   **Then** deadline, standing/relationship, reviewer conflict, evidence minimum, decision notice and correction linkage are explicit
*   **And** appeal existence does not rewrite a grade

#### Scenario: Grade appeal: Grades retain separate authoring, review, publication and appeal transitions (`BP-BLUEPRINT-0055-R08-AC-001`, `BP-GRADE-APPEAL-001`)
*   **Given** a published grade, an authorized appellant and an independent conflict-checked reviewer, where the school policy has an appeal stage
*   **When** the following case is exercised: Attempt to publish a draft or mutate a prior published grade
*   **Then** the system must deny
*   **And** authorized correction follows configured review with prior provenance retained

#### Scenario: Grade appeal: Grade transitions preserve required review and immutable history (`BP-BLUEPRINT-0177-R07-AC-001`, `BP-GRADE-APPEAL-001`)
*   **Given** a published grade, an authorized appellant and an independent conflict-checked reviewer, where the school policy has an appeal stage
*   **When** the following case is exercised: Attempt to skip required moderation/approval or overwrite publication
*   **Then** the system must refuse
*   **And** return/correction/appeal retains actor, policy, reason and previous-version link

#### Scenario: Grade appeal: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal (`BP-BLUEPRINT-0474-R08-AC-001`, `BP-GRADE-APPEAL-001`)
*   **Given** a published grade, an authorized appellant and an independent conflict-checked reviewer, where the school policy has an appeal stage
*   **When** the following case is exercised: Publish a draft grade without required independent moderation or expose a withdrawn grade
*   **Then** both fail while authorized correction appends a new version

#### Scenario: Grade appeal: Handle accessible grade appeals through independent decisions and immutable dependent-projection supersession (`BP-BLUEPRINT-0592-R01-AC-001`, `BP-GRADE-APPEAL-001`)
*   **Given** a published grade, an authorized appellant and an independent conflict-checked reviewer, where the school policy has an appeal stage
*   **When** a grade is corrected on appeal during transcript publication
*   **Then** independent reviewer reasons are retained and a new result is appended
*   **And** affected standing and transcript projections are atomically superseded
*   **And** an appeal affected by outage, inaccessible notice or required accommodation follows the approved exception rule
*   **And** an impartial reviewer can confirm, remand or correct with reason and notice of the next review path
*   **And** corrected results supersede projections without erasing the historically verifiable issued artifact

---

---

## Test Coverage Map

One row per `ac_map` entry of every graph task (anchors are mirrored in `features/anchors/BPA-ACADEMIC-PUBLICATION.json`). `SPEC-CASE requirement-trace` is the only anchor kind allowed for the D1 specification task. Every D2-D5 anchor names a new test case that proves the whole criterion; the existing specs in the declared files cover legacy behaviour and, at most, fragments of a criterion, so none is reused as an anchor. Test name convention: `describe("<FID> <Dn>")` + `it("<AC id>: <scenario title>")`.

| Scenario | Task | Requirement | AC | Executable anchor |
|---|---|---|---|---|
| Attendance bulk mark: the control is absent when disabled and never silently defaults present | D1 | `BP-ATTENDANCE-BULK-001` | `BP-ATTENDANCE-BULK-AC-001` | `SPEC-CASE requirement-trace` |
| Attendance bulk mark: Attendance reports state factual completeness without high-impact inference | D1 | `BP-ATTENDANCE-BULK-001` | `BP-BLUEPRINT-0186-R02-AC-001` | `SPEC-CASE requirement-trace` |
| Attendance bulk mark: Offline attendance preserves a complete unmarked roster intent | D1 | `BP-ATTENDANCE-BULK-001` | `BP-BLUEPRINT-0316-R02-AC-001` | `SPEC-CASE requirement-trace` |
| Attendance bulk mark: Attendance interaction preserves deliberate marks, scope and aggregate commitment | D1 | `BP-ATTENDANCE-BULK-001` | `BP-BLUEPRINT-0366-R02-AC-001` | `SPEC-CASE requirement-trace` |
| Attendance bulk mark: Commit attendance from deliberately marked versioned rosters with explicit correction and offline conflict | D1 | `BP-ATTENDANCE-BULK-001` | `BP-BLUEPRINT-0473-R03-AC-001` | `SPEC-CASE requirement-trace` |
| Attendance bulk mark: Reuse attendance operation identities while preserving course-specific capture and decision criteria | D1 | `BP-ATTENDANCE-BULK-001` | `BP-BLUEPRINT-0518-R04-AC-001` | `SPEC-CASE requirement-trace` |
| Attendance capture: every learner starts UNMARKED and no default, scroll or gesture marks present | D1 | `BP-ATTENDANCE-CAPTURE-001` | `BP-ATTENDANCE-CAPTURE-AC-001` | `SPEC-CASE requirement-trace` |
| Attendance capture: Attendance reports state factual completeness without high-impact inference | D1 | `BP-ATTENDANCE-CAPTURE-001` | `BP-BLUEPRINT-0186-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Attendance capture: Offline attendance preserves a complete unmarked roster intent | D1 | `BP-ATTENDANCE-CAPTURE-001` | `BP-BLUEPRINT-0316-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Attendance capture: Attendance interaction preserves deliberate marks, scope and aggregate commitment | D1 | `BP-ATTENDANCE-CAPTURE-001` | `BP-BLUEPRINT-0366-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Attendance capture: Commit attendance from deliberately marked versioned rosters with explicit correction and offline conflict | D1 | `BP-ATTENDANCE-CAPTURE-001` | `BP-BLUEPRINT-0473-R02-AC-001` | `SPEC-CASE requirement-trace` |
| Attendance capture: Reuse attendance operation identities while preserving course-specific capture and decision criteria | D1 | `BP-ATTENDANCE-CAPTURE-001` | `BP-BLUEPRINT-0518-R03-AC-001` | `SPEC-CASE requirement-trace` |
| Attendance capture: Commit complete authorized course rosters with bounded native offline custody and replay | D1 | `BP-ATTENDANCE-CAPTURE-001` | `BP-BLUEPRINT-0524-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Grade scope control: no rank, inferred ability, risk or progression appears in report, API or event output | D1 | `BP-BLUEPRINT-0183-001` | `BP-BLUEPRINT-0183-AC-001` | `SPEC-CASE requirement-trace` |
| Grade appeal: deadline, standing, conflict, evidence and notice are explicit and an appeal never rewrites a grade | D1 | `BP-GRADE-APPEAL-001` | `BP-GRADE-APPEAL-AC-001` | `SPEC-CASE requirement-trace` |
| Grade appeal: Grades retain separate authoring, review, publication and appeal transitions | D1 | `BP-GRADE-APPEAL-001` | `BP-BLUEPRINT-0055-R08-AC-001` | `SPEC-CASE requirement-trace` |
| Grade appeal: Grade transitions preserve required review and immutable history | D1 | `BP-GRADE-APPEAL-001` | `BP-BLUEPRINT-0177-R07-AC-001` | `SPEC-CASE requirement-trace` |
| Grade appeal: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal | D1 | `BP-GRADE-APPEAL-001` | `BP-BLUEPRINT-0474-R08-AC-001` | `SPEC-CASE requirement-trace` |
| Grade appeal: Handle accessible grade appeals through independent decisions and immutable dependent-projection supersession | D1 | `BP-GRADE-APPEAL-001` | `BP-BLUEPRINT-0592-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Grade approval: self-approval, stale moderation, revoked authority and duplicates create one outcome and no publication | D1 | `BP-GRADE-APPROVE-001` | `BP-GRADE-APPROVE-AC-001` | `SPEC-CASE requirement-trace` |
| Grade approval: Grades retain separate authoring, review, publication and appeal transitions | D1 | `BP-GRADE-APPROVE-001` | `BP-BLUEPRINT-0055-R04-AC-001` | `SPEC-CASE requirement-trace` |
| Grade approval: Grade transitions preserve required review and immutable history | D1 | `BP-GRADE-APPROVE-001` | `BP-BLUEPRINT-0177-R03-AC-001` | `SPEC-CASE requirement-trace` |
| Grade approval: Grade approval preserves configured separation of duties | D1 | `BP-GRADE-APPROVE-001` | `BP-BLUEPRINT-0179-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Grade approval: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal | D1 | `BP-GRADE-APPROVE-001` | `BP-BLUEPRINT-0474-R04-AC-001` | `SPEC-CASE requirement-trace` |
| Grade bulk draft: unavailable unless approved; exact preview; blanks never zero; reversible | D1 | `BP-GRADE-BULK-DRAFT-001` | `BP-GRADE-BULK-DRAFT-AC-001` | `SPEC-CASE requirement-trace` |
| Grade correction: the prior published value stays immutable and stale or concurrent corrections follow the approval path | D1 | `BP-GRADE-CORRECT-001` | `BP-GRADE-CORRECT-AC-001` | `SPEC-CASE requirement-trace` |
| Grade correction: Grades retain separate authoring, review, publication and appeal transitions | D1 | `BP-GRADE-CORRECT-001` | `BP-BLUEPRINT-0055-R06-AC-001` | `SPEC-CASE requirement-trace` |
| Grade correction: Grade transitions preserve required review and immutable history | D1 | `BP-GRADE-CORRECT-001` | `BP-BLUEPRINT-0177-R05-AC-001` | `SPEC-CASE requirement-trace` |
| Grade correction: Corrections reconcile projections without editing published history | D1 | `BP-GRADE-CORRECT-001` | `BP-BLUEPRINT-0181-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Grade correction: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal | D1 | `BP-GRADE-CORRECT-001` | `BP-BLUEPRINT-0474-R06-AC-001` | `SPEC-CASE requirement-trace` |
| Grade correction: Handle accessible grade appeals through independent decisions and immutable dependent-projection supersession | D1 | `BP-GRADE-CORRECT-001` | `BP-BLUEPRINT-0592-R02-AC-001` | `SPEC-CASE requirement-trace` |
| Grade correction: Retain original and corrected grade provenance in the audit chain | D1 | `BP-GRADE-CORRECT-001` | `BP-BLUEPRINT-0593-R02-AC-001` | `SPEC-CASE requirement-trace` |
| Grade draft: range, wrong learner, concurrent edit, offline replay and lost response keep authored intent unpublished | D1 | `BP-GRADE-DRAFT-001` | `BP-GRADE-DRAFT-AC-001` | `SPEC-CASE requirement-trace` |
| Grade draft: Grades retain separate authoring, review, publication and appeal transitions | D1 | `BP-GRADE-DRAFT-001` | `BP-BLUEPRINT-0055-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Grade draft: Client calculations cannot become authoritative academic results | D1 | `BP-GRADE-DRAFT-001` | `BP-BLUEPRINT-0176-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Grade draft: Teachers act only within current subject/cohort assignments | D1 | `BP-GRADE-DRAFT-001` | `BP-BLUEPRINT-0178-R02-AC-001` | `SPEC-CASE requirement-trace` |
| Grade draft: Grade entry begins deliberately and preserves reviewable drafts | D1 | `BP-GRADE-DRAFT-001` | `BP-BLUEPRINT-0184-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Grade draft: Offline grade drafts survive conflict while publication remains authoritative online | D1 | `BP-GRADE-DRAFT-001` | `BP-BLUEPRINT-0185-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Grade draft: Offline grade drafts retain exact score and assessment versions | D1 | `BP-GRADE-DRAFT-001` | `BP-BLUEPRINT-0317-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Grade draft: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal | D1 | `BP-GRADE-DRAFT-001` | `BP-BLUEPRINT-0474-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Grade moderation: conflict, stale version, partial cohort and revision request never publish | D1 | `BP-GRADE-MODERATE-001` | `BP-GRADE-MODERATE-AC-001` | `SPEC-CASE requirement-trace` |
| Grade moderation: Grades retain separate authoring, review, publication and appeal transitions | D1 | `BP-GRADE-MODERATE-001` | `BP-BLUEPRINT-0055-R03-AC-001` | `SPEC-CASE requirement-trace` |
| Grade moderation: Grade transitions preserve required review and immutable history | D1 | `BP-GRADE-MODERATE-001` | `BP-BLUEPRINT-0177-R02-AC-001` | `SPEC-CASE requirement-trace` |
| Grade moderation: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal | D1 | `BP-GRADE-MODERATE-001` | `BP-BLUEPRINT-0474-R03-AC-001` | `SPEC-CASE requirement-trace` |
| Grade moderation: Separate deterministic grading, human review and authorized result publication | D1 | `BP-GRADE-MODERATE-001` | `BP-BLUEPRINT-0659-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Grade publication: draft, rejected, withdrawn or stale grades and failed notifications cannot leak or omit publication state | D1 | `BP-GRADE-PUBLISH-001` | `BP-GRADE-PUBLISH-AC-001` | `SPEC-CASE requirement-trace` |
| Grade publication: Grades retain separate authoring, review, publication and appeal transitions | D1 | `BP-GRADE-PUBLISH-001` | `BP-BLUEPRINT-0055-R05-AC-001` | `SPEC-CASE requirement-trace` |
| Grade publication: Grade transitions preserve required review and immutable history | D1 | `BP-GRADE-PUBLISH-001` | `BP-BLUEPRINT-0177-R04-AC-001` | `SPEC-CASE requirement-trace` |
| Grade publication: Draft and withdrawn grades stay out of unauthorized channels | D1 | `BP-GRADE-PUBLISH-001` | `BP-BLUEPRINT-0182-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Grade publication: Offline grade drafts retain exact score and assessment versions | D1 | `BP-GRADE-PUBLISH-001` | `BP-BLUEPRINT-0317-R03-AC-001` | `SPEC-CASE requirement-trace` |
| Grade publication: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal | D1 | `BP-GRADE-PUBLISH-001` | `BP-BLUEPRINT-0474-R05-AC-001` | `SPEC-CASE requirement-trace` |
| Grade publication: Separate deterministic grading, human review and authorized result publication | D1 | `BP-GRADE-PUBLISH-001` | `BP-BLUEPRINT-0659-R02-AC-001` | `SPEC-CASE requirement-trace` |
| Grade submission: incomplete, stale, replayed or concurrent submissions cannot skip review or expose the grade | D1 | `BP-GRADE-SUBMIT-001` | `BP-GRADE-SUBMIT-AC-001` | `SPEC-CASE requirement-trace` |
| Grade submission: Grades retain separate authoring, review, publication and appeal transitions | D1 | `BP-GRADE-SUBMIT-001` | `BP-BLUEPRINT-0055-R02-AC-001` | `SPEC-CASE requirement-trace` |
| Grade submission: Grade transitions preserve required review and immutable history | D1 | `BP-GRADE-SUBMIT-001` | `BP-BLUEPRINT-0177-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Grade submission: Stale academic inputs cannot commit a grade | D1 | `BP-GRADE-SUBMIT-001` | `BP-BLUEPRINT-0180-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Grade submission: Grade entry begins deliberately and preserves reviewable drafts | D1 | `BP-GRADE-SUBMIT-001` | `BP-BLUEPRINT-0184-R02-AC-001` | `SPEC-CASE requirement-trace` |
| Grade submission: Offline grade drafts retain exact score and assessment versions | D1 | `BP-GRADE-SUBMIT-001` | `BP-BLUEPRINT-0317-R02-AC-001` | `SPEC-CASE requirement-trace` |
| Grade submission: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal | D1 | `BP-GRADE-SUBMIT-001` | `BP-BLUEPRINT-0474-R02-AC-001` | `SPEC-CASE requirement-trace` |
| Grade withdrawal: withdrawal exposes one current state and preserves evidence across caches and reissue | D1 | `BP-GRADE-WITHDRAW-001` | `BP-GRADE-WITHDRAW-AC-001` | `SPEC-CASE requirement-trace` |
| Grade withdrawal: Grades retain separate authoring, review, publication and appeal transitions | D1 | `BP-GRADE-WITHDRAW-001` | `BP-BLUEPRINT-0055-R07-AC-001` | `SPEC-CASE requirement-trace` |
| Grade withdrawal: Grade transitions preserve required review and immutable history | D1 | `BP-GRADE-WITHDRAW-001` | `BP-BLUEPRINT-0177-R06-AC-001` | `SPEC-CASE requirement-trace` |
| Grade withdrawal: Corrections reconcile projections without editing published history | D1 | `BP-GRADE-WITHDRAW-001` | `BP-BLUEPRINT-0181-R02-AC-001` | `SPEC-CASE requirement-trace` |
| Grade withdrawal: Draft and withdrawn grades stay out of unauthorized channels | D1 | `BP-GRADE-WITHDRAW-001` | `BP-BLUEPRINT-0182-R02-AC-001` | `SPEC-CASE requirement-trace` |
| Grade withdrawal: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal | D1 | `BP-GRADE-WITHDRAW-001` | `BP-BLUEPRINT-0474-R07-AC-001` | `SPEC-CASE requirement-trace` |
| Attendance bulk mark: the control is absent when disabled and never silently defaults present | D2 | `BP-ATTENDANCE-BULK-001` | `BP-ATTENDANCE-BULK-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-ATTENDANCE-BULK-AC-001: Attendance bulk mark: the control is absent when disabled and never silently defaults present` |
| Attendance bulk mark: Attendance reports state factual completeness without high-impact inference | D2 | `BP-ATTENDANCE-BULK-001` | `BP-BLUEPRINT-0186-R02-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0186-R02-AC-001: Attendance bulk mark: Attendance reports state factual completeness without high-impact inference` |
| Attendance bulk mark: Offline attendance preserves a complete unmarked roster intent | D2 | `BP-ATTENDANCE-BULK-001` | `BP-BLUEPRINT-0316-R02-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0316-R02-AC-001: Attendance bulk mark: Offline attendance preserves a complete unmarked roster intent` |
| Attendance bulk mark: Attendance interaction preserves deliberate marks, scope and aggregate commitment | D2 | `BP-ATTENDANCE-BULK-001` | `BP-BLUEPRINT-0366-R02-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0366-R02-AC-001: Attendance bulk mark: Attendance interaction preserves deliberate marks, scope and aggregate commitment` |
| Attendance bulk mark: Commit attendance from deliberately marked versioned rosters with explicit correction and offline conflict | D2 | `BP-ATTENDANCE-BULK-001` | `BP-BLUEPRINT-0473-R03-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0473-R03-AC-001: Attendance bulk mark: Commit attendance from deliberately marked versioned rosters with explicit correction and offline conflict` |
| Attendance bulk mark: Reuse attendance operation identities while preserving course-specific capture and decision criteria | D2 | `BP-ATTENDANCE-BULK-001` | `BP-BLUEPRINT-0518-R04-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0518-R04-AC-001: Attendance bulk mark: Reuse attendance operation identities while preserving course-specific capture and decision criteria` |
| Attendance capture: every learner starts UNMARKED and no default, scroll or gesture marks present | D2 | `BP-ATTENDANCE-CAPTURE-001` | `BP-ATTENDANCE-CAPTURE-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-ATTENDANCE-CAPTURE-AC-001: Attendance capture: every learner starts UNMARKED and no default, scroll or gesture marks present` |
| Attendance capture: Attendance reports state factual completeness without high-impact inference | D2 | `BP-ATTENDANCE-CAPTURE-001` | `BP-BLUEPRINT-0186-R01-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0186-R01-AC-001: Attendance capture: Attendance reports state factual completeness without high-impact inference` |
| Attendance capture: Offline attendance preserves a complete unmarked roster intent | D2 | `BP-ATTENDANCE-CAPTURE-001` | `BP-BLUEPRINT-0316-R01-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0316-R01-AC-001: Attendance capture: Offline attendance preserves a complete unmarked roster intent` |
| Attendance capture: Attendance interaction preserves deliberate marks, scope and aggregate commitment | D2 | `BP-ATTENDANCE-CAPTURE-001` | `BP-BLUEPRINT-0366-R01-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0366-R01-AC-001: Attendance capture: Attendance interaction preserves deliberate marks, scope and aggregate commitment` |
| Attendance capture: Commit attendance from deliberately marked versioned rosters with explicit correction and offline conflict | D2 | `BP-ATTENDANCE-CAPTURE-001` | `BP-BLUEPRINT-0473-R02-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0473-R02-AC-001: Attendance capture: Commit attendance from deliberately marked versioned rosters with explicit correction and offline conflict` |
| Attendance capture: Reuse attendance operation identities while preserving course-specific capture and decision criteria | D2 | `BP-ATTENDANCE-CAPTURE-001` | `BP-BLUEPRINT-0518-R03-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0518-R03-AC-001: Attendance capture: Reuse attendance operation identities while preserving course-specific capture and decision criteria` |
| Attendance capture: Commit complete authorized course rosters with bounded native offline custody and replay | D2 | `BP-ATTENDANCE-CAPTURE-001` | `BP-BLUEPRINT-0524-R01-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0524-R01-AC-001: Attendance capture: Commit complete authorized course rosters with bounded native offline custody and replay` |
| Grade scope control: no rank, inferred ability, risk or progression appears in report, API or event output | D2 | `BP-BLUEPRINT-0183-001` | `BP-BLUEPRINT-0183-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0183-AC-001: Grade scope control: no rank, inferred ability, risk or progression appears in report, API or event output` |
| Grade appeal: deadline, standing, conflict, evidence and notice are explicit and an appeal never rewrites a grade | D2 | `BP-GRADE-APPEAL-001` | `BP-GRADE-APPEAL-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-GRADE-APPEAL-AC-001: Grade appeal: deadline, standing, conflict, evidence and notice are explicit and an appeal never rewrites a grade` |
| Grade appeal: Grades retain separate authoring, review, publication and appeal transitions | D2 | `BP-GRADE-APPEAL-001` | `BP-BLUEPRINT-0055-R08-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0055-R08-AC-001: Grade appeal: Grades retain separate authoring, review, publication and appeal transitions` |
| Grade appeal: Grade transitions preserve required review and immutable history | D2 | `BP-GRADE-APPEAL-001` | `BP-BLUEPRINT-0177-R07-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0177-R07-AC-001: Grade appeal: Grade transitions preserve required review and immutable history` |
| Grade appeal: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal | D2 | `BP-GRADE-APPEAL-001` | `BP-BLUEPRINT-0474-R08-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0474-R08-AC-001: Grade appeal: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal` |
| Grade appeal: Handle accessible grade appeals through independent decisions and immutable dependent-projection supersession | D2 | `BP-GRADE-APPEAL-001` | `BP-BLUEPRINT-0592-R01-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0592-R01-AC-001: Grade appeal: Handle accessible grade appeals through independent decisions and immutable dependent-projection supersession` |
| Grade approval: self-approval, stale moderation, revoked authority and duplicates create one outcome and no publication | D2 | `BP-GRADE-APPROVE-001` | `BP-GRADE-APPROVE-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-GRADE-APPROVE-AC-001: Grade approval: self-approval, stale moderation, revoked authority and duplicates create one outcome and no publication` |
| Grade approval: Grades retain separate authoring, review, publication and appeal transitions | D2 | `BP-GRADE-APPROVE-001` | `BP-BLUEPRINT-0055-R04-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0055-R04-AC-001: Grade approval: Grades retain separate authoring, review, publication and appeal transitions` |
| Grade approval: Grade transitions preserve required review and immutable history | D2 | `BP-GRADE-APPROVE-001` | `BP-BLUEPRINT-0177-R03-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0177-R03-AC-001: Grade approval: Grade transitions preserve required review and immutable history` |
| Grade approval: Grade approval preserves configured separation of duties | D2 | `BP-GRADE-APPROVE-001` | `BP-BLUEPRINT-0179-R01-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0179-R01-AC-001: Grade approval: Grade approval preserves configured separation of duties` |
| Grade approval: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal | D2 | `BP-GRADE-APPROVE-001` | `BP-BLUEPRINT-0474-R04-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0474-R04-AC-001: Grade approval: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal` |
| Grade bulk draft: unavailable unless approved; exact preview; blanks never zero; reversible | D2 | `BP-GRADE-BULK-DRAFT-001` | `BP-GRADE-BULK-DRAFT-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-GRADE-BULK-DRAFT-AC-001: Grade bulk draft: unavailable unless approved; exact preview; blanks never zero; reversible` |
| Grade correction: the prior published value stays immutable and stale or concurrent corrections follow the approval path | D2 | `BP-GRADE-CORRECT-001` | `BP-GRADE-CORRECT-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-GRADE-CORRECT-AC-001: Grade correction: the prior published value stays immutable and stale or concurrent corrections follow the approval path` |
| Grade correction: Grades retain separate authoring, review, publication and appeal transitions | D2 | `BP-GRADE-CORRECT-001` | `BP-BLUEPRINT-0055-R06-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0055-R06-AC-001: Grade correction: Grades retain separate authoring, review, publication and appeal transitions` |
| Grade correction: Grade transitions preserve required review and immutable history | D2 | `BP-GRADE-CORRECT-001` | `BP-BLUEPRINT-0177-R05-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0177-R05-AC-001: Grade correction: Grade transitions preserve required review and immutable history` |
| Grade correction: Corrections reconcile projections without editing published history | D2 | `BP-GRADE-CORRECT-001` | `BP-BLUEPRINT-0181-R01-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0181-R01-AC-001: Grade correction: Corrections reconcile projections without editing published history` |
| Grade correction: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal | D2 | `BP-GRADE-CORRECT-001` | `BP-BLUEPRINT-0474-R06-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0474-R06-AC-001: Grade correction: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal` |
| Grade correction: Handle accessible grade appeals through independent decisions and immutable dependent-projection supersession | D2 | `BP-GRADE-CORRECT-001` | `BP-BLUEPRINT-0592-R02-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0592-R02-AC-001: Grade correction: Handle accessible grade appeals through independent decisions and immutable dependent-projection supersession` |
| Grade correction: Retain original and corrected grade provenance in the audit chain | D2 | `BP-GRADE-CORRECT-001` | `BP-BLUEPRINT-0593-R02-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0593-R02-AC-001: Grade correction: Retain original and corrected grade provenance in the audit chain` |
| Grade draft: range, wrong learner, concurrent edit, offline replay and lost response keep authored intent unpublished | D2 | `BP-GRADE-DRAFT-001` | `BP-GRADE-DRAFT-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-GRADE-DRAFT-AC-001: Grade draft: range, wrong learner, concurrent edit, offline replay and lost response keep authored intent unpublished` |
| Grade draft: Grades retain separate authoring, review, publication and appeal transitions | D2 | `BP-GRADE-DRAFT-001` | `BP-BLUEPRINT-0055-R01-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0055-R01-AC-001: Grade draft: Grades retain separate authoring, review, publication and appeal transitions` |
| Grade draft: Client calculations cannot become authoritative academic results | D2 | `BP-GRADE-DRAFT-001` | `BP-BLUEPRINT-0176-R01-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0176-R01-AC-001: Grade draft: Client calculations cannot become authoritative academic results` |
| Grade draft: Teachers act only within current subject/cohort assignments | D2 | `BP-GRADE-DRAFT-001` | `BP-BLUEPRINT-0178-R02-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0178-R02-AC-001: Grade draft: Teachers act only within current subject/cohort assignments` |
| Grade draft: Grade entry begins deliberately and preserves reviewable drafts | D2 | `BP-GRADE-DRAFT-001` | `BP-BLUEPRINT-0184-R01-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0184-R01-AC-001: Grade draft: Grade entry begins deliberately and preserves reviewable drafts` |
| Grade draft: Offline grade drafts survive conflict while publication remains authoritative online | D2 | `BP-GRADE-DRAFT-001` | `BP-BLUEPRINT-0185-R01-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0185-R01-AC-001: Grade draft: Offline grade drafts survive conflict while publication remains authoritative online` |
| Grade draft: Offline grade drafts retain exact score and assessment versions | D2 | `BP-GRADE-DRAFT-001` | `BP-BLUEPRINT-0317-R01-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0317-R01-AC-001: Grade draft: Offline grade drafts retain exact score and assessment versions` |
| Grade draft: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal | D2 | `BP-GRADE-DRAFT-001` | `BP-BLUEPRINT-0474-R01-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0474-R01-AC-001: Grade draft: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal` |
| Grade moderation: conflict, stale version, partial cohort and revision request never publish | D2 | `BP-GRADE-MODERATE-001` | `BP-GRADE-MODERATE-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-GRADE-MODERATE-AC-001: Grade moderation: conflict, stale version, partial cohort and revision request never publish` |
| Grade moderation: Grades retain separate authoring, review, publication and appeal transitions | D2 | `BP-GRADE-MODERATE-001` | `BP-BLUEPRINT-0055-R03-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0055-R03-AC-001: Grade moderation: Grades retain separate authoring, review, publication and appeal transitions` |
| Grade moderation: Grade transitions preserve required review and immutable history | D2 | `BP-GRADE-MODERATE-001` | `BP-BLUEPRINT-0177-R02-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0177-R02-AC-001: Grade moderation: Grade transitions preserve required review and immutable history` |
| Grade moderation: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal | D2 | `BP-GRADE-MODERATE-001` | `BP-BLUEPRINT-0474-R03-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0474-R03-AC-001: Grade moderation: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal` |
| Grade moderation: Separate deterministic grading, human review and authorized result publication | D2 | `BP-GRADE-MODERATE-001` | `BP-BLUEPRINT-0659-R01-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0659-R01-AC-001: Grade moderation: Separate deterministic grading, human review and authorized result publication` |
| Grade publication: draft, rejected, withdrawn or stale grades and failed notifications cannot leak or omit publication state | D2 | `BP-GRADE-PUBLISH-001` | `BP-GRADE-PUBLISH-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-GRADE-PUBLISH-AC-001: Grade publication: draft, rejected, withdrawn or stale grades and failed notifications cannot leak or omit publication state` |
| Grade publication: Grades retain separate authoring, review, publication and appeal transitions | D2 | `BP-GRADE-PUBLISH-001` | `BP-BLUEPRINT-0055-R05-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0055-R05-AC-001: Grade publication: Grades retain separate authoring, review, publication and appeal transitions` |
| Grade publication: Grade transitions preserve required review and immutable history | D2 | `BP-GRADE-PUBLISH-001` | `BP-BLUEPRINT-0177-R04-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0177-R04-AC-001: Grade publication: Grade transitions preserve required review and immutable history` |
| Grade publication: Draft and withdrawn grades stay out of unauthorized channels | D2 | `BP-GRADE-PUBLISH-001` | `BP-BLUEPRINT-0182-R01-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0182-R01-AC-001: Grade publication: Draft and withdrawn grades stay out of unauthorized channels` |
| Grade publication: Offline grade drafts retain exact score and assessment versions | D2 | `BP-GRADE-PUBLISH-001` | `BP-BLUEPRINT-0317-R03-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0317-R03-AC-001: Grade publication: Offline grade drafts retain exact score and assessment versions` |
| Grade publication: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal | D2 | `BP-GRADE-PUBLISH-001` | `BP-BLUEPRINT-0474-R05-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0474-R05-AC-001: Grade publication: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal` |
| Grade publication: Separate deterministic grading, human review and authorized result publication | D2 | `BP-GRADE-PUBLISH-001` | `BP-BLUEPRINT-0659-R02-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0659-R02-AC-001: Grade publication: Separate deterministic grading, human review and authorized result publication` |
| Grade submission: incomplete, stale, replayed or concurrent submissions cannot skip review or expose the grade | D2 | `BP-GRADE-SUBMIT-001` | `BP-GRADE-SUBMIT-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-GRADE-SUBMIT-AC-001: Grade submission: incomplete, stale, replayed or concurrent submissions cannot skip review or expose the grade` |
| Grade submission: Grades retain separate authoring, review, publication and appeal transitions | D2 | `BP-GRADE-SUBMIT-001` | `BP-BLUEPRINT-0055-R02-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0055-R02-AC-001: Grade submission: Grades retain separate authoring, review, publication and appeal transitions` |
| Grade submission: Grade transitions preserve required review and immutable history | D2 | `BP-GRADE-SUBMIT-001` | `BP-BLUEPRINT-0177-R01-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0177-R01-AC-001: Grade submission: Grade transitions preserve required review and immutable history` |
| Grade submission: Stale academic inputs cannot commit a grade | D2 | `BP-GRADE-SUBMIT-001` | `BP-BLUEPRINT-0180-R01-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0180-R01-AC-001: Grade submission: Stale academic inputs cannot commit a grade` |
| Grade submission: Grade entry begins deliberately and preserves reviewable drafts | D2 | `BP-GRADE-SUBMIT-001` | `BP-BLUEPRINT-0184-R02-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0184-R02-AC-001: Grade submission: Grade entry begins deliberately and preserves reviewable drafts` |
| Grade submission: Offline grade drafts retain exact score and assessment versions | D2 | `BP-GRADE-SUBMIT-001` | `BP-BLUEPRINT-0317-R02-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0317-R02-AC-001: Grade submission: Offline grade drafts retain exact score and assessment versions` |
| Grade submission: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal | D2 | `BP-GRADE-SUBMIT-001` | `BP-BLUEPRINT-0474-R02-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0474-R02-AC-001: Grade submission: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal` |
| Grade withdrawal: withdrawal exposes one current state and preserves evidence across caches and reissue | D2 | `BP-GRADE-WITHDRAW-001` | `BP-GRADE-WITHDRAW-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-GRADE-WITHDRAW-AC-001: Grade withdrawal: withdrawal exposes one current state and preserves evidence across caches and reissue` |
| Grade withdrawal: Grades retain separate authoring, review, publication and appeal transitions | D2 | `BP-GRADE-WITHDRAW-001` | `BP-BLUEPRINT-0055-R07-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0055-R07-AC-001: Grade withdrawal: Grades retain separate authoring, review, publication and appeal transitions` |
| Grade withdrawal: Grade transitions preserve required review and immutable history | D2 | `BP-GRADE-WITHDRAW-001` | `BP-BLUEPRINT-0177-R06-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0177-R06-AC-001: Grade withdrawal: Grade transitions preserve required review and immutable history` |
| Grade withdrawal: Corrections reconcile projections without editing published history | D2 | `BP-GRADE-WITHDRAW-001` | `BP-BLUEPRINT-0181-R02-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0181-R02-AC-001: Grade withdrawal: Corrections reconcile projections without editing published history` |
| Grade withdrawal: Draft and withdrawn grades stay out of unauthorized channels | D2 | `BP-GRADE-WITHDRAW-001` | `BP-BLUEPRINT-0182-R02-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0182-R02-AC-001: Grade withdrawal: Draft and withdrawn grades stay out of unauthorized channels` |
| Grade withdrawal: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal | D2 | `BP-GRADE-WITHDRAW-001` | `BP-BLUEPRINT-0474-R07-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-policy-helper.spec.ts::BPA-ACADEMIC-PUBLICATION D2 BP-BLUEPRINT-0474-R07-AC-001: Grade withdrawal: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal` |
| Attendance bulk mark: the control is absent when disabled and never silently defaults present | D3 | `BP-ATTENDANCE-BULK-001` | `BP-ATTENDANCE-BULK-AC-001` | `JEST-CASE backend/src/attendance/attendance-bulk-publication.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-ATTENDANCE-BULK-AC-001: Attendance bulk mark: the control is absent when disabled and never silently defaults present` |
| Attendance bulk mark: Attendance reports state factual completeness without high-impact inference | D3 | `BP-ATTENDANCE-BULK-001` | `BP-BLUEPRINT-0186-R02-AC-001` | `JEST-CASE backend/src/attendance/attendance-bulk-publication.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0186-R02-AC-001: Attendance bulk mark: Attendance reports state factual completeness without high-impact inference` |
| Attendance bulk mark: Offline attendance preserves a complete unmarked roster intent | D3 | `BP-ATTENDANCE-BULK-001` | `BP-BLUEPRINT-0316-R02-AC-001` | `JEST-CASE backend/src/attendance/attendance-bulk-publication.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0316-R02-AC-001: Attendance bulk mark: Offline attendance preserves a complete unmarked roster intent` |
| Attendance bulk mark: Attendance interaction preserves deliberate marks, scope and aggregate commitment | D3 | `BP-ATTENDANCE-BULK-001` | `BP-BLUEPRINT-0366-R02-AC-001` | `JEST-CASE backend/src/attendance/attendance-bulk-publication.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0366-R02-AC-001: Attendance bulk mark: Attendance interaction preserves deliberate marks, scope and aggregate commitment` |
| Attendance bulk mark: Commit attendance from deliberately marked versioned rosters with explicit correction and offline conflict | D3 | `BP-ATTENDANCE-BULK-001` | `BP-BLUEPRINT-0473-R03-AC-001` | `JEST-CASE backend/src/attendance/attendance-bulk-publication.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0473-R03-AC-001: Attendance bulk mark: Commit attendance from deliberately marked versioned rosters with explicit correction and offline conflict` |
| Attendance bulk mark: Reuse attendance operation identities while preserving course-specific capture and decision criteria | D3 | `BP-ATTENDANCE-BULK-001` | `BP-BLUEPRINT-0518-R04-AC-001` | `JEST-CASE backend/src/attendance/attendance-bulk-publication.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0518-R04-AC-001: Attendance bulk mark: Reuse attendance operation identities while preserving course-specific capture and decision criteria` |
| Attendance capture: every learner starts UNMARKED and no default, scroll or gesture marks present | D3 | `BP-ATTENDANCE-CAPTURE-001` | `BP-ATTENDANCE-CAPTURE-AC-001` | `JEST-CASE backend/src/attendance/attendance-capture-publication.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-ATTENDANCE-CAPTURE-AC-001: Attendance capture: every learner starts UNMARKED and no default, scroll or gesture marks present` |
| Attendance capture: Attendance reports state factual completeness without high-impact inference | D3 | `BP-ATTENDANCE-CAPTURE-001` | `BP-BLUEPRINT-0186-R01-AC-001` | `JEST-CASE backend/src/attendance/attendance-capture-publication.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0186-R01-AC-001: Attendance capture: Attendance reports state factual completeness without high-impact inference` |
| Attendance capture: Offline attendance preserves a complete unmarked roster intent | D3 | `BP-ATTENDANCE-CAPTURE-001` | `BP-BLUEPRINT-0316-R01-AC-001` | `JEST-CASE backend/src/attendance/attendance-capture-publication.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0316-R01-AC-001: Attendance capture: Offline attendance preserves a complete unmarked roster intent` |
| Attendance capture: Attendance interaction preserves deliberate marks, scope and aggregate commitment | D3 | `BP-ATTENDANCE-CAPTURE-001` | `BP-BLUEPRINT-0366-R01-AC-001` | `JEST-CASE backend/src/attendance/attendance-capture-publication.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0366-R01-AC-001: Attendance capture: Attendance interaction preserves deliberate marks, scope and aggregate commitment` |
| Attendance capture: Commit attendance from deliberately marked versioned rosters with explicit correction and offline conflict | D3 | `BP-ATTENDANCE-CAPTURE-001` | `BP-BLUEPRINT-0473-R02-AC-001` | `JEST-CASE backend/src/attendance/attendance-capture-publication.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0473-R02-AC-001: Attendance capture: Commit attendance from deliberately marked versioned rosters with explicit correction and offline conflict` |
| Attendance capture: Reuse attendance operation identities while preserving course-specific capture and decision criteria | D3 | `BP-ATTENDANCE-CAPTURE-001` | `BP-BLUEPRINT-0518-R03-AC-001` | `JEST-CASE backend/src/attendance/attendance-capture-publication.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0518-R03-AC-001: Attendance capture: Reuse attendance operation identities while preserving course-specific capture and decision criteria` |
| Attendance capture: Commit complete authorized course rosters with bounded native offline custody and replay | D3 | `BP-ATTENDANCE-CAPTURE-001` | `BP-BLUEPRINT-0524-R01-AC-001` | `JEST-CASE backend/src/attendance/attendance-capture-publication.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0524-R01-AC-001: Attendance capture: Commit complete authorized course rosters with bounded native offline custody and replay` |
| Grade scope control: no rank, inferred ability, risk or progression appears in report, API or event output | D3 | `BP-BLUEPRINT-0183-001` | `BP-BLUEPRINT-0183-AC-001` | `JEST-CASE backend/src/grades/grades-student-report.service.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0183-AC-001: Grade scope control: no rank, inferred ability, risk or progression appears in report, API or event output` |
| Grade appeal: deadline, standing, conflict, evidence and notice are explicit and an appeal never rewrites a grade | D3 | `BP-GRADE-APPEAL-001` | `BP-GRADE-APPEAL-AC-001` | `JEST-CASE backend/src/grades/grades-workflow.controller.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-GRADE-APPEAL-AC-001: Grade appeal: deadline, standing, conflict, evidence and notice are explicit and an appeal never rewrites a grade` |
| Grade appeal: Grades retain separate authoring, review, publication and appeal transitions | D3 | `BP-GRADE-APPEAL-001` | `BP-BLUEPRINT-0055-R08-AC-001` | `JEST-CASE backend/src/grades/grades-workflow.controller.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0055-R08-AC-001: Grade appeal: Grades retain separate authoring, review, publication and appeal transitions` |
| Grade appeal: Grade transitions preserve required review and immutable history | D3 | `BP-GRADE-APPEAL-001` | `BP-BLUEPRINT-0177-R07-AC-001` | `JEST-CASE backend/src/grades/grades-workflow.controller.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0177-R07-AC-001: Grade appeal: Grade transitions preserve required review and immutable history` |
| Grade appeal: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal | D3 | `BP-GRADE-APPEAL-001` | `BP-BLUEPRINT-0474-R08-AC-001` | `JEST-CASE backend/src/grades/grades-workflow.controller.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0474-R08-AC-001: Grade appeal: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal` |
| Grade appeal: Handle accessible grade appeals through independent decisions and immutable dependent-projection supersession | D3 | `BP-GRADE-APPEAL-001` | `BP-BLUEPRINT-0592-R01-AC-001` | `JEST-CASE backend/src/grades/grades-workflow.controller.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0592-R01-AC-001: Grade appeal: Handle accessible grade appeals through independent decisions and immutable dependent-projection supersession` |
| Grade approval: self-approval, stale moderation, revoked authority and duplicates create one outcome and no publication | D3 | `BP-GRADE-APPROVE-001` | `BP-GRADE-APPROVE-AC-001` | `JEST-CASE backend/src/grades/grades-assessment-route-authorization.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-GRADE-APPROVE-AC-001: Grade approval: self-approval, stale moderation, revoked authority and duplicates create one outcome and no publication` |
| Grade approval: Grades retain separate authoring, review, publication and appeal transitions | D3 | `BP-GRADE-APPROVE-001` | `BP-BLUEPRINT-0055-R04-AC-001` | `JEST-CASE backend/src/grades/grades-assessment-route-authorization.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0055-R04-AC-001: Grade approval: Grades retain separate authoring, review, publication and appeal transitions` |
| Grade approval: Grade transitions preserve required review and immutable history | D3 | `BP-GRADE-APPROVE-001` | `BP-BLUEPRINT-0177-R03-AC-001` | `JEST-CASE backend/src/grades/grades-assessment-route-authorization.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0177-R03-AC-001: Grade approval: Grade transitions preserve required review and immutable history` |
| Grade approval: Grade approval preserves configured separation of duties | D3 | `BP-GRADE-APPROVE-001` | `BP-BLUEPRINT-0179-R01-AC-001` | `JEST-CASE backend/src/grades/grades-assessment-route-authorization.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0179-R01-AC-001: Grade approval: Grade approval preserves configured separation of duties` |
| Grade approval: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal | D3 | `BP-GRADE-APPROVE-001` | `BP-BLUEPRINT-0474-R04-AC-001` | `JEST-CASE backend/src/grades/grades-assessment-route-authorization.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0474-R04-AC-001: Grade approval: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal` |
| Grade bulk draft: unavailable unless approved; exact preview; blanks never zero; reversible | D3 | `BP-GRADE-BULK-DRAFT-001` | `BP-GRADE-BULK-DRAFT-AC-001` | `JEST-CASE backend/src/grades/grades-bulk-ownership.helper.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-GRADE-BULK-DRAFT-AC-001: Grade bulk draft: unavailable unless approved; exact preview; blanks never zero; reversible` |
| Grade correction: the prior published value stays immutable and stale or concurrent corrections follow the approval path | D3 | `BP-GRADE-CORRECT-001` | `BP-GRADE-CORRECT-AC-001` | `JEST-CASE backend/src/grades/grades-authorization-edge-cases.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-GRADE-CORRECT-AC-001: Grade correction: the prior published value stays immutable and stale or concurrent corrections follow the approval path` |
| Grade correction: Grades retain separate authoring, review, publication and appeal transitions | D3 | `BP-GRADE-CORRECT-001` | `BP-BLUEPRINT-0055-R06-AC-001` | `JEST-CASE backend/src/grades/grades-authorization-edge-cases.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0055-R06-AC-001: Grade correction: Grades retain separate authoring, review, publication and appeal transitions` |
| Grade correction: Grade transitions preserve required review and immutable history | D3 | `BP-GRADE-CORRECT-001` | `BP-BLUEPRINT-0177-R05-AC-001` | `JEST-CASE backend/src/grades/grades-authorization-edge-cases.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0177-R05-AC-001: Grade correction: Grade transitions preserve required review and immutable history` |
| Grade correction: Corrections reconcile projections without editing published history | D3 | `BP-GRADE-CORRECT-001` | `BP-BLUEPRINT-0181-R01-AC-001` | `JEST-CASE backend/src/grades/grades-authorization-edge-cases.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0181-R01-AC-001: Grade correction: Corrections reconcile projections without editing published history` |
| Grade correction: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal | D3 | `BP-GRADE-CORRECT-001` | `BP-BLUEPRINT-0474-R06-AC-001` | `JEST-CASE backend/src/grades/grades-authorization-edge-cases.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0474-R06-AC-001: Grade correction: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal` |
| Grade correction: Handle accessible grade appeals through independent decisions and immutable dependent-projection supersession | D3 | `BP-GRADE-CORRECT-001` | `BP-BLUEPRINT-0592-R02-AC-001` | `JEST-CASE backend/src/grades/grades-authorization-edge-cases.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0592-R02-AC-001: Grade correction: Handle accessible grade appeals through independent decisions and immutable dependent-projection supersession` |
| Grade correction: Retain original and corrected grade provenance in the audit chain | D3 | `BP-GRADE-CORRECT-001` | `BP-BLUEPRINT-0593-R02-AC-001` | `JEST-CASE backend/src/grades/grades-authorization-edge-cases.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0593-R02-AC-001: Grade correction: Retain original and corrected grade provenance in the audit chain` |
| Grade draft: range, wrong learner, concurrent edit, offline replay and lost response keep authored intent unpublished | D3 | `BP-GRADE-DRAFT-001` | `BP-GRADE-DRAFT-AC-001` | `JEST-CASE backend/src/grades/grades.service.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-GRADE-DRAFT-AC-001: Grade draft: range, wrong learner, concurrent edit, offline replay and lost response keep authored intent unpublished` |
| Grade draft: Grades retain separate authoring, review, publication and appeal transitions | D3 | `BP-GRADE-DRAFT-001` | `BP-BLUEPRINT-0055-R01-AC-001` | `JEST-CASE backend/src/grades/grades.service.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0055-R01-AC-001: Grade draft: Grades retain separate authoring, review, publication and appeal transitions` |
| Grade draft: Client calculations cannot become authoritative academic results | D3 | `BP-GRADE-DRAFT-001` | `BP-BLUEPRINT-0176-R01-AC-001` | `JEST-CASE backend/src/grades/grades.service.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0176-R01-AC-001: Grade draft: Client calculations cannot become authoritative academic results` |
| Grade draft: Teachers act only within current subject/cohort assignments | D3 | `BP-GRADE-DRAFT-001` | `BP-BLUEPRINT-0178-R02-AC-001` | `JEST-CASE backend/src/grades/grades.service.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0178-R02-AC-001: Grade draft: Teachers act only within current subject/cohort assignments` |
| Grade draft: Grade entry begins deliberately and preserves reviewable drafts | D3 | `BP-GRADE-DRAFT-001` | `BP-BLUEPRINT-0184-R01-AC-001` | `JEST-CASE backend/src/grades/grades.service.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0184-R01-AC-001: Grade draft: Grade entry begins deliberately and preserves reviewable drafts` |
| Grade draft: Offline grade drafts survive conflict while publication remains authoritative online | D3 | `BP-GRADE-DRAFT-001` | `BP-BLUEPRINT-0185-R01-AC-001` | `JEST-CASE backend/src/grades/grades.service.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0185-R01-AC-001: Grade draft: Offline grade drafts survive conflict while publication remains authoritative online` |
| Grade draft: Offline grade drafts retain exact score and assessment versions | D3 | `BP-GRADE-DRAFT-001` | `BP-BLUEPRINT-0317-R01-AC-001` | `JEST-CASE backend/src/grades/grades.service.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0317-R01-AC-001: Grade draft: Offline grade drafts retain exact score and assessment versions` |
| Grade draft: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal | D3 | `BP-GRADE-DRAFT-001` | `BP-BLUEPRINT-0474-R01-AC-001` | `JEST-CASE backend/src/grades/grades.service.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0474-R01-AC-001: Grade draft: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal` |
| Grade moderation: conflict, stale version, partial cohort and revision request never publish | D3 | `BP-GRADE-MODERATE-001` | `BP-GRADE-MODERATE-AC-001` | `JEST-CASE backend/src/grades/hod-department-guard.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-GRADE-MODERATE-AC-001: Grade moderation: conflict, stale version, partial cohort and revision request never publish` |
| Grade moderation: Grades retain separate authoring, review, publication and appeal transitions | D3 | `BP-GRADE-MODERATE-001` | `BP-BLUEPRINT-0055-R03-AC-001` | `JEST-CASE backend/src/grades/hod-department-guard.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0055-R03-AC-001: Grade moderation: Grades retain separate authoring, review, publication and appeal transitions` |
| Grade moderation: Grade transitions preserve required review and immutable history | D3 | `BP-GRADE-MODERATE-001` | `BP-BLUEPRINT-0177-R02-AC-001` | `JEST-CASE backend/src/grades/hod-department-guard.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0177-R02-AC-001: Grade moderation: Grade transitions preserve required review and immutable history` |
| Grade moderation: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal | D3 | `BP-GRADE-MODERATE-001` | `BP-BLUEPRINT-0474-R03-AC-001` | `JEST-CASE backend/src/grades/hod-department-guard.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0474-R03-AC-001: Grade moderation: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal` |
| Grade moderation: Separate deterministic grading, human review and authorized result publication | D3 | `BP-GRADE-MODERATE-001` | `BP-BLUEPRINT-0659-R01-AC-001` | `JEST-CASE backend/src/grades/hod-department-guard.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0659-R01-AC-001: Grade moderation: Separate deterministic grading, human review and authorized result publication` |
| Grade publication: draft, rejected, withdrawn or stale grades and failed notifications cannot leak or omit publication state | D3 | `BP-GRADE-PUBLISH-001` | `BP-GRADE-PUBLISH-AC-001` | `JEST-CASE backend/src/grades/grades-publish.helper.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-GRADE-PUBLISH-AC-001: Grade publication: draft, rejected, withdrawn or stale grades and failed notifications cannot leak or omit publication state` |
| Grade publication: Grades retain separate authoring, review, publication and appeal transitions | D3 | `BP-GRADE-PUBLISH-001` | `BP-BLUEPRINT-0055-R05-AC-001` | `JEST-CASE backend/src/grades/grades-publish.helper.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0055-R05-AC-001: Grade publication: Grades retain separate authoring, review, publication and appeal transitions` |
| Grade publication: Grade transitions preserve required review and immutable history | D3 | `BP-GRADE-PUBLISH-001` | `BP-BLUEPRINT-0177-R04-AC-001` | `JEST-CASE backend/src/grades/grades-publish.helper.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0177-R04-AC-001: Grade publication: Grade transitions preserve required review and immutable history` |
| Grade publication: Draft and withdrawn grades stay out of unauthorized channels | D3 | `BP-GRADE-PUBLISH-001` | `BP-BLUEPRINT-0182-R01-AC-001` | `JEST-CASE backend/src/grades/grades-publish.helper.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0182-R01-AC-001: Grade publication: Draft and withdrawn grades stay out of unauthorized channels` |
| Grade publication: Offline grade drafts retain exact score and assessment versions | D3 | `BP-GRADE-PUBLISH-001` | `BP-BLUEPRINT-0317-R03-AC-001` | `JEST-CASE backend/src/grades/grades-publish.helper.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0317-R03-AC-001: Grade publication: Offline grade drafts retain exact score and assessment versions` |
| Grade publication: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal | D3 | `BP-GRADE-PUBLISH-001` | `BP-BLUEPRINT-0474-R05-AC-001` | `JEST-CASE backend/src/grades/grades-publish.helper.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0474-R05-AC-001: Grade publication: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal` |
| Grade publication: Separate deterministic grading, human review and authorized result publication | D3 | `BP-GRADE-PUBLISH-001` | `BP-BLUEPRINT-0659-R02-AC-001` | `JEST-CASE backend/src/grades/grades-publish.helper.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0659-R02-AC-001: Grade publication: Separate deterministic grading, human review and authorized result publication` |
| Grade submission: incomplete, stale, replayed or concurrent submissions cannot skip review or expose the grade | D3 | `BP-GRADE-SUBMIT-001` | `BP-GRADE-SUBMIT-AC-001` | `JEST-CASE backend/src/grades/grades-assessment-context.helper.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-GRADE-SUBMIT-AC-001: Grade submission: incomplete, stale, replayed or concurrent submissions cannot skip review or expose the grade` |
| Grade submission: Grades retain separate authoring, review, publication and appeal transitions | D3 | `BP-GRADE-SUBMIT-001` | `BP-BLUEPRINT-0055-R02-AC-001` | `JEST-CASE backend/src/grades/grades-assessment-context.helper.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0055-R02-AC-001: Grade submission: Grades retain separate authoring, review, publication and appeal transitions` |
| Grade submission: Grade transitions preserve required review and immutable history | D3 | `BP-GRADE-SUBMIT-001` | `BP-BLUEPRINT-0177-R01-AC-001` | `JEST-CASE backend/src/grades/grades-assessment-context.helper.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0177-R01-AC-001: Grade submission: Grade transitions preserve required review and immutable history` |
| Grade submission: Stale academic inputs cannot commit a grade | D3 | `BP-GRADE-SUBMIT-001` | `BP-BLUEPRINT-0180-R01-AC-001` | `JEST-CASE backend/src/grades/grades-assessment-context.helper.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0180-R01-AC-001: Grade submission: Stale academic inputs cannot commit a grade` |
| Grade submission: Grade entry begins deliberately and preserves reviewable drafts | D3 | `BP-GRADE-SUBMIT-001` | `BP-BLUEPRINT-0184-R02-AC-001` | `JEST-CASE backend/src/grades/grades-assessment-context.helper.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0184-R02-AC-001: Grade submission: Grade entry begins deliberately and preserves reviewable drafts` |
| Grade submission: Offline grade drafts retain exact score and assessment versions | D3 | `BP-GRADE-SUBMIT-001` | `BP-BLUEPRINT-0317-R02-AC-001` | `JEST-CASE backend/src/grades/grades-assessment-context.helper.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0317-R02-AC-001: Grade submission: Offline grade drafts retain exact score and assessment versions` |
| Grade submission: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal | D3 | `BP-GRADE-SUBMIT-001` | `BP-BLUEPRINT-0474-R02-AC-001` | `JEST-CASE backend/src/grades/grades-assessment-context.helper.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0474-R02-AC-001: Grade submission: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal` |
| Grade withdrawal: withdrawal exposes one current state and preserves evidence across caches and reissue | D3 | `BP-GRADE-WITHDRAW-001` | `BP-GRADE-WITHDRAW-AC-001` | `JEST-CASE backend/src/grades/grades-learner-visibility.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-GRADE-WITHDRAW-AC-001: Grade withdrawal: withdrawal exposes one current state and preserves evidence across caches and reissue` |
| Grade withdrawal: Grades retain separate authoring, review, publication and appeal transitions | D3 | `BP-GRADE-WITHDRAW-001` | `BP-BLUEPRINT-0055-R07-AC-001` | `JEST-CASE backend/src/grades/grades-learner-visibility.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0055-R07-AC-001: Grade withdrawal: Grades retain separate authoring, review, publication and appeal transitions` |
| Grade withdrawal: Grade transitions preserve required review and immutable history | D3 | `BP-GRADE-WITHDRAW-001` | `BP-BLUEPRINT-0177-R06-AC-001` | `JEST-CASE backend/src/grades/grades-learner-visibility.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0177-R06-AC-001: Grade withdrawal: Grade transitions preserve required review and immutable history` |
| Grade withdrawal: Corrections reconcile projections without editing published history | D3 | `BP-GRADE-WITHDRAW-001` | `BP-BLUEPRINT-0181-R02-AC-001` | `JEST-CASE backend/src/grades/grades-learner-visibility.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0181-R02-AC-001: Grade withdrawal: Corrections reconcile projections without editing published history` |
| Grade withdrawal: Draft and withdrawn grades stay out of unauthorized channels | D3 | `BP-GRADE-WITHDRAW-001` | `BP-BLUEPRINT-0182-R02-AC-001` | `JEST-CASE backend/src/grades/grades-learner-visibility.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0182-R02-AC-001: Grade withdrawal: Draft and withdrawn grades stay out of unauthorized channels` |
| Grade withdrawal: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal | D3 | `BP-GRADE-WITHDRAW-001` | `BP-BLUEPRINT-0474-R07-AC-001` | `JEST-CASE backend/src/grades/grades-learner-visibility.spec.ts::BPA-ACADEMIC-PUBLICATION D3 BP-BLUEPRINT-0474-R07-AC-001: Grade withdrawal: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal` |
| Attendance bulk mark: the control is absent when disabled and never silently defaults present | D4 | `BP-ATTENDANCE-BULK-001` | `BP-ATTENDANCE-BULK-AC-001` | `VITEST-CASE apps/portal/src/pages/attendance/AttendanceTracker.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-ATTENDANCE-BULK-AC-001: Attendance bulk mark: the control is absent when disabled and never silently defaults present` |
| Attendance bulk mark: Attendance reports state factual completeness without high-impact inference | D4 | `BP-ATTENDANCE-BULK-001` | `BP-BLUEPRINT-0186-R02-AC-001` | `VITEST-CASE apps/portal/src/pages/attendance/AttendanceTracker.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0186-R02-AC-001: Attendance bulk mark: Attendance reports state factual completeness without high-impact inference` |
| Attendance bulk mark: Offline attendance preserves a complete unmarked roster intent | D4 | `BP-ATTENDANCE-BULK-001` | `BP-BLUEPRINT-0316-R02-AC-001` | `VITEST-CASE apps/portal/src/pages/attendance/AttendanceTracker.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0316-R02-AC-001: Attendance bulk mark: Offline attendance preserves a complete unmarked roster intent` |
| Attendance bulk mark: Attendance interaction preserves deliberate marks, scope and aggregate commitment | D4 | `BP-ATTENDANCE-BULK-001` | `BP-BLUEPRINT-0366-R02-AC-001` | `DART-CASE apps/flutter/test/features/attendance/attendance_capture_offline_test.dart::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0366-R02-AC-001: Attendance bulk mark: Attendance interaction preserves deliberate marks, scope and aggregate commitment` |
| Attendance bulk mark: Commit attendance from deliberately marked versioned rosters with explicit correction and offline conflict | D4 | `BP-ATTENDANCE-BULK-001` | `BP-BLUEPRINT-0473-R03-AC-001` | `DART-CASE apps/flutter/test/features/attendance/attendance_capture_offline_test.dart::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0473-R03-AC-001: Attendance bulk mark: Commit attendance from deliberately marked versioned rosters with explicit correction and offline conflict` |
| Attendance bulk mark: Reuse attendance operation identities while preserving course-specific capture and decision criteria | D4 | `BP-ATTENDANCE-BULK-001` | `BP-BLUEPRINT-0518-R04-AC-001` | `VITEST-CASE apps/portal/src/pages/attendance/AttendanceTracker.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0518-R04-AC-001: Attendance bulk mark: Reuse attendance operation identities while preserving course-specific capture and decision criteria` |
| Attendance capture: every learner starts UNMARKED and no default, scroll or gesture marks present | D4 | `BP-ATTENDANCE-CAPTURE-001` | `BP-ATTENDANCE-CAPTURE-AC-001` | `VITEST-CASE apps/portal/src/pages/attendance/AttendanceTracker.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-ATTENDANCE-CAPTURE-AC-001: Attendance capture: every learner starts UNMARKED and no default, scroll or gesture marks present` |
| Attendance capture: Attendance reports state factual completeness without high-impact inference | D4 | `BP-ATTENDANCE-CAPTURE-001` | `BP-BLUEPRINT-0186-R01-AC-001` | `VITEST-CASE apps/portal/src/pages/attendance/AttendanceTracker.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0186-R01-AC-001: Attendance capture: Attendance reports state factual completeness without high-impact inference` |
| Attendance capture: Offline attendance preserves a complete unmarked roster intent | D4 | `BP-ATTENDANCE-CAPTURE-001` | `BP-BLUEPRINT-0316-R01-AC-001` | `VITEST-CASE apps/portal/src/pages/attendance/AttendanceTracker.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0316-R01-AC-001: Attendance capture: Offline attendance preserves a complete unmarked roster intent` |
| Attendance capture: Attendance interaction preserves deliberate marks, scope and aggregate commitment | D4 | `BP-ATTENDANCE-CAPTURE-001` | `BP-BLUEPRINT-0366-R01-AC-001` | `DART-CASE apps/flutter/test/features/attendance/attendance_capture_offline_test.dart::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0366-R01-AC-001: Attendance capture: Attendance interaction preserves deliberate marks, scope and aggregate commitment` |
| Attendance capture: Commit attendance from deliberately marked versioned rosters with explicit correction and offline conflict | D4 | `BP-ATTENDANCE-CAPTURE-001` | `BP-BLUEPRINT-0473-R02-AC-001` | `DART-CASE apps/flutter/test/features/attendance/attendance_capture_offline_test.dart::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0473-R02-AC-001: Attendance capture: Commit attendance from deliberately marked versioned rosters with explicit correction and offline conflict` |
| Attendance capture: Reuse attendance operation identities while preserving course-specific capture and decision criteria | D4 | `BP-ATTENDANCE-CAPTURE-001` | `BP-BLUEPRINT-0518-R03-AC-001` | `VITEST-CASE apps/portal/src/pages/attendance/AttendanceTracker.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0518-R03-AC-001: Attendance capture: Reuse attendance operation identities while preserving course-specific capture and decision criteria` |
| Attendance capture: Commit complete authorized course rosters with bounded native offline custody and replay | D4 | `BP-ATTENDANCE-CAPTURE-001` | `BP-BLUEPRINT-0524-R01-AC-001` | `DART-CASE apps/flutter/test/features/attendance/attendance_capture_offline_test.dart::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0524-R01-AC-001: Attendance capture: Commit complete authorized course rosters with bounded native offline custody and replay` |
| Grade scope control: no rank, inferred ability, risk or progression appears in report, API or event output | D4 | `BP-BLUEPRINT-0183-001` | `BP-BLUEPRINT-0183-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/ReportCardGenerator.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0183-AC-001: Grade scope control: no rank, inferred ability, risk or progression appears in report, API or event output` |
| Grade appeal: deadline, standing, conflict, evidence and notice are explicit and an appeal never rewrites a grade | D4 | `BP-GRADE-APPEAL-001` | `BP-GRADE-APPEAL-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/AssessmentDetail.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-GRADE-APPEAL-AC-001: Grade appeal: deadline, standing, conflict, evidence and notice are explicit and an appeal never rewrites a grade` |
| Grade appeal: Grades retain separate authoring, review, publication and appeal transitions | D4 | `BP-GRADE-APPEAL-001` | `BP-BLUEPRINT-0055-R08-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/AssessmentDetail.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0055-R08-AC-001: Grade appeal: Grades retain separate authoring, review, publication and appeal transitions` |
| Grade appeal: Grade transitions preserve required review and immutable history | D4 | `BP-GRADE-APPEAL-001` | `BP-BLUEPRINT-0177-R07-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/AssessmentDetail.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0177-R07-AC-001: Grade appeal: Grade transitions preserve required review and immutable history` |
| Grade appeal: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal | D4 | `BP-GRADE-APPEAL-001` | `BP-BLUEPRINT-0474-R08-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/AssessmentDetail.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0474-R08-AC-001: Grade appeal: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal` |
| Grade appeal: Handle accessible grade appeals through independent decisions and immutable dependent-projection supersession | D4 | `BP-GRADE-APPEAL-001` | `BP-BLUEPRINT-0592-R01-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/AssessmentDetail.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0592-R01-AC-001: Grade appeal: Handle accessible grade appeals through independent decisions and immutable dependent-projection supersession` |
| Grade approval: self-approval, stale moderation, revoked authority and duplicates create one outcome and no publication | D4 | `BP-GRADE-APPROVE-001` | `BP-GRADE-APPROVE-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/AssessmentDetail.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-GRADE-APPROVE-AC-001: Grade approval: self-approval, stale moderation, revoked authority and duplicates create one outcome and no publication` |
| Grade approval: Grades retain separate authoring, review, publication and appeal transitions | D4 | `BP-GRADE-APPROVE-001` | `BP-BLUEPRINT-0055-R04-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/AssessmentDetail.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0055-R04-AC-001: Grade approval: Grades retain separate authoring, review, publication and appeal transitions` |
| Grade approval: Grade transitions preserve required review and immutable history | D4 | `BP-GRADE-APPROVE-001` | `BP-BLUEPRINT-0177-R03-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/AssessmentDetail.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0177-R03-AC-001: Grade approval: Grade transitions preserve required review and immutable history` |
| Grade approval: Grade approval preserves configured separation of duties | D4 | `BP-GRADE-APPROVE-001` | `BP-BLUEPRINT-0179-R01-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/AssessmentDetail.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0179-R01-AC-001: Grade approval: Grade approval preserves configured separation of duties` |
| Grade approval: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal | D4 | `BP-GRADE-APPROVE-001` | `BP-BLUEPRINT-0474-R04-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/AssessmentDetail.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0474-R04-AC-001: Grade approval: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal` |
| Grade bulk draft: unavailable unless approved; exact preview; blanks never zero; reversible | D4 | `BP-GRADE-BULK-DRAFT-001` | `BP-GRADE-BULK-DRAFT-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/GradeEntry.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-GRADE-BULK-DRAFT-AC-001: Grade bulk draft: unavailable unless approved; exact preview; blanks never zero; reversible` |
| Grade correction: the prior published value stays immutable and stale or concurrent corrections follow the approval path | D4 | `BP-GRADE-CORRECT-001` | `BP-GRADE-CORRECT-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/GradesManager.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-GRADE-CORRECT-AC-001: Grade correction: the prior published value stays immutable and stale or concurrent corrections follow the approval path` |
| Grade correction: Grades retain separate authoring, review, publication and appeal transitions | D4 | `BP-GRADE-CORRECT-001` | `BP-BLUEPRINT-0055-R06-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/GradesManager.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0055-R06-AC-001: Grade correction: Grades retain separate authoring, review, publication and appeal transitions` |
| Grade correction: Grade transitions preserve required review and immutable history | D4 | `BP-GRADE-CORRECT-001` | `BP-BLUEPRINT-0177-R05-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/GradesManager.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0177-R05-AC-001: Grade correction: Grade transitions preserve required review and immutable history` |
| Grade correction: Corrections reconcile projections without editing published history | D4 | `BP-GRADE-CORRECT-001` | `BP-BLUEPRINT-0181-R01-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/GradesManager.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0181-R01-AC-001: Grade correction: Corrections reconcile projections without editing published history` |
| Grade correction: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal | D4 | `BP-GRADE-CORRECT-001` | `BP-BLUEPRINT-0474-R06-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/GradesManager.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0474-R06-AC-001: Grade correction: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal` |
| Grade correction: Handle accessible grade appeals through independent decisions and immutable dependent-projection supersession | D4 | `BP-GRADE-CORRECT-001` | `BP-BLUEPRINT-0592-R02-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/GradesManager.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0592-R02-AC-001: Grade correction: Handle accessible grade appeals through independent decisions and immutable dependent-projection supersession` |
| Grade correction: Retain original and corrected grade provenance in the audit chain | D4 | `BP-GRADE-CORRECT-001` | `BP-BLUEPRINT-0593-R02-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/GradesManager.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0593-R02-AC-001: Grade correction: Retain original and corrected grade provenance in the audit chain` |
| Grade draft: range, wrong learner, concurrent edit, offline replay and lost response keep authored intent unpublished | D4 | `BP-GRADE-DRAFT-001` | `BP-GRADE-DRAFT-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/GradeEntry.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-GRADE-DRAFT-AC-001: Grade draft: range, wrong learner, concurrent edit, offline replay and lost response keep authored intent unpublished` |
| Grade draft: Grades retain separate authoring, review, publication and appeal transitions | D4 | `BP-GRADE-DRAFT-001` | `BP-BLUEPRINT-0055-R01-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/GradeEntry.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0055-R01-AC-001: Grade draft: Grades retain separate authoring, review, publication and appeal transitions` |
| Grade draft: Client calculations cannot become authoritative academic results | D4 | `BP-GRADE-DRAFT-001` | `BP-BLUEPRINT-0176-R01-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/GradeEntry.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0176-R01-AC-001: Grade draft: Client calculations cannot become authoritative academic results` |
| Grade draft: Teachers act only within current subject/cohort assignments | D4 | `BP-GRADE-DRAFT-001` | `BP-BLUEPRINT-0178-R02-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/GradeEntry.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0178-R02-AC-001: Grade draft: Teachers act only within current subject/cohort assignments` |
| Grade draft: Grade entry begins deliberately and preserves reviewable drafts | D4 | `BP-GRADE-DRAFT-001` | `BP-BLUEPRINT-0184-R01-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/GradeEntry.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0184-R01-AC-001: Grade draft: Grade entry begins deliberately and preserves reviewable drafts` |
| Grade draft: Offline grade drafts survive conflict while publication remains authoritative online | D4 | `BP-GRADE-DRAFT-001` | `BP-BLUEPRINT-0185-R01-AC-001` | `DART-CASE apps/flutter/test/features/grades/grade_entry_offline_test.dart::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0185-R01-AC-001: Grade draft: Offline grade drafts survive conflict while publication remains authoritative online` |
| Grade draft: Offline grade drafts retain exact score and assessment versions | D4 | `BP-GRADE-DRAFT-001` | `BP-BLUEPRINT-0317-R01-AC-001` | `DART-CASE apps/flutter/test/features/grades/grade_entry_offline_test.dart::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0317-R01-AC-001: Grade draft: Offline grade drafts retain exact score and assessment versions` |
| Grade draft: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal | D4 | `BP-GRADE-DRAFT-001` | `BP-BLUEPRINT-0474-R01-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/GradeEntry.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0474-R01-AC-001: Grade draft: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal` |
| Grade moderation: conflict, stale version, partial cohort and revision request never publish | D4 | `BP-GRADE-MODERATE-001` | `BP-GRADE-MODERATE-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/AssessmentDetail.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-GRADE-MODERATE-AC-001: Grade moderation: conflict, stale version, partial cohort and revision request never publish` |
| Grade moderation: Grades retain separate authoring, review, publication and appeal transitions | D4 | `BP-GRADE-MODERATE-001` | `BP-BLUEPRINT-0055-R03-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/AssessmentDetail.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0055-R03-AC-001: Grade moderation: Grades retain separate authoring, review, publication and appeal transitions` |
| Grade moderation: Grade transitions preserve required review and immutable history | D4 | `BP-GRADE-MODERATE-001` | `BP-BLUEPRINT-0177-R02-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/AssessmentDetail.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0177-R02-AC-001: Grade moderation: Grade transitions preserve required review and immutable history` |
| Grade moderation: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal | D4 | `BP-GRADE-MODERATE-001` | `BP-BLUEPRINT-0474-R03-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/AssessmentDetail.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0474-R03-AC-001: Grade moderation: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal` |
| Grade moderation: Separate deterministic grading, human review and authorized result publication | D4 | `BP-GRADE-MODERATE-001` | `BP-BLUEPRINT-0659-R01-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/AssessmentDetail.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0659-R01-AC-001: Grade moderation: Separate deterministic grading, human review and authorized result publication` |
| Grade publication: draft, rejected, withdrawn or stale grades and failed notifications cannot leak or omit publication state | D4 | `BP-GRADE-PUBLISH-001` | `BP-GRADE-PUBLISH-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/AssessmentDetail.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-GRADE-PUBLISH-AC-001: Grade publication: draft, rejected, withdrawn or stale grades and failed notifications cannot leak or omit publication state` |
| Grade publication: Grades retain separate authoring, review, publication and appeal transitions | D4 | `BP-GRADE-PUBLISH-001` | `BP-BLUEPRINT-0055-R05-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/AssessmentDetail.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0055-R05-AC-001: Grade publication: Grades retain separate authoring, review, publication and appeal transitions` |
| Grade publication: Grade transitions preserve required review and immutable history | D4 | `BP-GRADE-PUBLISH-001` | `BP-BLUEPRINT-0177-R04-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/AssessmentDetail.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0177-R04-AC-001: Grade publication: Grade transitions preserve required review and immutable history` |
| Grade publication: Draft and withdrawn grades stay out of unauthorized channels | D4 | `BP-GRADE-PUBLISH-001` | `BP-BLUEPRINT-0182-R01-AC-001` | `PLAYWRIGHT-CASE apps/portal/e2e/grades-unpublished-canary.spec.ts::chromium::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0182-R01-AC-001: Grade publication: Draft and withdrawn grades stay out of unauthorized channels` |
| Grade publication: Offline grade drafts retain exact score and assessment versions | D4 | `BP-GRADE-PUBLISH-001` | `BP-BLUEPRINT-0317-R03-AC-001` | `DART-CASE apps/flutter/test/features/grades/grade_entry_offline_test.dart::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0317-R03-AC-001: Grade publication: Offline grade drafts retain exact score and assessment versions` |
| Grade publication: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal | D4 | `BP-GRADE-PUBLISH-001` | `BP-BLUEPRINT-0474-R05-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/AssessmentDetail.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0474-R05-AC-001: Grade publication: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal` |
| Grade publication: Separate deterministic grading, human review and authorized result publication | D4 | `BP-GRADE-PUBLISH-001` | `BP-BLUEPRINT-0659-R02-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/AssessmentDetail.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0659-R02-AC-001: Grade publication: Separate deterministic grading, human review and authorized result publication` |
| Grade submission: incomplete, stale, replayed or concurrent submissions cannot skip review or expose the grade | D4 | `BP-GRADE-SUBMIT-001` | `BP-GRADE-SUBMIT-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/GradeEntry.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-GRADE-SUBMIT-AC-001: Grade submission: incomplete, stale, replayed or concurrent submissions cannot skip review or expose the grade` |
| Grade submission: Grades retain separate authoring, review, publication and appeal transitions | D4 | `BP-GRADE-SUBMIT-001` | `BP-BLUEPRINT-0055-R02-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/GradeEntry.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0055-R02-AC-001: Grade submission: Grades retain separate authoring, review, publication and appeal transitions` |
| Grade submission: Grade transitions preserve required review and immutable history | D4 | `BP-GRADE-SUBMIT-001` | `BP-BLUEPRINT-0177-R01-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/GradeEntry.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0177-R01-AC-001: Grade submission: Grade transitions preserve required review and immutable history` |
| Grade submission: Stale academic inputs cannot commit a grade | D4 | `BP-GRADE-SUBMIT-001` | `BP-BLUEPRINT-0180-R01-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/GradeEntry.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0180-R01-AC-001: Grade submission: Stale academic inputs cannot commit a grade` |
| Grade submission: Grade entry begins deliberately and preserves reviewable drafts | D4 | `BP-GRADE-SUBMIT-001` | `BP-BLUEPRINT-0184-R02-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/GradeEntry.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0184-R02-AC-001: Grade submission: Grade entry begins deliberately and preserves reviewable drafts` |
| Grade submission: Offline grade drafts retain exact score and assessment versions | D4 | `BP-GRADE-SUBMIT-001` | `BP-BLUEPRINT-0317-R02-AC-001` | `DART-CASE apps/flutter/test/features/grades/grade_entry_offline_test.dart::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0317-R02-AC-001: Grade submission: Offline grade drafts retain exact score and assessment versions` |
| Grade submission: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal | D4 | `BP-GRADE-SUBMIT-001` | `BP-BLUEPRINT-0474-R02-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/GradeEntry.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0474-R02-AC-001: Grade submission: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal` |
| Grade withdrawal: withdrawal exposes one current state and preserves evidence across caches and reissue | D4 | `BP-GRADE-WITHDRAW-001` | `BP-GRADE-WITHDRAW-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/GradesManager.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-GRADE-WITHDRAW-AC-001: Grade withdrawal: withdrawal exposes one current state and preserves evidence across caches and reissue` |
| Grade withdrawal: Grades retain separate authoring, review, publication and appeal transitions | D4 | `BP-GRADE-WITHDRAW-001` | `BP-BLUEPRINT-0055-R07-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/GradesManager.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0055-R07-AC-001: Grade withdrawal: Grades retain separate authoring, review, publication and appeal transitions` |
| Grade withdrawal: Grade transitions preserve required review and immutable history | D4 | `BP-GRADE-WITHDRAW-001` | `BP-BLUEPRINT-0177-R06-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/GradesManager.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0177-R06-AC-001: Grade withdrawal: Grade transitions preserve required review and immutable history` |
| Grade withdrawal: Corrections reconcile projections without editing published history | D4 | `BP-GRADE-WITHDRAW-001` | `BP-BLUEPRINT-0181-R02-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/GradesManager.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0181-R02-AC-001: Grade withdrawal: Corrections reconcile projections without editing published history` |
| Grade withdrawal: Draft and withdrawn grades stay out of unauthorized channels | D4 | `BP-GRADE-WITHDRAW-001` | `BP-BLUEPRINT-0182-R02-AC-001` | `PLAYWRIGHT-CASE apps/portal/e2e/grades-unpublished-canary.spec.ts::chromium::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0182-R02-AC-001: Grade withdrawal: Draft and withdrawn grades stay out of unauthorized channels` |
| Grade withdrawal: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal | D4 | `BP-GRADE-WITHDRAW-001` | `BP-BLUEPRINT-0474-R07-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/GradesManager.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0474-R07-AC-001: Grade withdrawal: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal` |
| Attendance bulk mark: the control is absent when disabled and never silently defaults present | D5 | `BP-ATTENDANCE-BULK-001` | `BP-ATTENDANCE-BULK-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-ATTENDANCE-BULK-AC-001: Attendance bulk mark: the control is absent when disabled and never silently defaults present` |
| Attendance bulk mark: Attendance reports state factual completeness without high-impact inference | D5 | `BP-ATTENDANCE-BULK-001` | `BP-BLUEPRINT-0186-R02-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0186-R02-AC-001: Attendance bulk mark: Attendance reports state factual completeness without high-impact inference` |
| Attendance bulk mark: Offline attendance preserves a complete unmarked roster intent | D5 | `BP-ATTENDANCE-BULK-001` | `BP-BLUEPRINT-0316-R02-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0316-R02-AC-001: Attendance bulk mark: Offline attendance preserves a complete unmarked roster intent` |
| Attendance bulk mark: Attendance interaction preserves deliberate marks, scope and aggregate commitment | D5 | `BP-ATTENDANCE-BULK-001` | `BP-BLUEPRINT-0366-R02-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0366-R02-AC-001: Attendance bulk mark: Attendance interaction preserves deliberate marks, scope and aggregate commitment` |
| Attendance bulk mark: Commit attendance from deliberately marked versioned rosters with explicit correction and offline conflict | D5 | `BP-ATTENDANCE-BULK-001` | `BP-BLUEPRINT-0473-R03-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0473-R03-AC-001: Attendance bulk mark: Commit attendance from deliberately marked versioned rosters with explicit correction and offline conflict` |
| Attendance bulk mark: Reuse attendance operation identities while preserving course-specific capture and decision criteria | D5 | `BP-ATTENDANCE-BULK-001` | `BP-BLUEPRINT-0518-R04-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0518-R04-AC-001: Attendance bulk mark: Reuse attendance operation identities while preserving course-specific capture and decision criteria` |
| Attendance capture: every learner starts UNMARKED and no default, scroll or gesture marks present | D5 | `BP-ATTENDANCE-CAPTURE-001` | `BP-ATTENDANCE-CAPTURE-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-ATTENDANCE-CAPTURE-AC-001: Attendance capture: every learner starts UNMARKED and no default, scroll or gesture marks present` |
| Attendance capture: Attendance reports state factual completeness without high-impact inference | D5 | `BP-ATTENDANCE-CAPTURE-001` | `BP-BLUEPRINT-0186-R01-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0186-R01-AC-001: Attendance capture: Attendance reports state factual completeness without high-impact inference` |
| Attendance capture: Offline attendance preserves a complete unmarked roster intent | D5 | `BP-ATTENDANCE-CAPTURE-001` | `BP-BLUEPRINT-0316-R01-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0316-R01-AC-001: Attendance capture: Offline attendance preserves a complete unmarked roster intent` |
| Attendance capture: Attendance interaction preserves deliberate marks, scope and aggregate commitment | D5 | `BP-ATTENDANCE-CAPTURE-001` | `BP-BLUEPRINT-0366-R01-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0366-R01-AC-001: Attendance capture: Attendance interaction preserves deliberate marks, scope and aggregate commitment` |
| Attendance capture: Commit attendance from deliberately marked versioned rosters with explicit correction and offline conflict | D5 | `BP-ATTENDANCE-CAPTURE-001` | `BP-BLUEPRINT-0473-R02-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0473-R02-AC-001: Attendance capture: Commit attendance from deliberately marked versioned rosters with explicit correction and offline conflict` |
| Attendance capture: Reuse attendance operation identities while preserving course-specific capture and decision criteria | D5 | `BP-ATTENDANCE-CAPTURE-001` | `BP-BLUEPRINT-0518-R03-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0518-R03-AC-001: Attendance capture: Reuse attendance operation identities while preserving course-specific capture and decision criteria` |
| Attendance capture: Commit complete authorized course rosters with bounded native offline custody and replay | D5 | `BP-ATTENDANCE-CAPTURE-001` | `BP-BLUEPRINT-0524-R01-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0524-R01-AC-001: Attendance capture: Commit complete authorized course rosters with bounded native offline custody and replay` |
| Grade scope control: no rank, inferred ability, risk or progression appears in report, API or event output | D5 | `BP-BLUEPRINT-0183-001` | `BP-BLUEPRINT-0183-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0183-AC-001: Grade scope control: no rank, inferred ability, risk or progression appears in report, API or event output` |
| Grade appeal: deadline, standing, conflict, evidence and notice are explicit and an appeal never rewrites a grade | D5 | `BP-GRADE-APPEAL-001` | `BP-GRADE-APPEAL-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-GRADE-APPEAL-AC-001: Grade appeal: deadline, standing, conflict, evidence and notice are explicit and an appeal never rewrites a grade` |
| Grade appeal: Grades retain separate authoring, review, publication and appeal transitions | D5 | `BP-GRADE-APPEAL-001` | `BP-BLUEPRINT-0055-R08-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0055-R08-AC-001: Grade appeal: Grades retain separate authoring, review, publication and appeal transitions` |
| Grade appeal: Grade transitions preserve required review and immutable history | D5 | `BP-GRADE-APPEAL-001` | `BP-BLUEPRINT-0177-R07-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0177-R07-AC-001: Grade appeal: Grade transitions preserve required review and immutable history` |
| Grade appeal: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal | D5 | `BP-GRADE-APPEAL-001` | `BP-BLUEPRINT-0474-R08-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0474-R08-AC-001: Grade appeal: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal` |
| Grade appeal: Handle accessible grade appeals through independent decisions and immutable dependent-projection supersession | D5 | `BP-GRADE-APPEAL-001` | `BP-BLUEPRINT-0592-R01-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0592-R01-AC-001: Grade appeal: Handle accessible grade appeals through independent decisions and immutable dependent-projection supersession` |
| Grade approval: self-approval, stale moderation, revoked authority and duplicates create one outcome and no publication | D5 | `BP-GRADE-APPROVE-001` | `BP-GRADE-APPROVE-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-GRADE-APPROVE-AC-001: Grade approval: self-approval, stale moderation, revoked authority and duplicates create one outcome and no publication` |
| Grade approval: Grades retain separate authoring, review, publication and appeal transitions | D5 | `BP-GRADE-APPROVE-001` | `BP-BLUEPRINT-0055-R04-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0055-R04-AC-001: Grade approval: Grades retain separate authoring, review, publication and appeal transitions` |
| Grade approval: Grade transitions preserve required review and immutable history | D5 | `BP-GRADE-APPROVE-001` | `BP-BLUEPRINT-0177-R03-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0177-R03-AC-001: Grade approval: Grade transitions preserve required review and immutable history` |
| Grade approval: Grade approval preserves configured separation of duties | D5 | `BP-GRADE-APPROVE-001` | `BP-BLUEPRINT-0179-R01-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0179-R01-AC-001: Grade approval: Grade approval preserves configured separation of duties` |
| Grade approval: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal | D5 | `BP-GRADE-APPROVE-001` | `BP-BLUEPRINT-0474-R04-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0474-R04-AC-001: Grade approval: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal` |
| Grade bulk draft: unavailable unless approved; exact preview; blanks never zero; reversible | D5 | `BP-GRADE-BULK-DRAFT-001` | `BP-GRADE-BULK-DRAFT-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-GRADE-BULK-DRAFT-AC-001: Grade bulk draft: unavailable unless approved; exact preview; blanks never zero; reversible` |
| Grade correction: the prior published value stays immutable and stale or concurrent corrections follow the approval path | D5 | `BP-GRADE-CORRECT-001` | `BP-GRADE-CORRECT-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-GRADE-CORRECT-AC-001: Grade correction: the prior published value stays immutable and stale or concurrent corrections follow the approval path` |
| Grade correction: Grades retain separate authoring, review, publication and appeal transitions | D5 | `BP-GRADE-CORRECT-001` | `BP-BLUEPRINT-0055-R06-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0055-R06-AC-001: Grade correction: Grades retain separate authoring, review, publication and appeal transitions` |
| Grade correction: Grade transitions preserve required review and immutable history | D5 | `BP-GRADE-CORRECT-001` | `BP-BLUEPRINT-0177-R05-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0177-R05-AC-001: Grade correction: Grade transitions preserve required review and immutable history` |
| Grade correction: Corrections reconcile projections without editing published history | D5 | `BP-GRADE-CORRECT-001` | `BP-BLUEPRINT-0181-R01-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0181-R01-AC-001: Grade correction: Corrections reconcile projections without editing published history` |
| Grade correction: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal | D5 | `BP-GRADE-CORRECT-001` | `BP-BLUEPRINT-0474-R06-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0474-R06-AC-001: Grade correction: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal` |
| Grade correction: Handle accessible grade appeals through independent decisions and immutable dependent-projection supersession | D5 | `BP-GRADE-CORRECT-001` | `BP-BLUEPRINT-0592-R02-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0592-R02-AC-001: Grade correction: Handle accessible grade appeals through independent decisions and immutable dependent-projection supersession` |
| Grade correction: Retain original and corrected grade provenance in the audit chain | D5 | `BP-GRADE-CORRECT-001` | `BP-BLUEPRINT-0593-R02-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0593-R02-AC-001: Grade correction: Retain original and corrected grade provenance in the audit chain` |
| Grade draft: range, wrong learner, concurrent edit, offline replay and lost response keep authored intent unpublished | D5 | `BP-GRADE-DRAFT-001` | `BP-GRADE-DRAFT-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-GRADE-DRAFT-AC-001: Grade draft: range, wrong learner, concurrent edit, offline replay and lost response keep authored intent unpublished` |
| Grade draft: Grades retain separate authoring, review, publication and appeal transitions | D5 | `BP-GRADE-DRAFT-001` | `BP-BLUEPRINT-0055-R01-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0055-R01-AC-001: Grade draft: Grades retain separate authoring, review, publication and appeal transitions` |
| Grade draft: Client calculations cannot become authoritative academic results | D5 | `BP-GRADE-DRAFT-001` | `BP-BLUEPRINT-0176-R01-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0176-R01-AC-001: Grade draft: Client calculations cannot become authoritative academic results` |
| Grade draft: Teachers act only within current subject/cohort assignments | D5 | `BP-GRADE-DRAFT-001` | `BP-BLUEPRINT-0178-R02-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0178-R02-AC-001: Grade draft: Teachers act only within current subject/cohort assignments` |
| Grade draft: Grade entry begins deliberately and preserves reviewable drafts | D5 | `BP-GRADE-DRAFT-001` | `BP-BLUEPRINT-0184-R01-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0184-R01-AC-001: Grade draft: Grade entry begins deliberately and preserves reviewable drafts` |
| Grade draft: Offline grade drafts survive conflict while publication remains authoritative online | D5 | `BP-GRADE-DRAFT-001` | `BP-BLUEPRINT-0185-R01-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0185-R01-AC-001: Grade draft: Offline grade drafts survive conflict while publication remains authoritative online` |
| Grade draft: Offline grade drafts retain exact score and assessment versions | D5 | `BP-GRADE-DRAFT-001` | `BP-BLUEPRINT-0317-R01-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0317-R01-AC-001: Grade draft: Offline grade drafts retain exact score and assessment versions` |
| Grade draft: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal | D5 | `BP-GRADE-DRAFT-001` | `BP-BLUEPRINT-0474-R01-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0474-R01-AC-001: Grade draft: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal` |
| Grade moderation: conflict, stale version, partial cohort and revision request never publish | D5 | `BP-GRADE-MODERATE-001` | `BP-GRADE-MODERATE-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-GRADE-MODERATE-AC-001: Grade moderation: conflict, stale version, partial cohort and revision request never publish` |
| Grade moderation: Grades retain separate authoring, review, publication and appeal transitions | D5 | `BP-GRADE-MODERATE-001` | `BP-BLUEPRINT-0055-R03-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0055-R03-AC-001: Grade moderation: Grades retain separate authoring, review, publication and appeal transitions` |
| Grade moderation: Grade transitions preserve required review and immutable history | D5 | `BP-GRADE-MODERATE-001` | `BP-BLUEPRINT-0177-R02-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0177-R02-AC-001: Grade moderation: Grade transitions preserve required review and immutable history` |
| Grade moderation: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal | D5 | `BP-GRADE-MODERATE-001` | `BP-BLUEPRINT-0474-R03-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0474-R03-AC-001: Grade moderation: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal` |
| Grade moderation: Separate deterministic grading, human review and authorized result publication | D5 | `BP-GRADE-MODERATE-001` | `BP-BLUEPRINT-0659-R01-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0659-R01-AC-001: Grade moderation: Separate deterministic grading, human review and authorized result publication` |
| Grade publication: draft, rejected, withdrawn or stale grades and failed notifications cannot leak or omit publication state | D5 | `BP-GRADE-PUBLISH-001` | `BP-GRADE-PUBLISH-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-GRADE-PUBLISH-AC-001: Grade publication: draft, rejected, withdrawn or stale grades and failed notifications cannot leak or omit publication state` |
| Grade publication: Grades retain separate authoring, review, publication and appeal transitions | D5 | `BP-GRADE-PUBLISH-001` | `BP-BLUEPRINT-0055-R05-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0055-R05-AC-001: Grade publication: Grades retain separate authoring, review, publication and appeal transitions` |
| Grade publication: Grade transitions preserve required review and immutable history | D5 | `BP-GRADE-PUBLISH-001` | `BP-BLUEPRINT-0177-R04-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0177-R04-AC-001: Grade publication: Grade transitions preserve required review and immutable history` |
| Grade publication: Draft and withdrawn grades stay out of unauthorized channels | D5 | `BP-GRADE-PUBLISH-001` | `BP-BLUEPRINT-0182-R01-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0182-R01-AC-001: Grade publication: Draft and withdrawn grades stay out of unauthorized channels` |
| Grade publication: Offline grade drafts retain exact score and assessment versions | D5 | `BP-GRADE-PUBLISH-001` | `BP-BLUEPRINT-0317-R03-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0317-R03-AC-001: Grade publication: Offline grade drafts retain exact score and assessment versions` |
| Grade publication: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal | D5 | `BP-GRADE-PUBLISH-001` | `BP-BLUEPRINT-0474-R05-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0474-R05-AC-001: Grade publication: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal` |
| Grade publication: Separate deterministic grading, human review and authorized result publication | D5 | `BP-GRADE-PUBLISH-001` | `BP-BLUEPRINT-0659-R02-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0659-R02-AC-001: Grade publication: Separate deterministic grading, human review and authorized result publication` |
| Grade submission: incomplete, stale, replayed or concurrent submissions cannot skip review or expose the grade | D5 | `BP-GRADE-SUBMIT-001` | `BP-GRADE-SUBMIT-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-GRADE-SUBMIT-AC-001: Grade submission: incomplete, stale, replayed or concurrent submissions cannot skip review or expose the grade` |
| Grade submission: Grades retain separate authoring, review, publication and appeal transitions | D5 | `BP-GRADE-SUBMIT-001` | `BP-BLUEPRINT-0055-R02-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0055-R02-AC-001: Grade submission: Grades retain separate authoring, review, publication and appeal transitions` |
| Grade submission: Grade transitions preserve required review and immutable history | D5 | `BP-GRADE-SUBMIT-001` | `BP-BLUEPRINT-0177-R01-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0177-R01-AC-001: Grade submission: Grade transitions preserve required review and immutable history` |
| Grade submission: Stale academic inputs cannot commit a grade | D5 | `BP-GRADE-SUBMIT-001` | `BP-BLUEPRINT-0180-R01-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0180-R01-AC-001: Grade submission: Stale academic inputs cannot commit a grade` |
| Grade submission: Grade entry begins deliberately and preserves reviewable drafts | D5 | `BP-GRADE-SUBMIT-001` | `BP-BLUEPRINT-0184-R02-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0184-R02-AC-001: Grade submission: Grade entry begins deliberately and preserves reviewable drafts` |
| Grade submission: Offline grade drafts retain exact score and assessment versions | D5 | `BP-GRADE-SUBMIT-001` | `BP-BLUEPRINT-0317-R02-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0317-R02-AC-001: Grade submission: Offline grade drafts retain exact score and assessment versions` |
| Grade submission: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal | D5 | `BP-GRADE-SUBMIT-001` | `BP-BLUEPRINT-0474-R02-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0474-R02-AC-001: Grade submission: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal` |
| Grade withdrawal: withdrawal exposes one current state and preserves evidence across caches and reissue | D5 | `BP-GRADE-WITHDRAW-001` | `BP-GRADE-WITHDRAW-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-GRADE-WITHDRAW-AC-001: Grade withdrawal: withdrawal exposes one current state and preserves evidence across caches and reissue` |
| Grade withdrawal: Grades retain separate authoring, review, publication and appeal transitions | D5 | `BP-GRADE-WITHDRAW-001` | `BP-BLUEPRINT-0055-R07-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0055-R07-AC-001: Grade withdrawal: Grades retain separate authoring, review, publication and appeal transitions` |
| Grade withdrawal: Grade transitions preserve required review and immutable history | D5 | `BP-GRADE-WITHDRAW-001` | `BP-BLUEPRINT-0177-R06-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0177-R06-AC-001: Grade withdrawal: Grade transitions preserve required review and immutable history` |
| Grade withdrawal: Corrections reconcile projections without editing published history | D5 | `BP-GRADE-WITHDRAW-001` | `BP-BLUEPRINT-0181-R02-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0181-R02-AC-001: Grade withdrawal: Corrections reconcile projections without editing published history` |
| Grade withdrawal: Draft and withdrawn grades stay out of unauthorized channels | D5 | `BP-GRADE-WITHDRAW-001` | `BP-BLUEPRINT-0182-R02-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0182-R02-AC-001: Grade withdrawal: Draft and withdrawn grades stay out of unauthorized channels` |
| Grade withdrawal: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal | D5 | `BP-GRADE-WITHDRAW-001` | `BP-BLUEPRINT-0474-R07-AC-001` | `JEST-CASE backend/src/common/graph-academic-publication-acceptance.spec.ts::BPA-ACADEMIC-PUBLICATION D5 BP-BLUEPRINT-0474-R07-AC-001: Grade withdrawal: Separate grade draft, moderation, approval, publication, correction, withdrawal and appeal` |

---

## Agent implementation request

Copy when asking the implementing agent to build this feature (`@` this file):

```text
Implement Feature 01 from @features/feature-01-academic-publication.md on branch `feature/01-academic-publication` for graph feature BPA-ACADEMIC-PUBLICATION.

Follow the graph task order: D2 (non-activating policy-input and target-contract boundary in backend/src/common/graph-academic-publication-policy-helper.ts) -> D3 (backend primitives under backend/src/grades, backend/src/assessments and backend/src/exams, plus the attendance capture primitives in the new files listed under new_paths; migrations, DTOs, regenerate backend/openapi.json and the client projections through the pinned scripts) -> D4 (joined journey: the declared portal pages apps/portal/src/pages/grades, assessments, exams and the Flutter grade screens, with the portal attendance and grade tests and the unpublished-canary Playwright journey apps/portal/e2e/grades-unpublished-canary.spec.ts under new_paths) -> D5 (acceptance in backend/src/common/graph-academic-publication-acceptance.spec.ts).
Create every test named in the Test Coverage Map with the exact fullName `<FID> <Dn> <AC id>: <scenario title>` (describe `<FID> <Dn>`, it `<AC id>: <scenario title>`). Run the canonical backend verification (docker-verify), the portal Vitest suite and the Flutter suite for the touched screens before finishing.
Every learner starts UNMARKED / unentered; no default present, no blank-to-zero; every grade transition appends a linked immutable version; a submitter cannot approve their own grade; publication is an explicit act to the authorized staff audience; no channel exposes an unpublished or withdrawn value; no rank, ability, conduct or progression is produced; the portal queues no authoritative transition.
Do not invent scale, weights, rounding, pass marks, stages or attendance rules; those come only from the school's signed policy (LB-07). Do not enable bulk controls or any operation in a release profile.
Do not implement behaviour not in this spec. Update living references and the graph completion record in the same change.
```

**Reference updates for this feature:** `docs/architecture/RBAC.md` (attendance and grade capabilities), `docs/architecture/ROUTE_CLASSIFICATION.md` (portal-attendance exception annotation, only through the governed edit), `docs/architecture/specs/UX_SPEC.md` (only if the attendance journey changes).

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPA-ACADEMIC-PUBLICATION.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPA-ACADEMIC-PUBLICATION`: `backend/src/attendance/attendance-bulk-publication.helper.ts`, `backend/src/attendance/attendance-capture-publication.helper.ts`, `backend/src/grades/academic-publication.controller.ts`, `backend/src/grades/academic-publication.helper.ts`, `backend/src/grades/dto/academic-publication.dto.ts`
- `PRODUCT-D4-BPA-ACADEMIC-PUBLICATION`: `apps/portal/src/pages/attendance/AttendanceTracker.tsx`, `apps/flutter/lib/features/attendance/attendance_capture_offline.dart`, `apps/flutter/lib/features/grades/grade_entry_offline.dart`

---

## Definition of Done

- [ ] every anchor in the Test Coverage Map implemented and passing in its canonical check (D1 trace; D2-D5 Jest, Vitest, Playwright and Dart where declared)
- [ ] migrations applied and reversible; `backend/openapi.json` and generated projections regenerated and freshness checks green; decimals serialize as strings; no in-place grade update path remains
- [ ] isolation / authorization negative tests pass: second tenant, sibling leaf, role-label-only actor, expired assignment, self-approval through a second held role, revoked reviewer
- [ ] unpublished-grade canary probe passes across lists, aggregates, exports, notifications, events, files and cached/offline channels before publication and after withdrawal
- [ ] mutation proof: default a status to present, count unmarked as absent, drop the duty check, update a grade in place, let a draft publish, drop the fence on cached projections; each makes its anchor fail and is restored
- [ ] UX states (unmarked, not entered, conflict, pending-not-published, withdrawn, loading, empty, error, denied, online-only) and WCAG 2.2 AA verified; no bulk control renders while disabled
- [ ] audit facts atomic with every mutation; logs and telemetry carry no grades or names; portal offline queue disabled and purged (LB-18)
- [ ] docs and living reference updated; graph product completion recorded; release-profile status updated (grade rows conditional on the school policy due 2026-11-06)

---

## Out of Scope

- Attendance policy, session identity, aggregate commit, correction and projection (graph feature BPA-RECORD-BOUNDARIES; `BP-ATTENDANCE-POLICY/SESSION/COMMIT/CORRECT/PROJECTION-001`).
- Assessment policy versions and assessment definitions (feature-02-academic-structure).
- Calendar, cohort, staff assignment and enrolment (BPA-RECORD-BOUNDARIES); level and subject (BPA-LOCALE-POLICY).
- Report-card issue and re-issue, and the production of transcripts, GPA, standing and rank (separate atomic contracts; BPB-TRANSCRIPT-GPA, BPB-TERTIARY-EXAMINATION). Not dropped: the correction-side obligation of `BP-BLUEPRINT-0592-R01/R02-AC-001` stays in this feature, namely that a correction on appeal appends a new result and atomically supersedes every dependent projection version registered through the `ProjectionVersion` fence without erasing the historically verifiable issued artifact; it is proved here with fixture projections, and the real standing and transcript producers must register with the fence.
- Guardian and learner grade views, notifications and cached projections beyond fencing rules (later actor profile; BPA-COMMUNICATION-MODERATION).
- Course-session attendance, native course capture and tertiary attendance decisions (BPB-TERTIARY-ATTENDANCE-CAPTURE, BPB-TERTIARY-ATTENDANCE-DECISIONS).
- Exams, seating plans, practice tests and exam timetabling in `backend/src/exams/**` (declared in the footprint but not part of these twelve requirements).
- Rubrics scoring and LMS auto-grading engines (BPB-LMS-* features); this feature only specifies that deterministic grading never discloses results before authorized publication.
- Native (Flutter) offline queue implementation and physical-device custody proofs (BPA-NATIVE-OFFLINE-JOURNEYS, BPA-NATIVE-SESSION-CUSTODY); any country, curriculum or language availability claim. Not dropped: `BP-BLUEPRINT-0524-R01-AC-001` and the offline rows of `BP-ATTENDANCE-CAPTURE-001` and `BP-GRADE-DRAFT-001` still bind this feature at code level: the attendance and grade intent records are allowlisted operation records (never arbitrary HTTP), a missing preload, queue bound or custody rule refuses before any saved or available UI, and storage exhaustion, interrupted migration, revoked relationship, principal or tenant switch and device loss end in retained intent or an explicit lock, repair or loss state, proved by the Dart tests and the acceptance spec with injected storage and identity faults; the physical low-end-device proof is the `DEVICE-CASE` evidence owned by the two native features.

---

## Release Status

| Requirement | Register profile | FIRST_SCHOOL_PORTAL_V1 status |
|---|---|---|
| `BP-ATTENDANCE-BULK-001` | PILOT_TEMPLATE_UNAPPROVED | List B: OWNER-DECISION candidate, disabled unless the packet enables it |
| `BP-ATTENDANCE-CAPTURE-001` | PILOT_TEMPLATE_UNAPPROVED | List A: proposed ENABLED in FIRST_SCHOOL_PORTAL_V1 (draft, unapproved). Portal-only, online-only exception (OWNER-UX-001-Q2, LB-06-F16); withdrawn by narrowing receipt if the 50-learner gate fails |
| `BP-BLUEPRINT-0183-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in FIRST_SCHOOL_PORTAL_V1 (full-scope proposal row, disabled; no reachable success path) |
| `BP-GRADE-APPEAL-001` | PILOT_TEMPLATE_UNAPPROVED | List B: OWNER-DECISION candidate, disabled unless the packet enables it. Enabled only if the school's written policy has an appeal stage (LB-05) |
| `BP-GRADE-APPROVE-001` | PILOT_TEMPLATE_UNAPPROVED | List A: proposed ENABLED in FIRST_SCHOOL_PORTAL_V1 (draft, unapproved). Conditional (LB-05, LB-07-ACADEMIC): leaves the list if the written assessment policy is not supplied by 2026-11-06 |
| `BP-GRADE-BULK-DRAFT-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in FIRST_SCHOOL_PORTAL_V1 (full-scope proposal row, disabled; no reachable success path) |
| `BP-GRADE-CORRECT-001` | PILOT_TEMPLATE_UNAPPROVED | List A: proposed ENABLED in FIRST_SCHOOL_PORTAL_V1 (draft, unapproved). Conditional (LB-05, LB-07-ACADEMIC): leaves the list if the written assessment policy is not supplied by 2026-11-06 |
| `BP-GRADE-DRAFT-001` | PILOT_TEMPLATE_UNAPPROVED | List A: proposed ENABLED in FIRST_SCHOOL_PORTAL_V1 (draft, unapproved). Conditional (LB-05, LB-07-ACADEMIC): leaves the list if the written assessment policy is not supplied by 2026-11-06 |
| `BP-GRADE-MODERATE-001` | PILOT_TEMPLATE_UNAPPROVED | List B: OWNER-DECISION candidate, disabled unless the packet enables it. Enabled only if the school's written policy has a moderation stage (LB-05) |
| `BP-GRADE-PUBLISH-001` | PILOT_TEMPLATE_UNAPPROVED | List A: proposed ENABLED in FIRST_SCHOOL_PORTAL_V1 (draft, unapproved). Conditional (LB-05, LB-07-ACADEMIC): publication to authorized staff only; leaves the list if the policy is not supplied by 2026-11-06 |
| `BP-GRADE-SUBMIT-001` | PILOT_TEMPLATE_UNAPPROVED | List A: proposed ENABLED in FIRST_SCHOOL_PORTAL_V1 (draft, unapproved). Conditional (LB-05, LB-07-ACADEMIC): leaves the list if the written assessment policy is not supplied by 2026-11-06 |
| `BP-GRADE-WITHDRAW-001` | PILOT_TEMPLATE_UNAPPROVED | List A: proposed ENABLED in FIRST_SCHOOL_PORTAL_V1 (draft, unapproved). Conditional (LB-05, LB-07-ACADEMIC): leaves the list if the written assessment policy is not supplied by 2026-11-06 |

FIRST_SCHOOL_PORTAL_V1 (draft, unapproved) lists `BP-ATTENDANCE-CAPTURE-001` (row 25) and `BP-GRADE-DRAFT-001`, `-SUBMIT-001`, `-APPROVE-001`, `-PUBLISH-001`, `-CORRECT-001`, `-WITHDRAW-001` (rows 30-35) in list A (proposed ENABLED); `BP-GRADE-MODERATE-001`, `BP-GRADE-APPEAL-001` and `BP-ATTENDANCE-BULK-001` are list B (moderation and appeal enabled only if the school's written policy has that stage; bulk disabled); `BP-GRADE-BULK-DRAFT-001` and `BP-BLUEPRINT-0183-001` are not listed (full-scope row and control prerequisite, never enabled). LB-05 and LB-07-ACADEMIC make the grade rows conditional on the school's written assessment policy by 2026-11-06; OWNER-UX-001-Q2 makes portal attendance conditional on the 50-learner measurement gate. Rows waiting on owner decisions: the school's policy, calendar and attendance rules (LB-07), PROFILE-R1/R2, the named phone measurement (LB-24) and the operation catalogue (LB-09). Post-launch: learner/guardian projections, moderation and appeal stages, bulk controls, native offline capture and tertiary variants in later profiles.

**Activation blockers from the register (generated).** 11 of the 12 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? The three parts below answer it; where the honest answer is "not in this release profile", that is stated rather than implied.

### 1. Specification integrity

What objective evidence shows this file is the correct, current, complete-enough expression of the approved outcome:

| Claim | Objective evidence |
|---|---|
| Requirement and AC text | 12 requirements and 65 acceptance-criterion rows copied from `PRODUCT_SPEC.md` by id (FR list, Gherkin and Test Coverage Map cite every id); their `APPROVED_REQUIREMENT` label is a preparer's label, not approval (independent review of the Blueprint reconciliation is still null, `INV-VERIFY-056`). |
| Blueprint basis | 24 NORMATIVE spans in 22 ACCEPTED candidates of `BLUEPRINT_RECONCILIATION.json`, listed with line ranges in Blueprint Reconciliation; contradictions are resolved or OPEN with a decision id. |
| Owner position | LB-05 and LB-07-ACADEMIC (grade rows conditional on the written policy due 2026-11-06; publication to staff only; submitter cannot approve), LB-07-ATTENDANCE (no default-present, no mark-all-present), OWNER-UX-001-Q2 and LB-06-F16 (portal attendance exception, online-only, 50-learner gate), LB-18 (online-only); PRODUCT_SPEC scenarios BP-CAND-0055, 0176-0186, 0316, 0317, 0366, 0473, 0474, 0518, 0524, 0592, 0593, 0659 are the criterion sources. |
| Observed code reality | `grades` model and controllers (in-place PATCH/DELETE, flag-style publish, HOD/exam-officer verification), `assessments` CAS helpers, attendance mark services, Flutter grade offline enqueue and the portal grade pages were read in the live repo; no version tables, leaf scope or channel-probe tests exist. |
| Constraints | ADR-005, ADR-006, ADR-007, Blueprint 2.6/6.2-6.5/11.4-11.5/13.5/17.4-17.5, INV-TENANCY-001, INV-AUTHZ-001/021/022/023/025, INV-CONC-002/008/015/019, INV-TRUTH-015, INV-SEC-004/005. |

What would prove this specification wrong (falsifiers - any one returns the work to the earliest affected phase before code or tests are made green against it):

- The school's written policy defines stages that the listed transitions cannot express (for example a teacher approving their own grades, a reviewer-less publication, or marks-based curves).
- The school has no written assessment policy by 2026-11-06 (grade rows leave the profile; the spec stays valid but unscheduled).
- The first measurement on the named phone cannot commit a 50-learner register end to end (attendance rows withdrawn by narrowing receipt).
- The school needs offline attendance or grade entry (would require an allowlisted native operation record and bounded encrypted custody; authoritative transitions remain online-only).
- The independent Blueprint review re-classifies a candidate in this family or finds attendance capture and commit must be one operation.
- Graph maintainers move the attendance paths into this feature's footprint or move capture to BPA-RECORD-BOUNDARIES (changes anchor files, not requirements).

### 2. Implementation conformance

Requirement -> acceptance criterion -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control, per reconciled candidate (the per-AC chain with executable anchors is the Test Coverage Map):

| Candidate | Requirements (acceptance criteria) | Decision | Implementation boundary and independent evidence | Production signal (detect) | Recovery control (reverse) |
|---|---|---|---|---|---|
| `BP-CAND-0186` | `BP-ATTENDANCE-BULK-001` (6 AC); `BP-ATTENDANCE-CAPTURE-001` (7 AC) | `DECISION-2c9919a724fa896b925a` | `PRODUCT-D3-BPA-RECORD-BOUNDARIES`, `PRODUCT-D3-BPA-ACADEMIC-PUBLICATION`; D5 `backend/src/common/graph-academic-publication-acceptance.spec.ts` | fabricated mark/projection mismatch. | Correct source aggregate and regenerate factual projection. |
| `BP-CAND-0316` | `BP-ATTENDANCE-BULK-001` (6 AC); `BP-ATTENDANCE-CAPTURE-001` (7 AC) | `DECISION-6516d741dadad34d1438` | `PRODUCT-D3-BPA-RECORD-BOUNDARIES`, `PRODUCT-D3-BPA-ACADEMIC-PUBLICATION`; D5 `backend/src/common/graph-academic-publication-acceptance.spec.ts` | Expose roster drift and unmarked/conflict counts. | Refresh and resolve the retained roster through an authorized actor. |
| `BP-CAND-0366` | `BP-ATTENDANCE-BULK-001` (6 AC); `BP-ATTENDANCE-CAPTURE-001` (7 AC) | `DECISION-64da47abee13771da891` | `PRODUCT-D3-BPA-RECORD-BOUNDARIES`, `PRODUCT-D3-BPA-ACADEMIC-PUBLICATION`; D5 `backend/src/common/graph-academic-publication-acceptance.spec.ts` | Measure unmarked/conflict and failed recovery journeys. | Retain authored roster and offer accessible authorized correction. |
| `BP-CAND-0473` | `BP-ATTENDANCE-BULK-001` (6 AC); `BP-ATTENDANCE-CAPTURE-001` (7 AC) | `DECISION-49a1faa1712a8ded7b32`, `DECISION-783cbd9bc68025ecb690`, `DECISION-d7c695a093ca3c0a86a9`, `DECISION-bf9e7dddc73cb9b83e46`, `DECISION-ad340e1fc227b38fd4ee` | `PRODUCT-D3-BPA-RECORD-BOUNDARIES`, `PRODUCT-D3-BPA-ACADEMIC-PUBLICATION`; D5 `backend/src/common/graph-academic-publication-acceptance.spec.ts` | roster_conflict, grade_publication_denied and report_snapshot_mismatch | Retain drafts and original published issues, return to authorized correction/review and regenerate a linked complete projection. |
| `BP-CAND-0518` | `BP-ATTENDANCE-BULK-001` (6 AC); `BP-ATTENDANCE-CAPTURE-001` (7 AC) | `DECISION-e96ab5d3140b62fa7424`, `DECISION-c6d78a4bdac20f9824cc`, `DECISION-783cbd9bc68025ecb690`, `DECISION-bf9e7dddc73cb9b83e46`, `DECISION-ad340e1fc227b38fd4ee` | `PRODUCT-D3-BPA-RECORD-BOUNDARIES`, `PRODUCT-D3-BPA-ACADEMIC-PUBLICATION`; D5 `backend/src/common/graph-academic-publication-acceptance.spec.ts` | capture_signal_rejected, roster_conflict and accessible_fallback_used | Revoke compromised reader/card/challenge, preserve disputed signals separately and allow authorized human correction without losing original attendance history. |
| `BP-CAND-0524` | `BP-ATTENDANCE-CAPTURE-001` (7 AC) | `DECISION-e96ab5d3140b62fa7424`, `DECISION-c6d78a4bdac20f9824cc`, `DECISION-783cbd9bc68025ecb690`, `DECISION-bf9e7dddc73cb9b83e46`, `DECISION-ad340e1fc227b38fd4ee` | `PRODUCT-D3-BPA-RECORD-BOUNDARIES`, `PRODUCT-D3-BPA-ACADEMIC-PUBLICATION`, `PRODUCT-D3-BPB-API-SYNC`; D5 `backend/src/common/graph-academic-publication-acceptance.spec.ts` | capture_signal_rejected, roster_conflict and accessible_fallback_used | Revoke compromised reader/card/challenge, preserve disputed signals separately and allow authorized human correction without losing original attendance history. |
| `BP-CAND-0183` | `BP-BLUEPRINT-0183-001` (1 AC) | `DECISION-2c9919a724fa896b925a`, `DECISION-50d246a14576e28be463` | `PRODUCT-D3-BPA-ACADEMIC-PUBLICATION`; D5 `backend/src/common/graph-academic-publication-acceptance.spec.ts` | unapproved derived output. | Remove projection and route high-impact proposal to policy review. |
| `BP-CAND-0055` | `BP-GRADE-APPEAL-001` (5 AC); `BP-GRADE-APPROVE-001` (5 AC); `BP-GRADE-CORRECT-001` (7 AC); `BP-GRADE-DRAFT-001` (8 AC); `BP-GRADE-MODERATE-001` (5 AC); `BP-GRADE-PUBLISH-001` (7 AC); `BP-GRADE-SUBMIT-001` (7 AC); `BP-GRADE-WITHDRAW-001` (6 AC) | `DECISION-2c9919a724fa896b925a` | `PRODUCT-D3-BPA-ACADEMIC-STRUCTURE`, `PRODUCT-D3-BPA-ACADEMIC-PUBLICATION`; D5 `backend/src/common/graph-academic-publication-acceptance.spec.ts` | invalid transition/publication mismatch. | Withdraw current projection and issue reviewed correction. |
| `BP-CAND-0177` | `BP-GRADE-APPEAL-001` (5 AC); `BP-GRADE-APPROVE-001` (5 AC); `BP-GRADE-CORRECT-001` (7 AC); `BP-GRADE-MODERATE-001` (5 AC); `BP-GRADE-PUBLISH-001` (7 AC); `BP-GRADE-SUBMIT-001` (7 AC); `BP-GRADE-WITHDRAW-001` (6 AC) | `DECISION-2c9919a724fa896b925a` | `PRODUCT-D3-BPA-ACADEMIC-PUBLICATION`; D5 `backend/src/common/graph-academic-publication-acceptance.spec.ts` | invalid grade transition. | Restore authorized current projection and route correction through review. |
| `BP-CAND-0474` | `BP-GRADE-APPEAL-001` (5 AC); `BP-GRADE-APPROVE-001` (5 AC); `BP-GRADE-CORRECT-001` (7 AC); `BP-GRADE-DRAFT-001` (8 AC); `BP-GRADE-MODERATE-001` (5 AC); `BP-GRADE-PUBLISH-001` (7 AC); `BP-GRADE-SUBMIT-001` (7 AC); `BP-GRADE-WITHDRAW-001` (6 AC) | `DECISION-49a1faa1712a8ded7b32`, `DECISION-783cbd9bc68025ecb690`, `DECISION-d7c695a093ca3c0a86a9`, `DECISION-bf9e7dddc73cb9b83e46`, `DECISION-ad340e1fc227b38fd4ee` | `PRODUCT-D3-BPA-ACADEMIC-PUBLICATION`; D5 `backend/src/common/graph-academic-publication-acceptance.spec.ts` | roster_conflict, grade_publication_denied and report_snapshot_mismatch | Retain drafts and original published issues, return to authorized correction/review and regenerate a linked complete projection. |
| `BP-CAND-0592` | `BP-GRADE-APPEAL-001` (5 AC); `BP-GRADE-CORRECT-001` (7 AC) | `DECISION-d7c695a093ca3c0a86a9`, `DECISION-ee8f5ad7e668abb05488`, `DECISION-783cbd9bc68025ecb690`, `DECISION-bf9e7dddc73cb9b83e46`, `DECISION-ad340e1fc227b38fd4ee` | `PRODUCT-D3-BPA-ACADEMIC-PUBLICATION`; D5 `backend/src/common/graph-academic-publication-acceptance.spec.ts` | grading_rule_gap, projection_source_mismatch, issuance_verify_failure and appeal_age | Withhold inaccurate issuance, retain prior signed bytes, correct the published result then supersede dependent projections and provide authorized reissue/appeal. |
| `BP-CAND-0179` | `BP-GRADE-APPROVE-001` (5 AC) | `DECISION-2c9919a724fa896b925a` | `PRODUCT-D3-BPA-ACADEMIC-PUBLICATION`; D5 `backend/src/common/graph-academic-publication-acceptance.spec.ts` | self-approval denial. | Return to distinct reviewer without discarding prepared evidence. |
| `BP-CAND-0184` | `BP-GRADE-BULK-DRAFT-001` (1 AC); `BP-GRADE-DRAFT-001` (8 AC); `BP-GRADE-SUBMIT-001` (7 AC) | `DECISION-2c9919a724fa896b925a`, `DECISION-f99b000ff64088d4b9cc` | `PRODUCT-D3-BPA-ACADEMIC-PUBLICATION`; D5 `backend/src/common/graph-academic-publication-acceptance.spec.ts` | defaulted grade or unreviewed bulk. | Restore draft and block submit. |
| `BP-CAND-0181` | `BP-GRADE-CORRECT-001` (7 AC); `BP-GRADE-WITHDRAW-001` (6 AC) | `DECISION-2c9919a724fa896b925a`, `DECISION-001c5e15f7fa402160e7` | `PRODUCT-D3-BPA-ACADEMIC-PUBLICATION`; D5 `backend/src/common/graph-academic-publication-acceptance.spec.ts` | publication/projection version mismatch. | Resync and reissue dependent document. |
| `BP-CAND-0593` | `BP-GRADE-CORRECT-001` (7 AC) | `DECISION-d7c695a093ca3c0a86a9`, `DECISION-ee8f5ad7e668abb05488`, `DECISION-783cbd9bc68025ecb690`, `DECISION-bf9e7dddc73cb9b83e46`, `DECISION-ad340e1fc227b38fd4ee` | `PRODUCT-D3-BPA-DURABLE-PROCESS`, `PRODUCT-D3-BPA-ACADEMIC-PUBLICATION`; D5 `backend/src/common/graph-academic-publication-acceptance.spec.ts` | grading_rule_gap, projection_source_mismatch, issuance_verify_failure and appeal_age | Withhold inaccurate issuance, retain prior signed bytes, correct the published result then supersede dependent projections and provide authorized reissue/appeal. |
| `BP-CAND-0176` | `BP-GRADE-DRAFT-001` (8 AC) | `DECISION-2c9919a724fa896b925a` | `PRODUCT-D3-BPA-ACADEMIC-STRUCTURE`, `PRODUCT-D3-BPA-ACADEMIC-PUBLICATION`; D5 `backend/src/common/graph-academic-publication-acceptance.spec.ts` | preview/server discrepancy. | Show corrected preview and block stale commit. |
| `BP-CAND-0178` | `BP-GRADE-DRAFT-001` (8 AC) | `DECISION-2c9919a724fa896b925a`, `DECISION-7331f466381477c13999` | `PRODUCT-D3-BPA-RECORD-BOUNDARIES`, `PRODUCT-D3-BPA-ACADEMIC-PUBLICATION`; D5 `backend/src/common/graph-academic-publication-acceptance.spec.ts` | stale assignment denial. | Retain draft under custody policy and route to authorized staff. |
| `BP-CAND-0185` | `BP-GRADE-DRAFT-001` (8 AC) | `DECISION-2c9919a724fa896b925a`, `DECISION-ccbe95532e48f1cd59ff` | `PRODUCT-D3-BPA-ACADEMIC-PUBLICATION`, `PRODUCT-D3-BPB-API-SYNC`; D5 `backend/src/common/graph-academic-publication-acceptance.spec.ts` | offline conflict/intent age. | Configured reviewer reconciles under current authority. |
| `BP-CAND-0317` | `BP-GRADE-DRAFT-001` (8 AC); `BP-GRADE-PUBLISH-001` (7 AC); `BP-GRADE-SUBMIT-001` (7 AC) | `DECISION-c0b46ee6b720c579e5b4` | `PRODUCT-D3-BPA-ACADEMIC-PUBLICATION`; D5 `backend/src/common/graph-academic-publication-acceptance.spec.ts` | Track stale-assessment drafts. | Retain input and request authorized remapping/review before submission. |
| `BP-CAND-0659` | `BP-GRADE-MODERATE-001` (5 AC); `BP-GRADE-PUBLISH-001` (7 AC) | `DECISION-ee8f5ad7e668abb05488`, `DECISION-49a1faa1712a8ded7b32`, `DECISION-dd0868a418cb64b237e3`, `DECISION-bf9e7dddc73cb9b83e46`, `DECISION-ad340e1fc227b38fd4ee` | `PRODUCT-D3-BPA-ACADEMIC-PUBLICATION`; D5 `backend/src/common/graph-academic-publication-acceptance.spec.ts` | answer_save_gap, attempt_deadline_conflict and quiz_submission_indeterminate_age | Recover last durable answers, reconcile the exact attempt and route explicit technical/accommodation review without silently pausing or extending timing. |
| `BP-CAND-0182` | `BP-GRADE-PUBLISH-001` (7 AC); `BP-GRADE-WITHDRAW-001` (6 AC) | `DECISION-2c9919a724fa896b925a`, `DECISION-65cdffee7ce0f7cf5cc6` | `PRODUCT-D3-BPA-ACADEMIC-PUBLICATION`; D5 `backend/src/common/graph-academic-publication-acceptance.spec.ts` | unpublished grade disclosure. | Stop affected projection/delivery and revoke future retrieval. |
| `BP-CAND-0180` | `BP-GRADE-SUBMIT-001` (7 AC) | `DECISION-2c9919a724fa896b925a`, `DECISION-ccbe95532e48f1cd59ff` | `PRODUCT-D3-BPA-ACADEMIC-STRUCTURE`, `PRODUCT-D3-BPA-ACADEMIC-PUBLICATION`; D5 `backend/src/common/graph-academic-publication-acceptance.spec.ts` | academic version conflict. | Authorized reconciliation uses current policy without overwriting intent. |

**Detect, contain, reverse.** Detect: the production signals above plus the feature's observability alerts. Contain: the release profile (grade rows leave the profile if the policy is absent; bulk controls and unapproved stages absent or denied at the server), the per-operation profile entry as kill switch, withdrawal of the current projection with a reasoned correction version, and paper registers/grade sheets that remain authoritative during dual-running. Reverse: the recovery controls above; every mutation is reversible by a reasoned forward version or by the profile gate, never by deleting history.

### 3. Completion path

| State | What makes it true for this feature |
|---|---|
| IMPLEMENTED | D2-D5 code merged on `feature/01-academic-publication` with every anchor of the Test Coverage Map present (verification may still be open). |
| VERIFIED | Every anchor passes in its canonical check on the exact tree: canonical backend verification receipt current (`check`), portal/Dart suites where an anchor exists, OpenAPI and generated-client freshness, isolation and authorization negative tests, mutation proofs recorded. |
| CODE-CONVERGED | The frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H are valid for the whole contract (graph-level state; this file cannot declare it). |
| RELEASE-READY | The exact artifact, migrations (leaf backfill, roster/grade-version/publication tables, copy of legacy grades as unpublished first versions), configuration, retired portal offline queue, measured attendance gate on the named phone, recovery runbooks (wrong grade published, channel leak, stale roster) and operational alerts are ready and bound by digest. |
| PRODUCTION-COMPLETE | The artifact is deployed under FIRST_SCHOOL_PORTAL_V1, the school's policy is configured, teachers mark attendance and publish grades through the portal for the 28-day observation window with paper dual-running, with zero unpublished-grade probe hits, zero unmarked-counted-as-absent, zero in-place grade updates, zero unaudited transitions and owned follow-ups. |
| FIXED-NOT-LIVE | Repository work verified but a declared owner action remains: the school's written assessment policy and attendance rules (LB-07), the named-phone measurement (LB-24), PROFILE-R1/R2, or the production deployment. Never reported as deployed or closed. |

**Critical journeys and SLO signals.** Critical journeys: open roster and mark attendance; save, submit, approve and publish a grade; correct a published grade; withdraw a published grade; (conditional) moderate and appeal. Signals: unpublished-canary probe hits (must be zero), unmarked-counted-as-absent (must be zero), grade versions updated in place (must be zero), publication/projection mismatch (must be zero), stale-roster and stale-base conflict rates, submitted-but-unreviewed age, audit-write failure rate, p95 latency of roster open, marks submit and publish.

**Owned follow-ups (nothing here may stay FIXED-NOT-LIVE without a named owner action):**

- Principal: supply the written assessment and grading policy, attendance rules and academic calendar (LB-07) - policy due 2026-11-06.
- Owner: buy and name the entry-level Android phone; run the 50-learner register measurement (OWNER-UX-001-Q2, LB-24); sign PROFILE-R1/R2.
- Engineering: disable and purge the portal offline queue and retire the stale service worker (LB-18); version the legacy grades and gate the in-place routes.
- Graph maintainers: add the attendance and portal attendance paths to this feature's footprint or reassign capture.
- School: run paper registers and grade sheets in parallel for the first four weeks and confirm the paper source of truth during outage.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

---
