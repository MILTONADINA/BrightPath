# PROFILE-R2 packet status on dev f98e643dc4 (2026-12-01)

Status: DRAFT evidence. Docs only. Nothing is signed, accepted or marked done here.
Branch: docs/r2-packet-rebind-20261201 (clean copy of dev f98e643dc4).
Supersedes the item list in docs/evidence/profile-r2-readiness-20261130.md where they differ; section 6 lists the corrections.

Verdict key: CLOSED-BY-ENGINEERING (evidence below); OPEN-ENGINEERING (bounded task named); OPEN-INDEPENDENT-REVIEW; OWNER-SIGNATURE-ONLY.

ADR-007 status: the file says "- **Status:** Proposed. This is an implementation contract, not evidence that release authority exists and not authorization for any production profile." So "ADR-007 accepted" is not true on this tree. Acceptance is owner-only (TRUST-R2, RC-8).

## 1. The eight section 8 items

Item 1. Six agreed row 50/51/55 classifications and 13 new-control cells, durable per-ID receipts, D1-D3.
Verdict: OPEN-ENGINEERING (durable receipts) and OWNER (D1-D3).
Evidence: the register still has 13 PENDING cells on each of rows 790-793. The per-ID traceability file is a draft that says it "is not a durable decision receipt" (docs/product/receipts/PROFILE-R2-PER-ID-TRACEABILITY-DRAFT.md:5).
Remaining: a durable receipt for the 16 register cells, after D1-D3 are answered.

Item 2. Rows 16/17 AC-005 and AC-006 evidence and durable receipts.
Verdict: OPEN-ENGINEERING (receipts) and OWNER (row 17 AC-006 wording, if the owner disputes it).
Evidence, run in this session: locale-policy.AC-005.replay.spec.ts and locale-policy.AC-006.school-date.spec.ts, 18 tests, all passing. AC-005 titles cover level-structure and subject create, supersede and archive lost-response replay (lines 90-298). AC-006 titles cover level and subject school-date reads (lines 56-265).
History: commit f06a4632e8 recorded row 16 AC-006 as PARTLY and row 17 AC-006 as a conflict with "no code". Commit f8a55a4375 later added subject effective dates and "Rows 16 and 17 school-date reads" to the catalogue. This review did not re-verify row 16 AC-006 beyond the passing tests.
Remaining: durable receipts for AC-005/AC-006 on rows 16 and 17. Canonical cells stay PENDING until those exist (PROFILE-R2 receipt section 8 item 2).

Item 3a. K14-F17 learner status set decided as platform defaults.
Verdict: OWNER-SIGNATURE-ONLY (confirmation of answer-sheet questions 14, 15, 17).
Evidence: docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md:188-196 now enumerates the set: "learner statuses `active`, `admitted`, `enrolled` permit a new membership". The code matches: backend/src/enrolment-create/enrolment-prerequisite-policy.helper.ts:20-24 and ENROLMENT_PREREQUISITE_POLICY_VERSION = 1 at :14.
Caveat: the readiness record said no list existed. That is out of date. The list is a delegated engineering default, not an owner or school-approved list. OWNER_DECISIONS_2026-10-07.md:713 only says "whose status permits a membership in the period".

Item 3b. One versioned default (policy v1) for single, batch and promotion.
Verdict: OPEN-ENGINEERING (promotion path only).
Evidence, run in this session: feature96-FR-007.bulk-prerequisite.spec.ts and feature96-FR-007.commit-refusal-retry.spec.ts, 9 tests, passing. Bulk: backend/src/enrollments/learner-batch/learner-batch.service.ts:123 calls assertBatchPolicy before the lease. Single: backend/src/enrolment-create/enrolment-create.service.ts:63-68. Onboarding still calls the gate at backend/src/learner-onboard/learner-onboard.service.ts:93-98, although onboarding now creates no membership (see item 4); that call is a question for review, not a finding.
Gap: a grep for loadPublishedPolicy, learnerStatusPermitsMembership and prerequisiteNotConfigured over backend/src/enrollments/ returns no promotion file (enrollments-promotions.service.ts and enrollment-batch-promote.helper.ts). The readiness claim that bulk has zero gate references is out of date.
Bounded task: add the policy-v1 gate to the promotion path that creates memberships, with a test in the promotion spec family.

