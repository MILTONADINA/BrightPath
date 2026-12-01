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

## B. G-4 pre-principal response control: sign-in, refresh and logout effect cardinality

Control: ADR-007 section 7 operations auth.bff.web_session_login / _refresh / _logout
(backend/src/common/release-pre-principal-ids.ts). Response proof helper:
backend/src/release-authority/pre-principal-response-evidence.helper.ts. The effects
of these requests are durable rows written by the bff_* SQL functions in
supabase/migrations/20260906020000_durable_bff_sessions.sql (bff_sessions and
bff_session_events; the BFF writes no audit table).

Spec: backend/src/auth/adr007-preprincipal-effect-cardinality.spec.ts (9 tests).
It drives the REAL BffSessionStore, BffSessionLifecycle and BffSessionAuthenticator
over an in-process model of the bff_* functions, written by hand from the migration.
Each model call is synchronous, so one statement is atomic. This is NOT PostgreSQL.

Proven (at the model layer, under the migration's stated semantics):
- sign-in: one request writes one session row, one CREATED event, consumes one attempt.
- sign-in replay: a consumed login attempt cannot create a second session.
- refresh: one rotation writes one REFRESH_CLAIMED and one REFRESHED event; generation +1.
- refresh replay: the superseded handle is refused; no second event.
- refresh concurrent: two identical refreshes of one handle yield one rotation; the loser is refused.
- logout: one request writes one REVOKED event and clears the credential envelope.
- logout replay: no second REVOKED event.
- logout concurrent: two identical logouts write one REVOKED event; both calls return.

Current behaviour, not a single-effect guarantee:
- sign-in concurrent: two identical concurrent sign-ins each create a session
  (two CREATED events). Sign-in is SkipIdempotency by design
  (backend/src/auth/bff-web-session.controller.ts). The review's G-4 wording "one
  request produces exactly one effect; a replayed request produces no second effect"
  does not hold for sign-in as a new request. Whether sign-in needs a single-effect
  rule is an owner decision; it is not decided here.

Mutation: backend/src/auth/bff-session.store.ts accepted() changed to return true
(a refused bff_* acknowledgement treated as success). Expected failure observed:
1 failed, 8 passed (sign-in replay case). Restored from HEAD; 9 passed.

Refused activation leaves generation and audit unchanged: NOT added here. Already
proven by backend/src/release-authority/adr007-preprincipal-ac012-receipt.spec.ts
(refusal assertions at :218 and :234, `expect(w.db).toEqual({ generation: 0n, audit: 0 })`).
That suite passes in this session (see the report).

NOT_PROVEN:
- Real PostgreSQL behaviour of the bff_* functions (row locks, unique constraints,
  clock_timestamp). The model is hand-written from the SQL; the
  handle-history uniqueness check is approximated as a refusal.
- Lost-response recovery (an acknowledgement lost after COMMIT) for any of the three
  operations.
- Concurrency across real database connections. The model serialises statements.
- Exact production artifact response/key evidence; concrete D admission; owner
  allocation for G-4 (review item 6, register row 793).
