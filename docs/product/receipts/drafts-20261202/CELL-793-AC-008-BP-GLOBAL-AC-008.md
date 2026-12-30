# PROFILE-R2 receipt draft: register line 793, BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001, BP-GLOBAL-AC-008

Status: DRAFT - UNSIGNED - NOT A DECISION. Not accepted, settled, signed, or applied. No owner decision is made here. Canonical register value on this tree: PENDING (csv parse of docs/product/PRODUCT_REQUIREMENT_REGISTER.csv, this session).
This file does not edit the canonical register, any ADR, any answer sheet, or any receipt.
Structure copied from docs/product/receipts/profile-r1/RG-A1.md (a SIGNED N/A group receipt; headings Status, Reason, Approver, Evidence, Re-open condition). Structure only; it is not authority for this cell.
Binding: tree dev 8a802896ea (branch docs/r2-receipts-drafts-20261202, clean at start of this job). The draft commit adds only files under docs/product/receipts/drafts-20261202/.

## Cell
- Register: docs/product/PRODUCT_REQUIREMENT_REGISTER.csv line 793; requirement BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 (control; parent BP-RELEASE-TCB-001 does not settle it); profile_id PILOT_TEMPLATE_UNAPPROVED; row disposition PENDING_INDEPENDENT_SEMANTIC_REVIEW.
- Cell: BP-GLOBAL-AC-008 (register column BP_GLOBAL_AC_008) = PENDING.
- Global AC wording, docs/product/PRODUCT_SPEC.md:803: "Web meets WCAG 2.2 AA as the minimum; native flows have equivalent testable semantics, focus, scaling, contrast, 48dp targets, keyboard/screen-reader operation where applicable, RTL, and reduced-motion behavior. Any stronger profile target is named and evidenced rather than inferred."

## Proposed disposition
- Proposed: UNRESOLVED. Decision D2. Not decided here. Recommendation: APPLIES with changed-flow screen evidence bound to this control.
- Owner status: OWNER TO DECIDE (decision D2, question 6). Recommendation: "Recommended answer: APPLIES, with changed-flow screen evidence explicitly bound to this control." (answer sheet line 91). Interim status: PENDING.
- Sources (quoted, verified against the file line this session):
  docs/product/receipts/PROFILE-R2-PER-ID-TRACEABILITY-DRAFT.md:33 "14 | control | BP-GLOBAL-AC-008 | UNRESOLVED (D2): A3 APPLIES; B3 N/A (receipt required); interim APPLIES | A3:91,126 / B3:90,114 / comparison:40, D2 at :82 | docs/product/PRODUCT_SPEC.md:803 | 793"
  docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md:91 "Recommended answer: APPLIES, with changed-flow screen evidence explicitly bound to this control."

## Evidence on this tree
- None run for this cell. No spec run in this job covers it (see strength reason).

## Evidence strength: NONE
No accessibility evidence is run for the control in this job. Portal auth tests exist (apps/portal/src/tests/auth/bff-session-recovery.test.ts and others) but were not run here and are not cited.

## What the evidence does NOT prove
- WCAG 2.2 AA evidence for the success and refusal states of the sign-in screens (PRODUCT_SPEC.md:803);
- the changed-flow screen bindings the answer sheet requires (line 94).

## Receipt fields (MASTERPIECE_WORKFLOW.md)
- Chain (MASTERPIECE_WORKFLOW.md:183): requirement BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 (control; parent BP-RELEASE-TCB-001 does not settle it) -> BP-GLOBAL-AC-008 -> disposition -> evidence above -> owner decision (pending) -> independent review (not performed).
- Checks run here: none for this cell (see evidence block).

- Checks not run here: the cell's own remaining evidence listed under 'does NOT prove'.
- Reachability (two axes, docs/architecture/MASTERPIECE_WORKFLOW.md:433): current-impact reachability not assessed by this draft; activation reachability: the cell is PENDING and docs/product/PRODUCT_SPEC.md:751-752 says PENDING blocks approval and activation of the named profile.
- Independent review: NOT PERFORMED. Required for release-boundary changes (docs/architecture/MASTERPIECE_WORKFLOW.md:422-423, fresh-context). The reviewer must not be the drafter; none is named here.
- Owner: owner has not answered this cell; the signature is owner-only. Nothing here is a decision.
- Re-open condition: Owner decision D2; accessibility evidence; independent review.

## Who must still act
- Owner: decision D2 (question 6) by signature. This draft does not decide it.
- Engineering: accessible response-consumption tests bound to the control's entry and screens.
- Independent reviewer: fresh-context review of this receipt (not performed).

## Sources
- Each quoted source line above is a verbatim file line checked by the generating script in this session.
