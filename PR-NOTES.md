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
- FR-007 vocabulary done (79c8ee92e): the closed capability ids live in backend/src/common/capabilities/counseling.capabilities.ts (const array + type); the service handles are checked against it. No shared capability file is edited; the CTO adds the barrel on merge.
- FR-007 legacy routes done (e8fb47847): /counseling/sessions, /welfare-records and /statistics no longer use COUNSELING_ROLES. Each handler declares one capability (counseling.session.read|write, counseling.welfare.read|write, counseling.statistics.read) through CounselingCapabilityGuard, which scopes the request to the schools holding the grant (CounselingCapabilityService.organizationsWith) and refuses with no grant. Assignment: a session belongs to the staff member who is its counselor (staff.user_id = caller); list, history, statistics, upcoming, create, update, complete, cancel, notes and follow-up touch only the caller's own sessions. A welfare record has no assignee, so its predicate is the capability's school scope over the learner's school; the welfare status update was tenant-only and now checks the school. COUNSELING_ROLES stays exported because the students-profile and disciplinary controllers outside this feature still use it.
- FR-008 legacy gaps closed (6ac89f841): the statistics read is audited; a refused session or welfare record audits scope only (session_denied, welfare_denied).
- FR-003 recipient projection done (2aaa156ab): a request may name recipient_principal_id (nullable column, migration 20261110165252, no default); GET /counseling/disclosures/received returns, behind counseling.disclose.receive, only APPROVED disclosures addressed to the caller in their capability schools, with reason, recipient, lawful basis, fields and decision time. Pending, rejected, other principals' and name-only disclosures add nothing. Spec FR-003 covers the unchanged-case (rejected adds nothing).
- Students unique key: idx_students_tenant_org_identity (tenant_id, organization_id, id) already exists (20260902090000, 20261020000100) and is what the referral learner FK references; a new index would duplicate it, so none was added.
- FR-006 done (9554cc29a): support plan versions (PUT); one recipient-specific share to a class teacher of the learner (POST), withdrawable once (DELETE); safety action (POST) that reads no share row; reassignment withdraws the outgoing assignee's live shares in the same transaction.

NOT DONE
- The legacy routes stay in the artifact (profile-disabled, FR-009); the spec says they must be absent from a release artifact unless re-specified. The capability ids and the assignment meaning used for them (session = its counselor; welfare = school scope; statistics = own sessions) are this round's fail-closed reading, not a spec mapping.
- Legal hold lift: not built (CTO decision, 2026-11-10: no lift route; the spec names no authority).

LB-34 (rate limits)
No new limit values. Tiers used: referral create 20/min; case open, reassignment, note, plan, share, withdrawal and safety writes 60/min; disclosure and hold writes, and policy draft and publish, 10/min; GET 120/min as already in the spec table. The existing AppThrottlerGuard tiers are the enforcement point. The spec gives no limit for case open, share, withdrawal or policy publish; the nearest listed tier is used and is provisional until LB-34 calibrates it.

IDEMPOTENCY
The global IdempotencyInterceptor acts only when a header is present. CounselingIdempotencyGuard makes Idempotency-Key explicit on every effectful counseling route: referral create, note append, disclosure request and decision, hold place and release, policy draft and publish, case open, reassignment, plan save, share, withdrawal and safety action. Specs prove the guard metadata on each route. Replays are bound to a stored request digest; a different body under the same intent_id is 409 COUNSELING.INTENT.CONFLICT.

ERROR CODES (registered in backend/src/common/errors/error-codes.ts)
COUNSELING.POLICY.DRAFT_NOT_FOUND (404), COUNSELING.ASSIGNEE.NOT_IN_SCHOOL (422), COUNSELING.RECIPIENT.NOT_RELATED (403), COUNSELING.SUPPORT_ACTION.NOT_FOUND (404). The intent conflict code is COUNSELING.INTENT.CONFLICT (409), as the spec names it; the CTO text IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST is not used by these routes.

OPEN QUESTIONS FOR THE OWNER
0. Legacy capability mapping (new): the spec names no capability for sessions, welfare records or statistics. counseling.session.read|write, counseling.welfare.read|write and counseling.statistics.read are provisional ids. A scheduler who books a session for another counselor is refused (counselor_id must be the caller's own staff id); the spec does not say who may assign a session. Outside this feature, /students/{id} counseling routes (students-profile.controller) and the disciplinary-counseling routes still use COUNSELING_ROLES; FR-007 says no counseling operation may be role-gated, but they are not in this feature's API table.
1. OWNER-GRANT-001 (open): every capability-gated operation is refused until decided. No grant source exists.
2. Legal hold: the spec names a legal hold but not who may set or lift it. Setting stays under the hold capability; no lift route exists.
3. Separation of duty for policy publication: the spec states separation only for disclosure decisions. The draft and publish capabilities are separate, but the publisher may be the drafter. Enforce it or not?
4. Policy values not modelled: the spec lists retention_rules and reporting_duties on counseling_policy_versions. No values are decided, so neither column exists.
5. Disclosure recipient: the spec's recipient is text. recipient_principal_id is an additive optional field (this round) so a recipient principal can be projected to; the spec defines no recipient identity, no capability for receiving (counseling.disclose.receive is provisional) and no rule for a recipient outside the school's staff.
6. Referral relationship: "class teacher or equivalent" is implemented as class_sections.class_teacher_id for the learner's enrolment. Other equivalent relationships are not modelled.
7. Safety action codes: the spec names no closed code list. The safety route accepts an upper-snake code of the shape A-Z and underscores, and no relationship is required for the recipient. Both need an owner decision.
8. shared_until: the column exists; nothing sets it. The spec gives no expiry rule.
9. Consent change: a changed consent is recorded by withdrawing the share (DELETE). No consent-change job or queued share exists, so a queued share is never suppressed (there is no queue).

GATE STATUS (checked in this round)
- check-migration-order.mjs: PASS (262 migrations at HEAD, 8 added vs merge base).
- check-migration-rls.mjs: FAIL, pre-existing from earlier rounds on this branch, not from this round's migrations. Two files, 20261110145311 and 20261110151701, use dynamic DROP POLICY in a DO loop, which the gate refuses; six counseling tables (case_assignments, case_note_versions, cases, disclosures, policy_versions, referrals) show no-rls because their RLS is set only inside those loops. Fixing needs either an edit to an existing migration (not permitted to workers) or a decision on the legacy list (size-pinned at 8). The three new tables added this round use literal DDL and do not appear.
- openapi.json: regenerated with swagger:export (placeholder env) after each controller change, including this round's received-disclosures route and legacy summaries.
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
- 20261110165252_counseling_disclosure_recipient.sql
