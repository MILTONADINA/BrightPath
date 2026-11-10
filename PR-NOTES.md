PR NOTES: counseling confidentiality (features/feature-10-counseling.md)
Branch feature/p5-f10-20261110 (PR to dev). Release profile still admits no counseling operation (FR-009): every new route answers 404 RELEASE.OPERATION.DISABLED at runtime.

ROW STATUS
- FR-009 done (f138cd848): profile guard on every counseling route.
- FR-008 done (8abe6e11f, f3ea757b4): profile and RolesGuard denials audited with operation and scope only, via CounselingDenialAuditFilter on every counseling controller.
- FR-001 and FR-007 done for notes (b040e03df): append-only note versions; capability plus current assignment. The legacy routes are NOT converted (see NOT DONE).
- FR-002 and FR-004 done (2dbe7065a): minimum-data referral route with capability plus class-teacher relationship; referrer status-only projection; intent replay; referral learner, reason and status_at columns.
- FR-004 learner FK done (6e4260e7d): composite FK (tenant_id, organization_id, learner_id) onto students. The referenced unique key is idx_students_tenant_org_identity from 20260902090000; no new students key was needed.
- FR-004 and FR-007 done (d1de05ffd): POST /counseling/referrals/{referralId}/case opens the one case; POST /counseling/cases/{caseId}/assignments reassigns it, closing the prior interval in the same transaction. One open interval per case is enforced by index.
- FR-003 done (4687ffa3b): disclosure request and decision; policy version record with no default; separation of duty; immutable decided rows.
- FR-003 policy publication done (415fcf08e): POST /counseling/policy-drafts and POST /counseling/policy-drafts/{draftId}/publish, behind counseling.policy.draft and counseling.policy.publish. A draft publishes once, with approved_by_ref required.
- FR-005 done (5a33dfde6): safeguarding holds as their own partition; legal-hold refusal; release by authority reference.
- FR-006 done (9554cc29a): support plan versions (PUT); one recipient-specific share to a class teacher of the learner (POST), withdrawable once (DELETE); safety action (POST) that reads no share row; reassignment withdraws the outgoing assignee's live shares in the same transaction.

NOT DONE
- Legacy /counseling/sessions, /counseling/welfare-records and /counseling/statistics still use COUNSELING_ROLES. The spec (C1 and the API conventions) says these routes must be absent from a release artifact unless re-specified. Converting them to capability plus assignment needs a mapping the spec does not give: which capability each legacy route uses, and what "assignment" means for a welfare record or an aggregate statistic. Not invented here. Open for the owner.
- Disclosure recipient projection: not built. A disclosure's recipient is free text (a name or organisation), not a principal, so there is no identity to project to. Building one would invent the recipient model.
- Legal hold lift: not built (CTO decision, 2026-11-10: no lift route; the spec names no authority).

LB-34 (rate limits)
No new limit values. Tiers used: referral create 20/min; case open, reassignment, note, plan, share, withdrawal and safety writes 60/min; disclosure and hold writes, and policy draft and publish, 10/min; GET 120/min as already in the spec table. The existing AppThrottlerGuard tiers are the enforcement point. The spec gives no limit for case open, share, withdrawal or policy publish; the nearest listed tier is used and is provisional until LB-34 calibrates it.

IDEMPOTENCY
The global IdempotencyInterceptor acts only when a header is present. CounselingIdempotencyGuard makes Idempotency-Key explicit on every effectful counseling route: referral create, note append, disclosure request and decision, hold place and release, policy draft and publish, case open, reassignment, plan save, share, withdrawal and safety action. Specs prove the guard metadata on each route. Replays are bound to a stored request digest; a different body under the same intent_id is 409 COUNSELING.INTENT.CONFLICT.

ERROR CODES (registered in backend/src/common/errors/error-codes.ts)
COUNSELING.POLICY.DRAFT_NOT_FOUND (404), COUNSELING.ASSIGNEE.NOT_IN_SCHOOL (422), COUNSELING.RECIPIENT.NOT_RELATED (403), COUNSELING.SUPPORT_ACTION.NOT_FOUND (404). The intent conflict code is COUNSELING.INTENT.CONFLICT (409), as the spec names it; the CTO text IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST is not used by these routes.

