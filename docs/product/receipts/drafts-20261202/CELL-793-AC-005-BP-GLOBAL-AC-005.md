# PROFILE-R2 receipt draft: register line 793, BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001, BP-GLOBAL-AC-005

Status: DRAFT - UNSIGNED - NOT A DECISION. Not accepted, settled, signed, or applied. No owner decision is made here. Canonical register value on this tree: PENDING (csv parse of docs/product/PRODUCT_REQUIREMENT_REGISTER.csv, this session).
This file does not edit the canonical register, any ADR, any answer sheet, or any receipt.
Structure copied from docs/product/receipts/profile-r1/RG-A1.md (a SIGNED N/A group receipt; headings Status, Reason, Approver, Evidence, Re-open condition). Structure only; it is not authority for this cell.
Binding: tree dev 8a802896ea (branch docs/r2-receipts-drafts-20261202, clean at start of this job). The draft commit adds only files under docs/product/receipts/drafts-20261202/.

## Cell
- Register: docs/product/PRODUCT_REQUIREMENT_REGISTER.csv line 793; requirement BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 (control; parent BP-RELEASE-TCB-001 does not settle it); profile_id PILOT_TEMPLATE_UNAPPROVED; row disposition PENDING_INDEPENDENT_SEMANTIC_REVIEW.
- Cell: BP-GLOBAL-AC-005 (register column BP_GLOBAL_AC_005) = PENDING.
- Global AC wording, docs/product/PRODUCT_SPEC.md:800: "Offline/degraded operation visibly distinguishes draft, locally retained intent, pending, committed, conflicted, rejected, stale and indeterminate state. Server-acknowledged work is durable; local intent survives supported process restart and storage migration while its device storage remains recoverable, the principal remains authorized, and retention policy permits it. Logout, revocation or custody policy may instead require a safe lock/purge with an explicit unsynced-intent warning and authorized recovery path. Physical device loss before sync is an explicit RPO limitation, not a fabricated recovery claim."

## Proposed disposition
- Proposed: APPLIES, online_only (agreed by the two blind records).
- Owner status: OWNER TO DECIDE. No owner answer for this cell. The cell is an agreed classification (per-ID draft). A signature over question 19 would accept the recommendation to retain the agreements.
- Sources (quoted, verified against the file line this session):
  docs/product/receipts/PROFILE-R2-PER-ID-TRACEABILITY-DRAFT.md:30 "11 | control | BP-GLOBAL-AC-005 | APPLIES, online_only (agree) | A3:88,120 / B3:87,111 / comparison:37 | docs/product/PRODUCT_SPEC.md:714-723 | 793"
  docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md:242 "Recommended answer: Retain the sixteen agreements; recommend APPLIES for each disputed control cell as in answers 5–7, without rewriting either blind review."

## Evidence on this tree
- None run for this cell. No spec run in this job covers it (see strength reason).

## Evidence strength: NONE
No spec run here covers lost-response, degraded-network or server-durability behaviour of the control.

## What the evidence does NOT prove
- lost-response, degraded-network and server-durability tests for the online_only control (PRODUCT_SPEC.md:800).

## Receipt fields (MASTERPIECE_WORKFLOW.md)
- Chain (MASTERPIECE_WORKFLOW.md:183): requirement BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 (control; parent BP-RELEASE-TCB-001 does not settle it) -> BP-GLOBAL-AC-005 -> disposition -> evidence above -> owner decision (pending) -> independent review (not performed).
- Checks run here: none for this cell (see evidence block).

- Checks not run here: the cell's own remaining evidence listed under 'does NOT prove'.
- Reachability (two axes, docs/architecture/MASTERPIECE_WORKFLOW.md:433): current-impact reachability not assessed by this draft; activation reachability: the cell is PENDING and docs/product/PRODUCT_SPEC.md:751-752 says PENDING blocks approval and activation of the named profile.
- Independent review: NOT PERFORMED. Required for release-boundary changes (docs/architecture/MASTERPIECE_WORKFLOW.md:422-423, fresh-context). The reviewer must not be the drafter; none is named here.
- Owner: owner has not answered this cell; the signature is owner-only. Nothing here is a decision.
- Re-open condition: Evidence bound to the exact artifact; independent review.

## Who must still act
- Independent reviewer: fresh-context review of this receipt (not performed).
- Engineering: online-only lost-response and degraded-network tests.
- Owner: signature over question 19.

## Sources
- Each quoted source line above is a verbatim file line checked by the generating script in this session.