Item 3c. Resolve AC 0470-R04 by keeping both routes.
Verdict: OPEN-INDEPENDENT-REVIEW.
Evidence: backend/src/enrolment-create/FR-022.spec.ts:20 still cites BP-BLUEPRINT-0470-R04-AC-001. The test at :188 "keeps a deliberate decision kind such as ACCEPTED_OFFER admissible" (10 FR-022 tests pass). No recorded resolution exists in docs (grep for 0470-R04 lists the readiness and receipt files only).
Remaining: a written review of the admissions transitions, with the two routes kept and named in the record.

Item 3d. Independently reclassify BP-ENROLMENT-CREATE-001 REJECT.
Verdict: OPEN-INDEPENDENT-REVIEW.
Evidence: register line 40 reads "BP-ENROLMENT-CREATE-001 APPROVED_REQUIREMENT PENDING PENDING" (AC-005, AC-006). No independent reclassification record was found in the repo. This review did not re-read RECLASS_COMPARISON_20261129.md for the REJECT wording.

Item 4. Row 50 learner-only: no membership, absent effects proven, batch path checked.
Verdict: OPEN-ENGINEERING (batch path and absent-effects proof) and OWNER (Q12, Q13; Q25-27 are answered as provenance, see item 7).
Evidence: membership creation was removed in 997c4f8edc ("learner-onboard creates no membership"). The helper states it: backend/src/learner-onboard/learner-onboard-write.helper.ts:44 "It creates no membership, prerequisite, guardian, payer, file, login or history." No direct enrolment_memberships.create exists in backend/src/learner-onboard/ or backend/src/enrollments/learner-batch/ non-spec sources (grep). The readiness record's finding (learner-onboard-write.helper.ts:95 create) is out of date.
Tests, run in this session: BP-LEARNER-ONBOARD-001.spec.ts, 37 tests passing. Titles include "commit creates the learner with minimum data and no membership" (:258) and "writes only its declared surface and never a guardian, payer, invoice, placement, email, marketing consent or role" (:355). BP-LEARNER-ONBOARD-BATCH-001.FR-006.minimum-learner-data.spec.ts, 4 tests passing.
Gap: no test was found that proves the batch path (row 51) creates no membership and no file, login or history effect. The learner-batch directory is the row 55 path (enrolment), and its membership creation goes through a helper this review did not trace.
Owner gap: Q12 (duplicate key) and Q13 (data class) are unanswered. Q25 and Q26 were implemented in 997c4f8edc (new migrations 20261130100100_learner_onboard_intents.sql and the enrollment-date-absent migration) after the provenance acceptance in 3026f4babb. Reviewer should confirm that order is acceptable.

Item 5. Row 9 staff exit: scope, reason, audit, sibling grants, globallyDisabled/tenantWide.
Verdict: OPEN-ENGINEERING (audit-row and reason assertion) and OWNER (Q22).
Evidence, run in this session: staff-offboarding.helper.spec.ts and staff-offboarding.organization-scope.spec.ts, 21 tests passing. Sibling grant: "a surviving sibling grant leaves the sibling-school session active" (staff-offboarding.organization-scope.spec.ts:200); "preserves other-school sessions and assignments when a grant survives" (:123). The revoke condition is backend/src/staff/staff-offboarding.helper.ts:325 "if (globallyDisabled || scope.tenantWide)".
Gap: neither spec asserts the reason or the audit row for a school-scoped exit (grep for audit and reason in that spec returns no match). Commit 1eea0cbac8 says the exit audit "names the transition and scope kind, never the reason", but no test was located.
Row 9 stays PARTIAL/scope_gap until Q22 is answered.

Item 6. BP-RECON-001 added requirement and AC review, admission tuples, G-3/G-4.
Verdict: OPEN-ENGINEERING and OPEN-INDEPENDENT-REVIEW.
Evidence: grep -c 'BP-RECON-001' docs/product/PRODUCT_REQUIREMENT_REGISTER.csv returns 0. BLUEPRINT.md contains no BP-RECON text (grep count 0). BP-RECON-001 appears in 10 docs under docs/, none of them a register row.
Bounded task: decide whether BP-RECON-001 needs a register row or only a review entry (the readiness record leaves this open; the documents do not say which), then do the review.