OPEN QUESTIONS FOR THE OWNER
1. OWNER-GRANT-001 (open): every capability-gated operation is refused until decided. No grant source exists.
2. Legal hold: the spec names a legal hold but not who may set or lift it. Setting stays under the hold capability; no lift route exists.
3. Separation of duty for policy publication: the spec states separation only for disclosure decisions. The draft and publish capabilities are separate, but the publisher may be the drafter. Enforce it or not?
4. Policy values not modelled: the spec lists retention_rules and reporting_duties on counseling_policy_versions. No values are decided, so neither column exists.
5. Disclosure recipient: the recipient is free text. Recipient projection needs a recipient identity the spec does not define.
6. Referral relationship: "class teacher or equivalent" is implemented as class_sections.class_teacher_id for the learner's enrolment. Other equivalent relationships are not modelled.
7. Safety action codes: the spec names no closed code list. The safety route accepts an upper-snake code of the shape A-Z and underscores, and no relationship is required for the recipient. Both need an owner decision.
8. shared_until: the column exists; nothing sets it. The spec gives no expiry rule.
9. Consent change: a changed consent is recorded by withdrawing the share (DELETE). No consent-change job or queued share exists, so a queued share is never suppressed (there is no queue).

GATE STATUS (checked in this round)
- check-migration-order.mjs: PASS.
- check-migration-rls.mjs: FAIL, pre-existing from earlier rounds on this branch, not from this round's migrations. Two files, 20261110145311 and 20261110151701, use dynamic DROP POLICY in a DO loop, which the gate refuses; six counseling tables (case_assignments, case_note_versions, cases, disclosures, policy_versions, referrals) show no-rls because their RLS is set only inside those loops. Fixing needs either an edit to an existing migration (not permitted to workers) or a decision on the legacy list (size-pinned at 8). The three new tables added this round use literal DDL and do not appear.
- openapi.json: regenerated with swagger:export after each controller change.
- packages/dart-sdk: not regenerated. The counseling routes in earlier rounds were not projected into it either; the regeneration needs the pinned generator (regenerate_contract_apis.sh --write). Owner to decide whether this round's routes are projected.
- Prettier: run from backend/ on every changed backend file (check passes). The .mjs migration tests under supabase/migrations/tests were not formatted: the root prettier config loads prettier-plugin-tailwindcss, which is not installed here.

P3 SURFACES (LB-08, skipped)
Applicant, guardian, student and payer-facing counseling surfaces are out of scope for this round.

MIGRATIONS (all additive; none edits an existing migration; rollback is manual and owner-authorised on empty tables)
- 20261110124039_counseling_referral_minimum.sql
- 20261110124043_counseling_disclosure.sql
- 20261110124045_counseling_safeguarding_hold.sql
- 20261110124051_counseling_referral_learner_fk.sql
- 20261110124054_counseling_policy_publish.sql
- 20261110124056_counseling_case_open_reassign.sql
- 20261110124057_counseling_support_plan.sql
# PR notes: feature-77 research supervision

Spec: features/feature-77-research-supervision.md (API Requirements table, lines 235-251).

## Spec gaps (CTO to decide)

1. No spec'd operation writes research-data collection. The collection route
   POST /university/research/:id/collections was removed (a5a8801c6). The
   deny-before-collection gate is applied to POST /university/research/:id/drafts
   (the student's draft write, the closest spec'd write of research data),
   commit 8ecea06b2.
2. No spec'd operation suspends or reinstates an ethics approval. `suspended`
   stays a state that the gate refuses from its instant. No route exposes it.
3. The drafts operation names no subject-class or site fields. The body now
   carries `subjects` (required, closed ETHICS_SUBJECT_CLASSES) and `site_ids`
   (optional). Open question: confirm the field names and that they belong on
   this operation.
4. ETHICS_APPROVE grants: deny by default. No grant route (OWNER-GRANT-001,
   owner item).

## Not done in this round

- UniversityResearchEthicsService.suspendApproval and reinstateApproval are still
  present as unrouted methods. The CTO 08:55 answer asked for their deletion; the
  specs that call them must be rewritten onto a routed or state-model path first.
- Helper wiring still open (no non-test caller):
  research-authority.helper (6 exports), research-capstone.helper (5),
  research-supervision-eligibility.helper (3), research-examination.helper (8),
  research-result-publication.helper (2).
- research-draft-partition.helper:isDraftQuarantineState is exported and used
  internally by quarantineStateOf. Its spec imports it directly. Making it
  module-private means rewriting those assertions. Left as is.
- University-research-ethics.helper:toEthicsApproval is wired (8ecea06b2).
## Round status (supersedes the list above where they differ)

- Done: suspendApproval/reinstateApproval deleted (cf64dac00); the suspended
  state stays in applyEthicsTransition and the collection gate refuses it.
