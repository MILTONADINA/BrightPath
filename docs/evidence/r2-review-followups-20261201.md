# PROFILE-R2 review follow-ups — 2026-12-01

Scope: close the engineering gaps the independent review
(docs/evidence/profile-r2-independent-review-20261201.md, sibling worktree) left
NOT VERIFIED: item A (EXISTING_ROSTER end to end) and item B (G-4 control
cardinality and concurrency). Test-only changes; no product behaviour changed.
This file is engineering evidence only. It is not a signature, acceptance,
register settlement or release approval.

## A. EXISTING_ROSTER prerequisite to membership (BP-ENROLMENT-CREATE-001, BP-BLUEPRINT-0470-R04-AC-001)

Spec: backend/src/enrolment-create/BP-ENROLMENT-CREATE-001.existing-roster.spec.ts

Driven through the real EnrolmentPrerequisiteService (authorize) and the real
EnrolmentCreateService (create) over the in-memory transaction in
enrolment-shape.spec-helper.ts. Only schoolCapabilityGrants is stubbed, as in
the sibling specs. Learner, policy, cohort and prerequisite predicates are real.

Proven:
- same-school learner, status active/admitted/enrolled, published policy v1,
  authorized EXISTING_ROSTER prerequisite: exactly one membership, prerequisite
  consumed by that membership.
- replay with the same intent: same membership, tables unchanged.
- learner of another school: NotFoundException, no membership, no write.
- withdrawn status: ENROLMENT_PREREQUISITE_NOT_AUTHORIZED, no membership, no write.
- unpublished policy (draft only): ENROLMENT_PREREQUISITE_NOT_CONFIGURED, no write.
- ACCEPTED_OFFER and EXISTING_ROSTER coexist (two learners, two memberships).
- a consumed prerequisite cannot back a second membership
  (ENROLMENT_PREREQUISITE_NOT_AUTHORIZED, no write).

Mutation: enrolment-prerequisite-policy.helper.ts assertLearnerStatusPermitsMembership
status gate removed. Expected failure observed: 1 failed, 8 passed (withdrawn case).
Restored from HEAD; 9 passed.

NOT_PROVEN:
- Closed or ended calendar period refusal. No period-state vocabulary exists in
  the platform; the enrolment path never reads the calendar period. Documented
  by BP-ENROLMENT-CREATE-001.period-state.NOT_PROVEN.spec.ts. No refusal test
  is titled for it.
- Other-school learner refusal carries no machine code: it is a NotFoundException
  ("Learner not found at this school"), not a coded ConflictException. Recorded as
  a gap; product code was not changed here.
- Concurrency and HTTP/controller layer for the existing-roster route are not
  covered by this spec.

## B. G-4 pre-principal response control (login / refresh / logout)

Pending. See the section below once item B is complete.
