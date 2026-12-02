# PROFILE-R2 receipt draft: register line 793, BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001, BP-GLOBAL-AC-013

Status: DRAFT - UNSIGNED - NOT A DECISION. Not accepted, settled, signed, or applied. No owner decision is made here. Canonical register value on this tree: PENDING (csv parse of docs/product/PRODUCT_REQUIREMENT_REGISTER.csv, this session).
This file does not edit the canonical register, any ADR, any answer sheet, or any receipt.
Structure copied from docs/product/receipts/profile-r1/RG-A1.md (a SIGNED N/A group receipt; headings Status, Reason, Approver, Evidence, Re-open condition). Structure only; it is not authority for this cell.
Binding: tree dev 8a802896ea (branch docs/r2-receipts-drafts-20261202, clean at start of this job). The draft commit adds only files under docs/product/receipts/drafts-20261202/.

## Cell
- Register: docs/product/PRODUCT_REQUIREMENT_REGISTER.csv line 793; requirement BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 (control; parent BP-RELEASE-TCB-001 does not settle it); profile_id PILOT_TEMPLATE_UNAPPROVED; row disposition PENDING_INDEPENDENT_SEMANTIC_REVIEW.
- Cell: BP-GLOBAL-AC-013 (register column BP_GLOBAL_AC_013) = PENDING.
- Global AC wording, docs/product/PRODUCT_SPEC.md:808: "Every activatable requirement has exactly one explicit applicability entry for every global criterion and proposed profile. `N/A:<decision-receipt-ref>` resolves to the reason, approver and evidence; `PENDING` blocks; a bare `N/A`, blanket inheritance statement, parent-family row or omitted cell is not traceability."

## Proposed disposition
- Proposed: APPLIES (agreed by the two blind records). BP-RECON-001 review remains owed.
- Owner status: OWNER TO DECIDE. No owner answer for the entry. The applicability entry for the control is part of the profile prerequisite decision (question 10): recommendation is to name the control explicitly and keep its per-profile receipt (answer sheet line 135). Question 19 signature covers the agreement.
- Sources (quoted, verified against the file line this session):
  docs/product/receipts/PROFILE-R2-PER-ID-TRACEABILITY-DRAFT.md:38 "19 | control | BP-GLOBAL-AC-013 | APPLIES (agree) | A3:96,136 / B3:95,119 / comparison:45 | docs/product/PRODUCT_SPEC.md:808 | 793"
  docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md:135 "Recommended answer: Name the control explicitly and keep its exact per-profile receipt."

## Evidence on this tree
- None run for this cell. No spec run in this job covers it (see strength reason).

## Evidence strength: NONE
No spec run here asserts the control's applicability cell. The register cell is PENDING. The BP-RECON-001 review record is open (docs/evidence/profile-r2-owed-before-signature-20261202.md:84).

## What the evidence does NOT prove
- a complete explicit applicability entry for every global criterion and proposed profile (PRODUCT_SPEC.md:808);
- the BP-RECON-001 requirement and AC review (docs/evidence/profile-r2-owed-before-signature-20261202.md:84 section 5);
- exact-artifact response, key and mutation evidence for the control (docs/evidence/profile-r2-owed-before-signature-20261202.md:104 section 6).

## Receipt fields (MASTERPIECE_WORKFLOW.md)
- Chain (MASTERPIECE_WORKFLOW.md:183): requirement BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 (control; parent BP-RELEASE-TCB-001 does not settle it) -> BP-GLOBAL-AC-013 -> disposition -> evidence above -> owner decision (pending) -> independent review (not performed).
- Checks run here: none for this cell (see evidence block).

- Checks not run here: the cell's own remaining evidence listed under 'does NOT prove'.
- Reachability (two axes, docs/architecture/MASTERPIECE_WORKFLOW.md:433): current-impact reachability not assessed by this draft; activation reachability: the cell is PENDING and docs/product/PRODUCT_SPEC.md:751-752 says PENDING blocks approval and activation of the named profile.
- Independent review: NOT PERFORMED. Required for release-boundary changes (docs/architecture/MASTERPIECE_WORKFLOW.md:422-423, fresh-context). The reviewer must not be the drafter; none is named here.
- Owner: owner has not answered this cell; the signature is owner-only. Nothing here is a decision.
- Re-open condition: Owner decision on question 10; BP-RECON-001 review; independent review.

## Who must still act
- Owner: question 10 and signature over question 19.
- Engineering and independent reviewer: BP-RECON-001 review.
- Independent reviewer: fresh-context review of this receipt (not performed).

## Sources
- Each quoted source line above is a verbatim file line checked by the generating script in this session.
