# PROFILE-R2 receipt draft: register line 793, BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001, BP-GLOBAL-AC-010

Status: DRAFT - UNSIGNED - NOT A DECISION. Not accepted, settled, signed, or applied. No owner decision is made here. Canonical register value on this tree: PENDING (csv parse of docs/product/PRODUCT_REQUIREMENT_REGISTER.csv, this session).
This file does not edit the canonical register, any ADR, any answer sheet, or any receipt.
Structure copied from docs/product/receipts/profile-r1/RG-A1.md (a SIGNED N/A group receipt; headings Status, Reason, Approver, Evidence, Re-open condition). Structure only; it is not authority for this cell.
Binding: tree dev 8a802896ea (branch docs/r2-receipts-drafts-20261202, clean at start of this job). The draft commit adds only files under docs/product/receipts/drafts-20261202/.

## Cell
- Register: docs/product/PRODUCT_REQUIREMENT_REGISTER.csv line 793; requirement BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 (control; parent BP-RELEASE-TCB-001 does not settle it); profile_id PILOT_TEMPLATE_UNAPPROVED; row disposition PENDING_INDEPENDENT_SEMANTIC_REVIEW.
- Cell: BP-GLOBAL-AC-010 (register column BP_GLOBAL_AC_010) = PENDING.
- Global AC wording, docs/product/PRODUCT_SPEC.md:805: "Schema/API/app-version migration, mixed-version coexistence, rollback or forward recovery, backup/restore, and feature-disable paths are rehearsed against the actual topology"

## Proposed disposition
- Proposed: APPLIES (agreed by the two blind records).
- Owner status: OWNER TO DECIDE. No owner answer for this cell. The cell is an agreed classification (per-ID draft). A signature over question 19 would accept the recommendation to retain the agreements.
- Sources (quoted, verified against the file line this session):
  docs/product/receipts/PROFILE-R2-PER-ID-TRACEABILITY-DRAFT.md:35 "16 | control | BP-GLOBAL-AC-010 | APPLIES (agree) | A3:93,130 / B3:92,116 / comparison:42 | docs/product/PRODUCT_SPEC.md:721-723, 805 | 793"
  docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md:242 "Recommended answer: Retain the sixteen agreements; recommend APPLIES for each disputed control cell as in answers 5–7, without rewriting either blind review."

## Evidence on this tree
- None run for this cell. No spec run in this job covers it (see strength reason).

## Evidence strength: NONE
No mixed-version, rollback or key-loss rehearsal is run for the control in this job.

## What the evidence does NOT prove
- mixed-version, rollback and key-loss rehearsal against the exact artifact set (PRODUCT_SPEC.md:805, and the artifact set named at PRODUCT_SPEC.md:714).

## Receipt fields (MASTERPIECE_WORKFLOW.md)
- Chain (MASTERPIECE_WORKFLOW.md:183): requirement BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 (control; parent BP-RELEASE-TCB-001 does not settle it) -> BP-GLOBAL-AC-010 -> disposition -> evidence above -> owner decision (pending) -> independent review (not performed).
- Checks run here: none for this cell (see evidence block).

- Checks not run here: the cell's own remaining evidence listed under 'does NOT prove'.
- Reachability (two axes, docs/architecture/MASTERPIECE_WORKFLOW.md:433): current-impact reachability not assessed by this draft; activation reachability: the cell is PENDING and docs/product/PRODUCT_SPEC.md:751-752 says PENDING blocks approval and activation of the named profile.
- Independent review: NOT PERFORMED. Required for release-boundary changes (docs/architecture/MASTERPIECE_WORKFLOW.md:422-423, fresh-context). The reviewer must not be the drafter; none is named here.
- Owner: owner has not answered this cell; the signature is owner-only. Nothing here is a decision.
- Re-open condition: Rehearsal evidence; independent review.

## Who must still act
- Independent reviewer: fresh-context review of this receipt (not performed).
- Engineering: rehearsal against the exact artifact set.
- Owner: signature over question 19.

## Sources
- Each quoted source line above is a verbatim file line checked by the generating script in this session.
