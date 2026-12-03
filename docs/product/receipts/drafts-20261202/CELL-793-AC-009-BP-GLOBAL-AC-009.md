# PROFILE-R2 receipt draft: register line 793, BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001, BP-GLOBAL-AC-009

Status: DRAFT - UNSIGNED - NOT A DECISION. Not accepted, settled, signed, or applied. No owner decision is made here. Canonical register value on this tree: PENDING (csv parse of docs/product/PRODUCT_REQUIREMENT_REGISTER.csv, this session).
This file does not edit the canonical register, any ADR, any answer sheet, or any receipt.
Structure copied from docs/product/receipts/profile-r1/RG-A1.md (a SIGNED N/A group receipt; headings Status, Reason, Approver, Evidence, Re-open condition). Structure only; it is not authority for this cell.
Binding: tree dev 8a802896ea (branch docs/r2-receipts-drafts-20261202, clean at start of this job). The draft commit adds only files under docs/product/receipts/drafts-20261202/.

## Cell
- Register: docs/product/PRODUCT_REQUIREMENT_REGISTER.csv line 793; requirement BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 (control; parent BP-RELEASE-TCB-001 does not settle it); profile_id PILOT_TEMPLATE_UNAPPROVED; row disposition PENDING_INDEPENDENT_SEMANTIC_REVIEW.
- Cell: BP-GLOBAL-AC-009 (register column BP_GLOBAL_AC_009) = PENDING.
- Global AC wording, docs/product/PRODUCT_SPEC.md:804: "The enabled language, locale, currency, number, name, address, phone, timezone, script, and curriculum fixtures work without English/Western-format assumptions"

## Proposed disposition
- Proposed: UNRESOLVED. Decision D3. Not decided here. Recommendation: APPLIES; English-only does not remove the local-format obligation.
- Owner status: OWNER TO DECIDE (decision D3, question 7). Recommendation: "Recommended answer: APPLIES; English-only does not remove the local-format obligation." (answer sheet line 102). Interim status: PENDING.
- Sources (quoted, verified against the file line this session):
  docs/product/receipts/PROFILE-R2-PER-ID-TRACEABILITY-DRAFT.md:34 "15 | control | BP-GLOBAL-AC-009 | UNRESOLVED (D3): A3 APPLIES; B3 N/A (receipt required); interim APPLIES | A3:92,128 / B3:91,115 / comparison:41, D3 at :109 | docs/product/PRODUCT_SPEC.md:804 | 793"
  docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md:102 "Recommended answer: APPLIES; English-only does not remove the local-format obligation."

## Evidence on this tree
- None run for this cell. No spec run in this job covers it (see strength reason).

## Evidence strength: NONE
No enabled-fixture evidence is run. The probe-outcome spec covers known, unknown and ambiguous addresses; its title does not cover enabled locale fixtures, so it is not evidence for this criterion.

## What the evidence does NOT prove
- response invariance and consumption with the enabled locale fixtures (PRODUCT_SPEC.md:804; answer sheet line 105).

## Receipt fields (MASTERPIECE_WORKFLOW.md)
- Chain (MASTERPIECE_WORKFLOW.md:183): requirement BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 (control; parent BP-RELEASE-TCB-001 does not settle it) -> BP-GLOBAL-AC-009 -> disposition -> evidence above -> owner decision (pending) -> independent review (not performed).
- Checks run here: none for this cell (see evidence block).

- Checks not run here: the cell's own remaining evidence listed under 'does NOT prove'.
- Reachability (two axes, docs/architecture/MASTERPIECE_WORKFLOW.md:433): current-impact reachability not assessed by this draft; activation reachability: the cell is PENDING and docs/product/PRODUCT_SPEC.md:751-752 says PENDING blocks approval and activation of the named profile.
- Independent review: NOT PERFORMED. Required for release-boundary changes (docs/architecture/MASTERPIECE_WORKFLOW.md:422-423, fresh-context). The reviewer must not be the drafter; none is named here.
- Owner: owner has not answered this cell; the signature is owner-only. Nothing here is a decision.
- Re-open condition: Owner decision D3; enabled-fixture evidence; independent review.

## Who must still act
- Owner: decision D3 (question 7) by signature. This draft does not decide it.
- Engineering: enabled-fixture response and consumption tests bound to the control.
- Independent reviewer: fresh-context review of this receipt (not performed).

## Sources
- Each quoted source line above is a verbatim file line checked by the generating script in this session.
