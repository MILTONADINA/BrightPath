PR NOTES: counseling confidentiality (features/feature-10-counseling.md)
Branch feature/p5-f10-20261110 (PR to dev). Release profile still admits no counseling operation (FR-009): every new route answers 404 RELEASE.OPERATION.DISABLED at runtime.

ROW STATUS
- FR-009 done (f138cd848): profile guard on every counseling route.
- FR-008 done (8abe6e11f, f3ea757b4): profile and RolesGuard denials audited with operation and scope only, via CounselingDenialAuditFilter on every counseling controller.
- FR-001 and FR-007 done (b040e03df): append-only note versions; capability plus current assignment.
- FR-004 and FR-002 done (2dbe7065a): minimum-data referral route with capability plus class-teacher relationship; referrer status-only projection; intent replay; referral learner, reason and status_at columns.
- FR-003 done (4687ffa3b): disclosure request and decision; policy version record with no default; separation of duty; immutable decided rows.
- FR-005 done (5a33dfde6): safeguarding holds as their own partition; legal-hold refusal; release by authority reference.
- FR-006 NOT STARTED: support plan, per-recipient share, share withdrawal on consent or assignment change, safety action.
- CTO item NOT DONE: legacy /counseling/sessions, /counseling/welfare-records and /counseling/statistics still use COUNSELING_ROLES. They must be converted to capability plus assignment checks and stay profile-disabled.

LB-34 (rate limits)
Every new route uses the throttle numbers already in the spec table (referral create 20/min; note, plan and safety writes 60/min; disclosure and hold writes 10/min; GET 120/min). No new limit values were introduced. The existing AppThrottlerGuard tiers are the enforcement point.

IDEMPOTENCY
The global IdempotencyInterceptor acts only when a header is present. CounselingIdempotencyGuard makes Idempotency-Key explicit on every effectful counseling route (referral create, note append, disclosure request and decision, hold place and release). Specs prove the guard metadata on each route. Replays are bound to a stored request digest; a different body under the same intent_id is 409 COUNSELING.INTENT.CONFLICT.

ERROR CODE NOTE
The CTO round text names IDEMPOTENCY_KEY_REUSED. The spec names COUNSELING.INTENT.CONFLICT (409) for that case, and the code uses the spec name.

OPEN QUESTIONS FOR THE OWNER
1. OWNER-GRANT-001 (open): every capability-gated operation is refused until decided. No grant source exists.
2. Legal hold: the spec names a legal hold but not who may set it or lift it. PlaceHoldDto carries an optional legal_hold flag; no lifting route exists, so legal holds are permanent in this round.
3. Separation of duty: the policy row carries the flag; no policy-publish route exists, so disclosure operations stay refused (COUNSELING.POLICY.ABSENT) until a competent authority publishes a version through a reviewed path.
4. Disclosure recipient projection: the spec says a rejected disclosure leaves the recipient projection unchanged. No recipient projection exists yet, so the approved disclosure records the decision only.
5. Referral relationship: "class teacher or equivalent" is implemented as class_sections.class_teacher_id for the learner's enrolment. Other equivalent relationships are not modelled.
6. learner_id on counseling_referrals has no FK because students has no (tenant, organization, id) unique key. The service predicates tenant and school on every read.

P3 SURFACES (LB-08, skipped)
Applicant, guardian, student and payer-facing counseling surfaces are out of scope for this round.

MIGRATIONS (rollback is manual and owner-authorised on empty tables)
20261110151134_counseling_referral_minimum.sql, 20261110151701_counseling_disclosure.sql, 20261110152441_counseling_safeguarding_hold.sql. Each is additive; none edits an existing migration.
