# PROFILE-R2 receipt draft: register line 792, BP-LEARNER-ONBOARD-BATCH-001, BP-GLOBAL-AC-013

Status: DRAFT - UNSIGNED - NOT A DECISION. Not accepted, settled, signed, or applied. No owner decision is made here. Canonical register value on this tree: PENDING (csv parse of docs/product/PRODUCT_REQUIREMENT_REGISTER.csv, this session).
This file does not edit the canonical register, any ADR, any answer sheet, or any receipt.
Structure copied from docs/product/receipts/profile-r1/RG-A1.md (a SIGNED N/A group receipt; headings Status, Reason, Approver, Evidence, Re-open condition). Structure only; it is not authority for this cell.
Binding: tree dev 8a802896ea (branch docs/r2-receipts-drafts-20261202, clean at start of this job). The draft commit adds only files under docs/product/receipts/drafts-20261202/.

## Cell
- Register: docs/product/PRODUCT_REQUIREMENT_REGISTER.csv line 792; requirement BP-LEARNER-ONBOARD-BATCH-001 (row 51); profile_id FULL_SCOPE_PROPOSAL_UNAPPROVED; row disposition PENDING_INDEPENDENT_SEMANTIC_REVIEW.
- Cell: BP-GLOBAL-AC-013 (register column BP_GLOBAL_AC_013) = PENDING.
- Global AC wording, docs/product/PRODUCT_SPEC.md:808: "Every activatable requirement has exactly one explicit applicability entry for every global criterion and proposed profile. `N/A:<decision-receipt-ref>` resolves to the reason, approver and evidence; `PENDING` blocks; a bare `N/A`, blanket inheritance statement, parent-family row or omitted cell is not traceability."
- Row's own acceptance, docs/product/PRODUCT_SPEC.md:1037: "Validate, then commit, one bounded batch of at most 1,500 typed or pasted learner items that creates learner records without memberships | `BP-LEARNER-ONBOARD-BATCH-AC-001`: 1,500 items are accepted and 1,501 are refused before any effect; a no-effect validation pass reports duplicates and format errors per item; each item keeps one stable identity (item id plus school learner number; a name-only match never merges) and one outcome (`committed`, `rejected`, `conflicted`, `indeterminate` or `skipped_duplicate`); the batch is never reported committed unless every item is; a restart with the same `intent_id` re-applies no committed item; no membership is created and no file is accepted |"

## Proposed disposition
- Proposed: APPLIES as an applicability entry only. Basis: the per-ID draft records APPLIES, with A3 and B3 agreeing; answer sheet question 19 recommends retaining the agreements.
- Owner status: OWNER TO DECIDE. No owner answer for this cell. A signature over question 19 would accept the recommendation. Question 16 (superseding outcomes) is recommended at answer sheet line 206 and is open for signature.
- Sources (quoted, verified against the file line this session):
  docs/product/receipts/PROFILE-R2-PER-ID-TRACEABILITY-DRAFT.md:18 "2 | BP-LEARNER-ONBOARD-BATCH-001 (row 51) | BP-GLOBAL-AC-013 | APPLIES (agree) | A3:63 / B3:47 / comparison:28 | docs/audit/RECLASS_COMPARISON_20261129.md | 792"
  docs/product/receipts/PROFILE-R2-PER-ID-TRACEABILITY-DRAFT.md:75 "5. Row 51, BP-LEARNER-ONBOARD-BATCH-AC-001: per-item outcome, restart and no-membership proof on the batch path, and the supersession outcome set (owner question 16)."
  docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md:242 "Recommended answer: Retain the sixteen agreements; recommend APPLIES for each disputed control cell as in answers 5–7, without rewriting either blind review."
  docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md:206 "Recommended answer: Reuse only committed, rejected, conflicted, indeterminate and skipped_duplicate for reasoned superseding entries; add no new outcomes."

## Evidence on this tree
- Command: `cd backend && NODE_OPTIONS=--max-old-space-size=8192 npx jest --runInBand --testPathPatterns 'src/enrollments/learner-batch/BP-LEARNER-ONBOARD-BATCH-001.FR-006.minimum-learner-data.spec.ts'`
  Spec: `backend/src/enrollments/learner-batch/BP-LEARNER-ONBOARD-BATCH-001.FR-006.minimum-learner-data.spec.ts`
  Title, line 36: describe('BP-LEARNER-ONBOARD-BATCH-001 FR-006 minimum learner data', () => {
  Title, line 48: it('BP-LEARNER-ONBOARD-BATCH-001 FR-006 commit creates the learner with null date of birth and sex, never a fabricated value', async () => {
  Result line (verbatim, this session): "Tests:       4 passed, 4 total"

## Evidence strength: NONE
The AC-013 applicability cell has no test. The spec above covers minimum learner data on the batch path (FR-006), not the applicability entry. The batch's own acceptance (PRODUCT_SPEC.md:1037) also needs per-item outcome, restart and no-membership proof that this spec does not give.

## What the evidence does NOT prove
- that BP-LEARNER-ONBOARD-BATCH-001 has an explicit AC-013 applicability entry (the cell is PENDING);
- per-item outcome, restart with the same intent_id, and no-membership proof on the batch path (per-ID draft line 75);
- the supersession outcome set (question 16);
- any owner decision on question 16 or question 19.

## Receipt fields (MASTERPIECE_WORKFLOW.md)
- Chain (MASTERPIECE_WORKFLOW.md:183): requirement BP-LEARNER-ONBOARD-BATCH-001 (row 51) -> BP-GLOBAL-AC-013 -> disposition -> evidence above -> owner decision (pending) -> independent review (not performed).
- Checks run here (verbatim result lines): ROW51 "Tests:       4 passed, 4 total".
- Checks not run here: the cell's own remaining evidence listed under 'does NOT prove'.
- Reachability (two axes, docs/architecture/MASTERPIECE_WORKFLOW.md:433): current-impact reachability not assessed by this draft; activation reachability: the cell is PENDING and docs/product/PRODUCT_SPEC.md:751-752 says PENDING blocks approval and activation of the named profile.
- Independent review: NOT PERFORMED. Required for release-boundary changes (docs/architecture/MASTERPIECE_WORKFLOW.md:422-423, fresh-context). The reviewer must not be the drafter; none is named here.
- Owner: owner has not answered the cell; the signature is owner-only. Nothing here is a decision.
- Re-open condition: Batch-path proofs bound to the exact tree; owner answer to question 16 and signature over question 19; independent review of this receipt.

## Who must still act
- Engineering: batch-path restart and no-membership proof (per-ID draft line 75).
- Independent reviewer: review of this receipt (not performed).
- Owner: signature over question 19; question 16.

## Sources
- Each quoted source line above is a verbatim file line checked by the generating script in this session.
