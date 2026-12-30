# PROFILE-R2 packet status on dev 3e69f3e717 (2026-12-02)

Status: DRAFT evidence. Docs only. Nothing is signed, accepted, marked done or settled here.
Tree: dev 3e69f3e717 (merge of PR #848, batch 50). Branch docs/r2-rebind-20261202.
Supersedes the verdicts in docs/evidence/profile-r2-packet-status-20261201.md (dev f98e643dc4) where they differ.
Method: every citation below was grepped or read on 3e69f3e717 in this session. Test counts are from the batch 50 record or from grep, and were NOT re-run here (no jest, vitest, flutter or build run for this note).
Companion: docs/product/receipts/PROFILE-R2-REBIND-PROPOSAL-20261202.md (digests and proposed section 5/10 text).

Verdict key: CLOSED-BY-ENGINEERING (evidence named); OPEN-ENGINEERING (bounded gap named); OPEN-INDEPENDENT-REVIEW; OWNER-SIGNATURE-ONLY.

## 1. The eight section 8 items

Item 1. Six row-50/51/55 classifications, 13 new-control cells, durable per-ID receipts, D1-D3.
Verdict: OPEN-ENGINEERING (durable per-ID receipts) and OWNER-SIGNATURE-ONLY (D1-D3).
Evidence on this tree: register lines 790, 791, 792 and 793 each hold 13 PENDING cells (python csv parse of docs/product/PRODUCT_REQUIREMENT_REGISTER.csv). The per-ID traceability file is still a draft (docs/product/receipts/PROFILE-R2-PER-ID-TRACEABILITY-DRAFT.md:5). No batch 50 commit touched the register or the receipt (git diff --name-only f98e643dc4 3e69f3e717 over docs/product/PRODUCT_REQUIREMENT_REGISTER.csv and docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md is empty).
Authority for the three duty-separation catalogue rewordings: the brief cites "the owner's decision of 2026-11-30 19:47 CST (\"Reword to match the spec\")". That phrase does NOT appear anywhere in the repository on this tree (git grep -i over all paths, and git log --all -S, both empty). The only 2026-11-30 19:47 CST owner entry is docs/evidence/r2-subject-effective-dates-20261130.md:3, \"Build subject effective dates\", which is a different decision. The rewording authority is therefore NOT VERIFIED and is not relied on. See section 2.
Remaining: the owner's D1-D3 answers and engineering's durable receipts for the 16 register cells, after those answers.

Item 2. Rows 16/17 AC-005 and AC-006 evidence and durable receipts.
Verdict: OPEN-ENGINEERING (durable receipts) and OWNER-SIGNATURE-ONLY (row 17 AC-006 wording, if the owner disputes it).
Evidence on this tree: the specs exist, backend/src/locale-policy/locale-policy.AC-005.replay.spec.ts and backend/src/locale-policy/locale-policy.AC-006.school-date.spec.ts. Batch 50 did not change backend/src/locale-policy (git diff --name-only f98e643dc4 3e69f3e717 -- backend/src/locale-policy is empty). The 18 passing tests recorded on 12-01 were not re-run here.
Register lines 5 (BP-ACADEMIC-LEVEL-001) and 6 (BP-ACADEMIC-SUBJECT-001): AC-005 and AC-006 cells are PENDING (index 13 and 14 of the row; both still PENDING).
Remaining: durable receipts for AC-005 and AC-006 on rows 16 and 17. Canonical PENDING stays until those exist.

Item 3a. K14-F17 learner status set decided as platform defaults.
Verdict: OWNER-SIGNATURE-ONLY (confirmation of answer-sheet questions 14, 15 and 17).
Evidence on this tree: the answer sheet now states the set (docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md, section 15 answer line: platform default, versioned, policy version 1, learner statuses active, admitted, enrolled). Code: backend/src/enrolment-create/enrolment-prerequisite-policy.helper.ts:14 (ENROLMENT_PREREQUISITE_POLICY_VERSION = 1) and :20-24 (statuses 'active', 'admitted', 'enrolled').
Caveat unchanged: the set is a delegated platform default, not an owner or school-approved list (OWNER_DECISIONS_2026-10-07.md:713 says only "whose status permits a membership in the period").

Item 3b. One versioned default (policy v1) for single, batch and promotion.
Verdict: CLOSED-BY-ENGINEERING for the promotion path; the onboarding gate question remains for review.
Closing commit: 8fd9b6b0de "fix(enrolment): gate promotion memberships on the policy-v1 prerequisite", merged to dev in PR #848 (merge 3e69f3e717).
Evidence on this tree: backend/src/enrollments/enrollment-promotion-prerequisite.helper.ts:34 calls assertPublishedPrerequisitePolicy and :49 filters with learnerStatusPermitsMembership. Test file backend/src/enrollments/enrollment-promotion-prerequisite.spec.ts (batch 50 record: 10 tests; grep finds 7 it()/test() call lines; not reconciled, not re-run here). The promotion files (enrollments-promotions.service.ts, enrollment-batch-promote.helper.ts) contain no loadPublishedPolicy reference (the loadPublishedPolicy hits on 3e69 are only in backend/src/enrollments/enrolment-batch/*, the row 55 path).
Bulk path: backend/src/enrollments/learner-batch/learner-batch.service.ts:127 calls assertBatchPolicy (was :123 on f98e643dc4). Single path: backend/src/enrolment-create/enrolment-create-transaction.helper.ts:45 throws prerequisiteNotConfigured when no published policy.
Open for review (not a finding): backend/src/learner-onboard/learner-onboard.service.ts:93 loads the published policy and :98 throws prerequisiteNotConfigured, although onboarding creates no membership (item 4). The independent review asked whether this call should remain.

Item 3c. Resolve AC 0470-R04 by keeping both routes.
Verdict: OPEN-INDEPENDENT-REVIEW (the written review). Engineering part for the existing-roster route is CLOSED-BY-ENGINEERING with the limits named below.
Engineering evidence: commit 23060d83f6 "test(enrolment): prove the EXISTING_ROSTER route end to end". Spec backend/src/enrolment-create/BP-ENROLMENT-CREATE-001.existing-roster.spec.ts (describe at :143). Batch 50 review follow-ups record it proves: same-school learner with an active, admitted or enrolled status, published policy v1 and an authorized EXISTING_ROSTER prerequisite gives exactly one membership; replay writes nothing new; other-school learner, withdrawn learner, unpublished policy and a consumed prerequisite each refuse with no write.
Still NOT VERIFIED or open (from docs/evidence/r2-review-followups-20261201.md section A and the independent review section 2):
- closed or ended calendar period refusal: NOT_PROVEN (backend/src/enrolment-create/BP-ENROLMENT-CREATE-001.period-state.NOT_PROVEN.spec.ts; no period-state vocabulary on the platform);
- other-school refusal carries no machine code (NotFoundException);
- concurrency and HTTP/controller layer for the existing-roster route not covered.
- backend/src/enrolment-create/FR-022.spec.ts:20 still cites BP-BLUEPRINT-0470-R04-AC-001 (grep on 3e69f3e717).
- docs/product/PRODUCT_SPEC.md:10316 keeps the unqualified admissions-only wording (BP-BLUEPRINT-0470-R04-AC-001 ... "require the separate human decision, offer and capacity"); feature-96 line 109 states the explicit OR. No governed qualification is recorded.
Remaining: a written independent review of the admissions transitions naming both routes, and a governed qualification of PRODUCT_SPEC:10316.

Item 3d. Independently reclassify BP-ENROLMENT-CREATE-001 REJECT.
Verdict: OPEN-INDEPENDENT-REVIEW.
Evidence on this tree: register line 40 reads APPROVED_REQUIREMENT with AC-005 and AC-006 cells PENDING. No independent reclassification record is in the repo. The independent review's own proposal (ACCEPT_WITH_CHANGES at requirement-design level, PARTIAL implementation evidence) is a proposal, not a disposition, and it states that the parent REJECT stands canonically (independent review section 3).

Item 4. Row 50 learner-only and row 51 batch; row 55 separate enrolment batch; absent effects.
Verdict: OPEN-ENGINEERING (residual items below). The learner-only service route is engineering-closed by tests; the owner duplicate-key and data-class questions remain OWNER-SIGNATURE-ONLY.
Engineering evidence (commits on 3e69f3e717, each an ancestor of this tree):
- 997c4f8edc (row 50 learner-only onboarding, on f98 lineage, creates no membership): backend/src/learner-onboard/learner-onboard-write.helper.ts.
- 3b1b08ee6d "fix(learner-batch): stop onboarding placements; service absence, bounds and replay tests prove learner-only effects": the learner-only item writer is selected at backend/src/enrollments/learner-batch/learner-batch.service.ts:79 and :140 (learnerOnly: true). Migration supabase/migrations/20261201152000_learner_batch_placement_optional.sql (authored; placement made optional).
- 02d5f57ad4 (shared atomic effect extraction) and 8af83a02b0 "fix(enrolment-batch): add missing row-55 route; denial, drift, bounds and replay tests prove isolated memberships": row 55 is a separate controller at backend/src/enrollments/enrolment-batch/enrolment-batch.controller.ts; each item calls createEnrolmentInTransaction at backend/src/enrollments/enrolment-batch/enrolment-batch-item.helper.ts:106. Migration supabase/migrations/20261201160000_separate_enrolment_batch.sql; supabase/migrations/20261201170000_learner_batch_committed_effect_by_kind.sql also present.
- d0813a565b "fix(learner-batch): a committed learner-only item was refused by the real schema" (review finding on #848).
Residual, stated plainly:
- The legacy composite writer still exists: backend/src/enrollments/learner-batch/learner-batch-item-commit.helper.ts:195 calls tx.student_enrollments.create inside decideItem, which runs only when ctx.learnerOnly is falsy (:77-79). The learner-batch service always passes learnerOnly: true (:79, :140). The writer is therefore not reached on the row 51 route, but it was not removed, and the feature-96 assertions that expect the legacy enrolment remain (batch 50 record: retained, not moved to row 55).
- The batch 50 checkpoint record (docs/evidence/r2-row51-row55-split-20261201.md, "Remaining gaps") named three open items at its last state: (1) contract battery G3.6 census expected zero unresolved bindings, received five; (2) check-restore-note-dependencies reported two R1 dependencies on 20261110124431; (3) period-state NOT_PROVEN for the shared create helper. Commit be36f2b667 (restore-note declarations) and the later regenerations were recorded as resolving some of these. Their current state was NOT re-run here (node and jest gates are outside this task).
- Row 55 ends in backend/src/enrollments/enrolment-batch/ with a shared create helper; the period-state gap is shared with single enrolment.
- Onboarding gate retained at learner-onboard.service.ts:93-98 (item 3b).
Owner items: Q12 (single-entry duplicate key) and Q13 (data class, answer-sheet question 13) remain unanswered. Row 55 cannot be enabled while its parent BP-ENROLMENT-CREATE-001 is REJECT (register line 40 and answer sheet question 11).

Item 5. Row 9 staff exit: scope, reason, audit, sibling grants, globallyDisabled/tenantWide.
Verdict: CLOSED-BY-ENGINEERING for the audit, reason and sibling-grant evidence; the row stays PARTIAL with scope_gap until OWNER Q22.
Closing commit: 28e1907293 "test(staff): pin the school-scoped exit audit rows and the sibling grant (row 9)". Spec backend/src/staff/staff-offboarding.school-exit-audit.spec.ts (3 tests per batch 50 record, exact changes via toEqual, reason absent from every audit write, sibling-grant user_roles deleteMany limited to the school; profiles.updateMany and revokeAllUserSessions not called).
Still open: backend/src/staff/staff-offboarding.helper.ts:325 "if (globallyDisabled || scope.tenantWide)" is unchanged; sessions for a school-scoped exit are not revoked globally. Unconditional session termination is not claimed (receipt question 22).
Owner: Q22 (confirmation of delegated Q1-Q3 separately).

Item 6. BP-RECON-001 added requirement and AC review; admission tuples; G-3 and G-4.
Verdict: OPEN-ENGINEERING and OPEN-INDEPENDENT-REVIEW.
Evidence: grep -c 'BP-RECON-001' docs/product/PRODUCT_REQUIREMENT_REGISTER.csv returns 0 on 3e69f3e717 (python csv parse also 0). BP-RECON-001 appears in 10 docs files and no register row. The requirement and AC are at docs/product/PRODUCT_SPEC.md:577 (BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001) and :714 (BP-RELEASE-PRE-PRINCIPAL-RESPONSE-AC-001). Register line 793 carries that control (13 PENDING cells).
Engineering for G-4: commit eb398d1d6a "test(auth): count pre-principal sign-in, refresh and logout effects and their replay and concurrency". Spec backend/src/auth/adr007-preprincipal-effect-cardinality.spec.ts (9 tests per batch 50 record). It drives the real BFF session store over an in-process model written by hand from supabase/migrations/20260906020000_durable_bff_sessions.sql. Model-layer only: NOT PostgreSQL.
Still NOT VERIFIED: real PostgreSQL behaviour of the bff_* functions; lost-response recovery for login, refresh and logout; cross-connection concurrency; sign-in concurrency creates two sessions (CREATED x2), and whether sign-in needs a single-effect rule is an owner decision; concrete first-school admitted tuple set and digest D; contract issuer independence; exact deployment artifact response and key evidence; owner allocation of G-4 (register line 793).
G-3: backend/src/auth/adr007-preprincipal-account-oracle.spec.ts and backend/src/auth/adr007-preprincipal-refresh-unclassified.spec.ts exist. They are diagnostic attack proofs, not exhaustive cross-school or cross-account release evidence.

Item 7. Owner state of the 27 signing questions.
Verdict: OWNER-SIGNATURE-ONLY.
Evidence: the answer sheet has 5 "OWNER ANSWER" lines (grep -c on 3e69f3e717). Question 27 was answered as provenance in d77666b4c5, which is an ancestor of this tree. Questions 1-4 owner provenance; 14, 15, 17 delegated platform defaults; 5-13, 16, 18-26 recommendations awaiting signature; 27 restrictive default stands until a value is recorded.
The answer sheet bytes on 3e69f3e717 are eacd930faa4a3d60cdd508af88e9964d57a4407b20acecf1a982ee16808e2df2 (unchanged since d77666b4c5).

Item 8. Canonical integration, section 5 verification, R1 erratum, owner's signed commit.
Verdict: OPEN-INDEPENDENT-REVIEW and OWNER-SIGNATURE-ONLY.
Evidence: docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md:3 still reads "Status: DRAFT — NOT SIGNED". Section 5 on this tree: 22 of 23 inputs equal their bound values; row 8 (backend/src/release-catalogue/release-catalogue.entries.ts) differs again since the 12-01 proposal (see the rebind proposal). Section 10 digest 70bade7c... is stale. The R1 erratum (docs/product/receipts/profile-r1/ERRATA-2026-11-25.md) is on dev.
Reconcile check on this tree: CHECK OK (exit 0). Its stored inputs block still shows R1-R4 match False (known; not a control failure).

## 2. Independent review NOT VERIFIED points carried forward (docs/evidence/profile-r2-independent-review-20261201.md)

Row 8 semantic acceptance (review section 1). The 12-01 review was on f98e643dc4. On 3e69f3e717 the catalogue file changed in two further commits, 6787de2d52 and 8af83a02b0 (git log f98e643dc4..3e69f3e717 -- that file), both in the row 55 route. Batch 50 did NOT change any of the entries the review flagged. Still NOT VERIFIED and open:
- finance.settlement.record_manual (duty now: correction/reversal preparer may not decide that correction/reversal; the removed text was "the recording preparer cannot approve the correction or reversal of the same settlement"): NOT VERIFIED as scope-neutral. Not closed by batch 50.
- aid.policy.publish (removed blanket publisher prohibition for a non-applicant, non-conflicted reviewer): NOT VERIFIED. Not closed by batch 50.
- finance.fee_item.create (creator restriction replaced by fee-policy draft creator/last-editor restriction): NOT VERIFIED. Not closed by batch 50.
- finance.reversal.list (new read, entry added by f5a5863a0e): full finance authorization and test conformance NOT VERIFIED. Not closed by batch 50.
- Seven further object-form entries are new since the canonical receipt and were not in the 12-01 review or proposal: aid.award.sponsor_link, aid.award.sponsor_link_revoke, aid.credit.sponsor_read, finance.plan_referral.create, finance.plan_referral.read, finance.plan_referral.revoke, finance.reversal.list. NOT VERIFIED.
- Seven pre-principal entries changed scope_kind and gained authentication_class (commit f614b9c4e4): meta.health.liveness, meta.health.readiness, meta.version_policy.check, auth.bff.web_session_login, auth.bff.web_session_status, auth.bff.web_session_refresh, auth.bff.web_session_logout are now scope_kind CONTROL_PLANE, PUBLICATION or TENANT (not PRE_PRINCIPAL). Their control semantics are NOT VERIFIED here. public.lead.contact_submit and auth.oauth.provider_callback keep scope_kind PRE_PRINCIPAL.
- Reviewer independence (review checklist item 10 and "different engine NOT VERIFIED"): NOT VERIFIED.
- The 5 enrolment.existing_batch.* entries (validate BOUNDED_GRAPH max 1500; commit BOUNDED_GRAPH max 100; read NONE; items NONE; cancel ZERO_OR_ONE) are added and bind BP-ENROLMENT-BATCH-001 with acceptance BP-ENROLMENT-BATCH-AC-001. Listing them does not admit a manifest (batch 50 record). NOT VERIFIED as admitted.

Item 3c, 3d, 6, G-4 and the other review points: carried in section 1 above, each with the review's NOT VERIFIED or OPEN text.

Review checklist item 9 (promotion code has no loadPublishedPolicy reference): on 3e69f3e717 the promotion files have no reference. The earlier 12-01 claim that promotion was ungated is out of date (item 3b).

## 3. Owner-only and governed items that no batch 50 commit closed

- Q12 single-entry duplicate key; Q13 data class; Q22 staff exit; Q25-27 storage and data (Q27 provenance only); D1-D3 (row 12 AC-006, row 14 AC-008, row 15 AC-009); Q8 (G-3 scope); Q9 (G-4 explicit entry); sign-in single-effect rule.
- The three catalogue duty-separation rewordings: the cited authority is not present on this tree (section 1, item 1).
- Receipt text still carries older Q27-open wording: PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md:457-458 and :492 (grep line numbers on 3e69f3e717). Rebinding bytes does not repair that inconsistency.

## 4. Limits

No signature, no ADR edit, no register cell edit, no canonical receipt edit, no sign script run, no jest, vitest, flutter, build, node gate or production or live-service command run for this note. Digests are sha256 of git show 3e69f3e717:<path> bytes (see the companion proposal).
