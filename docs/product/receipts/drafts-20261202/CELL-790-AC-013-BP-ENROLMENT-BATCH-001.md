# PROFILE-R2 receipt draft: register line 790, BP-ENROLMENT-BATCH-001, BP-GLOBAL-AC-013

Status: DRAFT - UNSIGNED - NOT A DECISION. Not accepted, settled, signed, or applied. No owner decision is made here. Canonical register value on this tree: PENDING (csv parse of docs/product/PRODUCT_REQUIREMENT_REGISTER.csv, this session).
This file does not edit the canonical register, any ADR, any answer sheet, or any receipt.
Structure copied from docs/product/receipts/profile-r1/RG-A1.md (a SIGNED N/A group receipt; headings Status, Reason, Approver, Evidence, Re-open condition). Structure only; it is not authority for this cell.
Binding: tree dev 8a802896ea (branch docs/r2-receipts-drafts-20261202, clean at start of this job). The draft commit adds only files under docs/product/receipts/drafts-20261202/.

## Cell
- Register: docs/product/PRODUCT_REQUIREMENT_REGISTER.csv line 790; requirement BP-ENROLMENT-BATCH-001 (row 55); profile_id FULL_SCOPE_PROPOSAL_UNAPPROVED; row disposition PENDING_INDEPENDENT_SEMANTIC_REVIEW.
- Cell: BP-GLOBAL-AC-013 (register column BP_GLOBAL_AC_013) = PENDING.
- Global AC wording, docs/product/PRODUCT_SPEC.md:808: "Every activatable requirement has exactly one explicit applicability entry for every global criterion and proposed profile. `N/A:<decision-receipt-ref>` resolves to the reason, approver and evidence; `PENDING` blocks; a bare `N/A`, blanket inheritance statement, parent-family row or omitted cell is not traceability."
- Row's own acceptance, docs/product/PRODUCT_SPEC.md:1038: "Enrol one bounded batch of at most 1,500 already-onboarded learners into one period and cohort through `BP-ENROLMENT-CREATE-001` semantics, deniable independently of `BP-LEARNER-ONBOARD-BATCH-001` | `BP-ENROLMENT-BATCH-AC-001`: each item yields one membership or a typed refusal under `BP-ENROLMENT-CREATE-AC-001`; a capacity, enrolment-policy or period change between validation and commit is decided per item at its commit and fails only that item, recording its policy version and reason; the batch is never reported committed unless every item is; a restart with the same `intent_id` re-applies no committed item; the batch creates no learner record, and it runs for already-onboarded learners while `BP-LEARNER-ONBOARD-BATCH-001` is denied |"

## Proposed disposition
- Proposed: APPLIES as an applicability entry only (no satisfaction, no enablement). Basis: the per-ID draft records APPLIES, with A3 and B3 agreeing; answer sheet question 19 recommends retaining the agreements.
- Owner status: OWNER TO DECIDE. No owner answer is recorded for this cell. A signature over question 19 would accept the recommendation. Question 11 recommends waiting for the parent repair before this row's receipt (answer sheet line 146). The parent BP-ENROLMENT-CREATE-001 is REJECT in the reconciliation while the register row 40 disposition is APPROVED_REQUIREMENT; this draft does not resolve that disagreement.
- Sources (quoted, verified against the file line this session):
  docs/product/receipts/PROFILE-R2-PER-ID-TRACEABILITY-DRAFT.md:19 "3 | BP-ENROLMENT-BATCH-001 (row 55) | BP-GLOBAL-AC-013 | APPLIES (agree) | A3:65 / B3:48 / comparison:29 | docs/audit/RECLASS_COMPARISON_20261129.md | 790"
  docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md:242 "Recommended answer: Retain the sixteen agreements; recommend APPLIES for each disputed control cell as in answers 5–7, without rewriting either blind review."
  docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md:146 "Recommended answer: Wait for the parent repair and independent reclassification before the row’s receipt."
  docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md:231 "Recommended answer: ACCEPT WITH CHANGES: use the duplicate-conflict rule, separate data classes, explicit control prerequisite and five-state supersession proposed here."
  docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.md:49 "| BP-ENROLMENT-CREATE-001 | list_A | REJECT | ACCEPT_WITH_CHANGES | DISAGREE | REJECT | 6 | attached |"

## Evidence on this tree
- Command: `cd backend && NODE_OPTIONS=--max-old-space-size=8192 npx jest --runInBand --testPathPatterns 'src/enrollments/enrolment-batch/BP-ENROLMENT-BATCH-001.spec.ts'`
  Spec: `backend/src/enrollments/enrolment-batch/BP-ENROLMENT-BATCH-001.spec.ts`
  Title, line 52: describe('BP-ENROLMENT-BATCH-001 service boundary, bounded existing learners and independent authority', () => {
  Title, line 114: it('accepts 1500 distinct existing-learner items through the service without any domain effect', async () => {
  Result line (verbatim, this session): "Tests:       15 passed, 15 total"

## Evidence strength: NONE
A classification is not a test. No spec run here asserts the register cell or an AC-013 applicability entry for this row. The spec above exercises row behaviour; it is context, not proof of applicability.

## What the evidence does NOT prove
- that BP-ENROLMENT-BATCH-001 has an explicit AC-013 applicability entry (the cell is PENDING);
- the row's own acceptance text (PRODUCT_SPEC.md:1038, quoted above) against the batch behaviour;
- repair or independent reclassification of the rejected parent BP-ENROLMENT-CREATE-001 (per-ID draft section 4; docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md:355);
- the per-item membership proof under BP-ENROLMENT-CREATE-AC-001 after that repair;
- any owner decision on question 11 (receipt order) or question 14 and 15 (answer sheet lines 176-196, platform defaults).

## Receipt fields (MASTERPIECE_WORKFLOW.md)
- Chain (MASTERPIECE_WORKFLOW.md:183): requirement BP-ENROLMENT-BATCH-001 (row 55) -> BP-GLOBAL-AC-013 -> disposition -> evidence above -> owner decision (pending) -> independent review (not performed).
- Checks run here (verbatim result lines): ROW55 "Tests:       15 passed, 15 total".
- Checks not run here: the cell's own remaining evidence listed under 'does NOT prove'.
- Reachability (two axes, docs/architecture/MASTERPIECE_WORKFLOW.md:433): current-impact reachability not assessed by this draft; activation reachability: the cell is PENDING and docs/product/PRODUCT_SPEC.md:751-752 says PENDING blocks approval and activation of the named profile.
- Independent review: NOT PERFORMED. Required for release-boundary changes (docs/architecture/MASTERPIECE_WORKFLOW.md:422-423, fresh-context). The reviewer must not be the drafter; none is named here.
- Owner: owner has not answered the cell; the signature is owner-only. Nothing here is a decision.
- Re-open condition: Parent BP-ENROLMENT-CREATE-001 repaired and independently reclassified, and an owner signature over question 19 and question 11 order; then an independent review of this receipt.

## Who must still act
- Engineering: parent repair and per-item membership proof (docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md:355).
- Independent reviewer: review of the classification and of this receipt (not performed).
- Owner: signature over question 19; decision on receipt order (question 11).

## Sources
- Each quoted source line above is a verbatim file line checked by the generating script in this session.