Item 7. Owner state of 27 signing questions.
Verdict: OWNER-SIGNATURE-ONLY.
Evidence: the answer sheet has 5 "OWNER ANSWER" lines (grep count, run in this session), up from 4. Question 27 was answered as provenance in d77666b4c5, which is an ancestor of HEAD (git merge-base --is-ancestor check, run in this session). Questions 1-4 are owner provenance; 14, 15, 17 are delegated platform defaults; 5-13, 16, 18-26 are recommendations awaiting signature.

Item 8. Canonical integration, section 5 verification, R1 erratum, owner's signed commit.
Verdict: OPEN-INDEPENDENT-REVIEW and OWNER.
Evidence: docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md exists on dev with "DRAFT — NOT SIGNED" text, and its section 5 binds 23 inputs. One input has changed (section 3 below). The section 10 digest is stale. ERRATA-2026-11-25.md is on dev.

## 2. reconcile.py --check

Command: python3 docs/product/release-profiles/k14-tools/reconcile.py --check
Output: CHECK OK (exit 0).

Caveat: --check only confirms that the stored outputs equal a fresh regeneration. It does not check the brief-v2 pins. The stored inputs block says match False for four inputs on this tree:
R1 False 13083608e885 44ff67b6052f (profile)
R2 False 1fcd65e4d1b8 34bd6adf9b24 (PRODUCT_SPEC)
R3 False 1eec1122bd5a 5d5cc38b3211 (register)
R4 False 7cb012e53415 af1b87eb724b (BLUEPRINT_RECONCILIATION.json)
R5 True. R6 has no pin.
The readiness record and the DRAFT receipt used the pre-amendment-set pins, so the "match" flags mean the brief-v2 pins are stale. They are not a CHECK failure.

## 3. Section 5 rebind (draft only)

Detail is in docs/product/receipts/PROFILE-R2-REBIND-PROPOSAL-20261201.md (table A, 23 rows; table B, section 10).

Changed inputs: 1 of 23.
Row 8, backend/src/release-catalogue/release-catalogue.entries.ts: bound 0c4c5361a11a, dev 855547ceb884. Caused by f8a55a4375 (feat(batch 48): ... subject effective dates). The same file also changed in f5a5863a0e (fix(finance): ... approver queue). Review of the change is open.
Section 10 answer sheet: bound 70bade7c…, dev eacd930f…. Caused by d77666b4c5 (Q27 provenance).

Two DRAFT-receipt values are not current: the DRAFT's section 1 "post-rebind" values for the profile (356a3f…), PRODUCT_SPEC (24f256…) and register (da27cf…) are the pre-amendment-set values that the canonical receipt says are no longer bound. Dev has 13083608…, 1fcd65… and 1eec11…. The DRAFT's SHIPPING_SCOPE value (70abc7…) does match dev.

## 4. Open decisions (what the documents say)

D1 (row 12, control AC-006). PROFILE-R2 receipt, question 5: "The sources do not decide; interim PENDING_OWNER blocks." Recommended answer, answer sheet: APPLIES. Documents do not decide. Recommendation: owner answers; N/A is valid only with a criterion-specific receipt (PRODUCT_SPEC.md:758-762).
D2 (row 14, AC-008). Question 6. "The sources do not decide allocation; APPLIES is retained restrictively." Recommendation: APPLIES.
D3 (row 15, AC-009). Question 7. "English-only is not itself an exclusion; APPLIES is retained restrictively pending the owner's answer." Recommendation: APPLIES.
Q12 (duplicate learner number). Receipt question 12: "S:1036 decides neither key nor repeated-number behavior." feature-96 line 116 gives the batch precedent: "duplicate against an existing learner reconciles to that learner when status permits, otherwise `conflicted`". Documents decide the batch case only; single entry is open.
Q13 (data class). Receipt question 13: "No source decides its intended meaning." Recommendation not stated as a decision.
Q22 (staff exit). Question 22 asks to confirm delegated Q1-Q3 separately. Documents do not decide the school-scope session question. The receipt's Q22 answer text says: "Confirmation does not claim unconditional school-scope termination" (PROFILE-R2 receipt, question 22).
K14-F17 status list. Answer sheet Q15 decided as platform default: "active, admitted, enrolled" (answer sheet :188-196; code at enrolment-prerequisite-policy.helper.ts:20-24). Documents before Q15 do not define a list. Recommendation: owner confirms the default in the signing packet, since the list is delegated.
BP-RECON-001 register row. The documents do not say whether a register row is needed. BLUEPRINT.md has no BP-RECON text. Receipt section 8 item 6 asks for "the added requirement/AC review".

