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
- 20261110151134_counseling_referral_minimum.sql
- 20261110151701_counseling_disclosure.sql
- 20261110152441_counseling_safeguarding_hold.sql
- 20261110154304_counseling_referral_learner_fk.sql
- 20261110154949_counseling_policy_publish.sql
- 20261110160937_counseling_case_open_reassign.sql
- 20261110161733_counseling_support_plan.sql
