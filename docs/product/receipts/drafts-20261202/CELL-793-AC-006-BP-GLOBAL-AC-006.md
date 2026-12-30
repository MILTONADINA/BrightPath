# PROFILE-R2 receipt draft: register line 793, BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001, BP-GLOBAL-AC-006

Status: DRAFT - UNSIGNED - NOT A DECISION. Not accepted, settled, signed, or applied. No owner decision is made here. Canonical register value on this tree: PENDING (csv parse of docs/product/PRODUCT_REQUIREMENT_REGISTER.csv, this session).
This file does not edit the canonical register, any ADR, any answer sheet, or any receipt.
Structure copied from docs/product/receipts/profile-r1/RG-A1.md (a SIGNED N/A group receipt; headings Status, Reason, Approver, Evidence, Re-open condition). Structure only; it is not authority for this cell.
Binding: tree dev 8a802896ea (branch docs/r2-receipts-drafts-20261202, clean at start of this job). The draft commit adds only files under docs/product/receipts/drafts-20261202/.

## Cell
- Register: docs/product/PRODUCT_REQUIREMENT_REGISTER.csv line 793; requirement BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 (control; parent BP-RELEASE-TCB-001 does not settle it); profile_id PILOT_TEMPLATE_UNAPPROVED; row disposition PENDING_INDEPENDENT_SEMANTIC_REVIEW.
- Cell: BP-GLOBAL-AC-006 (register column BP_GLOBAL_AC_006) = PENDING.
- Global AC wording, docs/product/PRODUCT_SPEC.md:801: "Dates use the authoritative school timezone and calendar semantics; money uses exact decimal/minor-unit arithmetic and never combines currencies without an explicit conversion contract"

## Proposed disposition
- Proposed: UNRESOLVED. Decision D1. Not decided here. Recommendation: APPLIES as the proposed obligation, no exclusion.
- Owner status: OWNER TO DECIDE (decision D1, question 5). The sources do not decide. Recommendation: "Recommended answer: APPLIES as the proposed obligation; no exclusion." (answer sheet line 80). Interim status in the register: PENDING. No N/A receipt exists.
- Sources (quoted, verified against the file line this session):
  docs/product/receipts/PROFILE-R2-PER-ID-TRACEABILITY-DRAFT.md:31 "12 | control | BP-GLOBAL-AC-006 | UNRESOLVED (D1): A3 PENDING_OWNER; B3 N/A (receipt required); interim PENDING_OWNER | A3:89,122 / B3:88,112 / comparison:38, D1 at :53 | docs/product/PRODUCT_SPEC.md:801 (school-date/money clause) | 793"
  docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md:80 "Recommended answer: APPLIES as the proposed obligation; no exclusion. The sources do not decide; this is the restrictive choice."
  docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md:81 "The absence of dates and money is evidence to record, not permission to omit the cell."

## Evidence on this tree
- None run for this cell. No spec run in this job covers it (see strength reason).

## Evidence strength: NONE
No date or money evidence is run for the control. The control's answers carry no date or money field according to the PRODUCT_SPEC.md:714 text, but that is a text reading, not a test, and the answer sheet says absence is evidence to record (line 81), which has not been recorded.

## What the evidence does NOT prove
- date and money subcases for the control, recorded as vacuous evidence or as applicable evidence;
- any criterion-specific N/A receipt (PRODUCT_SPEC.md:759 requires reason, approver and evidence); none exists.

## Receipt fields (MASTERPIECE_WORKFLOW.md)
- Chain (MASTERPIECE_WORKFLOW.md:183): requirement BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 (control; parent BP-RELEASE-TCB-001 does not settle it) -> BP-GLOBAL-AC-006 -> disposition -> evidence above -> owner decision (pending) -> independent review (not performed).
- Checks run here: none for this cell (see evidence block).

- Checks not run here: the cell's own remaining evidence listed under 'does NOT prove'.
- Reachability (two axes, docs/architecture/MASTERPIECE_WORKFLOW.md:433): current-impact reachability not assessed by this draft; activation reachability: the cell is PENDING and docs/product/PRODUCT_SPEC.md:751-752 says PENDING blocks approval and activation of the named profile.
- Independent review: NOT PERFORMED. Required for release-boundary changes (docs/architecture/MASTERPIECE_WORKFLOW.md:422-423, fresh-context). The reviewer must not be the drafter; none is named here.
- Owner: owner has not answered this cell; the signature is owner-only. Nothing here is a decision.
- Re-open condition: Owner decision D1; evidence or a criterion-specific receipt.

## Who must still act
- Owner: decision D1 (question 5) by signature. This draft does not decide it.
- Engineering: absence evidence for the control's date and money subcases, if APPLIES is chosen.
- Independent reviewer: fresh-context review of this receipt (not performed).

## Sources
- Each quoted source line above is a verbatim file line checked by the generating script in this session.