## 5. Reviewer checklist (independent engine)

1. Check out f98e643dc4 (or the rebind commit). Run node scripts/check-masterpiece-lifecycle.mjs and python3 -B scripts/masterpiece/ledger_integrity.py --state scripts/masterpiece/state.json --root . . Expect both pass.
2. Run python3 docs/product/release-profiles/k14-tools/reconcile.py --check. Expect CHECK OK. Then read the stored inputs block and expect R1-R4 match False (this is known, not a failure).
3. For each of the 23 section 5 inputs, run git show <ref>:<path> | shasum -a 256 and compare with table A of the proposal. Expect exactly one change: row 8, 855547ceb884… Refutes the proposal if any other row differs, or if row 8 differs from the value in the proposal.
4. Run git show HEAD:docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md | shasum -a 256. Expect eacd930faa4a3d60cdd508af88e9964d57a4407b20acecf1a982ee16808e2df2. Refutes if it differs.
5. Check that the answer sheet has 5 "OWNER ANSWER" lines. Refutes if it has a different count.
6. Run the item tests in section 1 (commands in section 7). Expect the pass counts recorded here. A failing count refutes the matching verdict.
7. Confirm register rows 790-793 still hold 13 PENDING cells each. Refutes "CLOSED" for any cell that the proposal does not claim.
8. Confirm grep -c 'BP-RECON-001' docs/product/PRODUCT_REQUIREMENT_REGISTER.csv returns 0.
9. Confirm promotion code has no reference to loadPublishedPolicy. A reference would refute item 3b's gap.
10. Confirm row 8 review is independent of the engineer who wrote f8a55a4375.
11. Confirm no signature, Status line change or ADR edit appears in the commit. Any such change refutes the packet.

## 6. Corrections to the readiness record (2026-11-30)

Item 3b: bulk now gated (learner-batch.service.ts:123). Promotion still ungated.
Item 3a: the status list now exists in the answer sheet and in code.
Item 4: membership is removed from onboarding (997c4f8edc). The readiness's "membership still created" is out of date.
Item 2: row 17 AC-006 now has subject school-date tests (f8a55a4375). The readiness's "conflict" text is out of date.
Register line 40 and rows 790-793: unchanged.

## 7. Commands run in this session

cd backend && NODE_OPTIONS=--max-old-space-size=8192 npx jest --runInBand --testPathPatterns 'learner-onboard/BP-LEARNER-ONBOARD-001\.spec'  -> Tests: 37 passed, 37 total
same form, 'locale-policy\.AC-005\.replay\.spec|locale-policy\.AC-006\.school-date\.spec' -> Tests: 18 passed, 18 total
same form, 'feature96-FR-007\.(bulk-prerequisite|commit-refusal-retry)\.spec' -> Tests: 9 passed, 9 total
same form, 'enrolment-create/FR-022\.spec' -> Tests: 10 passed, 10 total
same form, 'staff/staff-offboarding\.(helper|organization-scope)\.spec' -> Tests: 21 passed, 21 total
same form, 'BP-LEARNER-ONBOARD-BATCH-001\.FR-006' -> Tests: 4 passed, 4 total

## 8. Limits

No signature, no ADR edit, no register cell edit, no canonical receipt edit. Digests are sha256 of git show HEAD:<path> bytes. Row 8 is not reviewed. The DRAFT receipt was not rebound.