- Done: isDraftQuarantineState is module-private (cf64dac00).
- Done: supervisor assignment, POST /university/research/:id/supervisors
  (FR-004, FR-018, US-77.2). Uses evaluateSupervisionAssignment and
  bindSupervisionApproval; the helper moved from src/common to
  src/university. Migration 20261110124042_research_supervisor_assignments.sql.
- Spec gaps for this slice (CTO to decide):
  a. No spec'd operation writes supervision_rules, staff_research_qualifications
     or supervisor_conflict_declarations. The assignment reads them and refuses
     with RESEARCH.RULE.NOT_CONFIGURED when no current rule exists.
  b. The assignment does not change research_projects.supervisor_id. The spec
     says the supervisor identity is unified; that is an open question.
  c. "Proposal reviewed" is read as a research_proposal_versions row for the
     bound version with transition 'approved'. The spec does not name the rule.
  d. Dart projection (packages/dart-sdk) is not regenerated. It has no ethics or
     other research routes either, and university is not in the native profile
     (CTO 08:04).
- Still open from the helper list: research-authority.helper (6 exports),
  research-capstone.helper (5), research-examination.helper (8),
  research-result-publication.helper (2), supervisor bindSupervisionApproval
  wired; admitCapacityRequests is the reference model and has no caller.
- FR-006 through US-77.12 rows beyond the helper wiring are not re-verified here.

## Round 2 (CTO 09:27 and later)

- FR-016 / US-77.9 done: POST /university/research/:id/results (Graduate board
  capability research.result.issue). Migration 20261110124048_research_results.
  Spec gaps:
  a. No graduation rule table is named in the data model. The award projection
     reads a null rule, so every result records award_projection
     "rule_not_configured" and grants no award.
  b. The decision the result issues against is read as an approved row in
     research_proposal_versions. The spec does not name the examined decision that
     a result consumes (open question for the CTO).
  c. research.result.issue and research.examiner.appoint are added to the
     capability vocabulary. No grant route exists (OWNER-GRANT-001).
- FR-012 / FR-013 done: POST /university/research/:id/examiners (Registrar
  capability research.examiner.appoint). Migration 20261110124055_research_examiner_appointments.
  Spec gaps:
  a. examiner_rules is versioned with NULL (undecided) fields and no default. No
     spec'd operation writes it, so every appointment refuses with
     RESEARCH.RULE.NOT_CONFIGURED until a rule row is configured (owner/LB-07).
  b. The spec names no source for detected related persons. The check uses declared
     relations from supervisor_conflict_declarations only.
  c. examiner_appointments carries no submission_version: the spec lists it but does
     not say how a submission version is selected at appointment time.
  d. The examiner's external flag is taken from the request body. The spec does not
     say how externality is derived from the person.
- admitCapacityRequests (FR-018): the serial-order oracle moved into the spec file;
  the production arbitration is the service's FOR UPDATE lock.
- Still unwired helpers (no non-test caller): research-authority.helper (6 exports, in
  src/common), research-capstone.helper (5, in src/common), research-examination.helper
  (evaluateDefenceRecord, evaluateDefenceDecision, evaluateReviewState,
  evaluateCorrectionResubmission, DEFENCE_ATTENDANCE), and the spec API table has no
  capstone route (spec gap: capstone progression and award contribution have no
  operation; FR-020/021/US-77.12 remain open).
# PR notes: feature/p5-s23-20261110

## Test-count quotes

- Commit 047f59890 (feat(library): bind licence seat grant and release to intent_id, FR-003): the test counts quoted in its commit message were not verbatim jest output. Do not rely on them.
- Verbatim jest line for the seat-intent and licence specs, run this round with `npx jest src/library/library-seat-intent-fr-003.spec.ts src/library/library-licences-us-23-3.spec.ts --maxWorkers=3`: `Tests:       13 passed, 13 total`
- US-23.4 spec, run this round with `npx jest src/library/library-reservations-us-23-4.spec.ts --maxWorkers=3`: `Tests:       12 passed, 12 total`
- US-23.7 spec, run this round with `npx jest src/library/library-losses-us-23-7.spec.ts --maxWorkers=3`: `Tests:       12 passed, 12 total`
- Verbatim jest lines for the dual-read (US-23.5, FR-017) and US-23.7 correction specs, run this round: `npx jest src/library/library-loan-fr-017.spec.ts src/library/library-loan-dual-read-us-23-5.spec.ts --maxWorkers=3` gives `Tests:       17 passed, 17 total`; `npx jest src/library/library-losses-us-23-7.spec.ts --maxWorkers=3` gives `Tests:       16 passed, 16 total`.
