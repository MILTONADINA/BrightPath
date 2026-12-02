# PROFILE-R2 receipt draft: register line 793, BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001, BP-GLOBAL-AC-001

Status: DRAFT - UNSIGNED - NOT A DECISION. Not accepted, settled, signed, or applied. No owner decision is made here. Canonical register value on this tree: PENDING (csv parse of docs/product/PRODUCT_REQUIREMENT_REGISTER.csv, this session).
This file does not edit the canonical register, any ADR, any answer sheet, or any receipt.
Structure copied from docs/product/receipts/profile-r1/RG-A1.md (a SIGNED N/A group receipt; headings Status, Reason, Approver, Evidence, Re-open condition). Structure only; it is not authority for this cell.
Binding: tree dev 8a802896ea (branch docs/r2-receipts-drafts-20261202, clean at start of this job). The draft commit adds only files under docs/product/receipts/drafts-20261202/.

## Cell
- Register: docs/product/PRODUCT_REQUIREMENT_REGISTER.csv line 793; requirement BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 (control; parent BP-RELEASE-TCB-001 does not settle it); profile_id PILOT_TEMPLATE_UNAPPROVED; row disposition PENDING_INDEPENDENT_SEMANTIC_REVIEW.
- Cell: BP-GLOBAL-AC-001 (register column BP_GLOBAL_AC_001) = PENDING.
- Global AC wording, docs/product/PRODUCT_SPEC.md:796: "Authorized normal, empty, and boundary outcomes at the public/authoritative interface"

## Proposed disposition
- Proposed: APPLIES (agreed by the two blind records).
- Owner status: OWNER TO DECIDE. No owner answer for this cell. The cell is an agreed classification (per-ID draft). A signature over question 19 would accept the recommendation to retain the agreements.
- Sources (quoted, verified against the file line this session):
  docs/product/receipts/PROFILE-R2-PER-ID-TRACEABILITY-DRAFT.md:26 "7 | control | BP-GLOBAL-AC-001 | APPLIES (agree) | A3:84,112 / B3:83,107 / comparison:33 | docs/product/PRODUCT_SPEC.md:714-723 | 793"
  docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md:242 "Recommended answer: Retain the sixteen agreements; recommend APPLIES for each disputed control cell as in answers 5–7, without rewriting either blind review."

## Evidence on this tree
- Command: `cd backend && NODE_OPTIONS=--max-old-space-size=8192 npx jest --runInBand --testPathPatterns 'src/auth/adr007-preprincipal-openapi-schema.spec.ts'`
  Spec: `backend/src/auth/adr007-preprincipal-openapi-schema.spec.ts`
  Title, line 22: describe('OpenAPI schema of the three pre-principal operations', () => {
  Title, line 74: it('no schema reachable from the three carries tenant, school, role, flag or raw account id properties', () => {
  Result line (verbatim, this session): "Tests:       4 passed, 4 total"
- Command: `cd backend && NODE_OPTIONS=--max-old-space-size=8192 npx jest --runInBand --testPathPatterns 'src/auth/adr007-preprincipal-probe-outcomes.spec.ts'`
  Spec: `backend/src/auth/adr007-preprincipal-probe-outcomes.spec.ts`
  Title, line 118: describe('sign-in: one provider outcome gives a known, an unknown and an ambiguous address the identical answer', () => {
  Result line (verbatim, this session): "Tests:       8 passed, 8 total"

## Evidence strength: PARTIAL
The response schemas of the three operations and the sign-in probe outcome are checked. The empty and boundary outcomes at the public interface, against the exact artifact set that PRODUCT_SPEC.md:714 names, are not exercised by these specs.

## What the evidence does NOT prove
- empty and boundary outcomes at the public/authoritative interface (PRODUCT_SPEC.md:796);
- the exact artifact set the PUBLICATION baseline binds (PRODUCT_SPEC.md:714); the baseline spec backend/src/release-authority/adr007-preprincipal-baseline-three.spec.ts was not run in this job.

## Receipt fields (MASTERPIECE_WORKFLOW.md)
- Chain (MASTERPIECE_WORKFLOW.md:183): requirement BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 (control; parent BP-RELEASE-TCB-001 does not settle it) -> BP-GLOBAL-AC-001 -> disposition -> evidence above -> owner decision (pending) -> independent review (not performed).
- Checks run here (verbatim result lines): adr007-preprincipal-openapi-schema.spec.ts "Tests:       4 passed, 4 total"; adr007-preprincipal-probe-outcomes.spec.ts "Tests:       8 passed, 8 total".
- Checks not run here: the cell's own remaining evidence listed under 'does NOT prove'.
- Reachability (two axes, docs/architecture/MASTERPIECE_WORKFLOW.md:433): current-impact reachability not assessed by this draft; activation reachability: the cell is PENDING and docs/product/PRODUCT_SPEC.md:751-752 says PENDING blocks approval and activation of the named profile.
- Independent review: NOT PERFORMED. Required for release-boundary changes (docs/architecture/MASTERPIECE_WORKFLOW.md:422-423, fresh-context). The reviewer must not be the drafter; none is named here.
- Owner: owner has not answered this cell; the signature is owner-only. Nothing here is a decision.
- Re-open condition: Repository evidence for the exact artifact set and an independent review of this receipt.

## Who must still act
- Independent reviewer: fresh-context review of this receipt (not performed).
- Engineering: boundary and empty-outcome tests against the exact artifact set.
- Owner: signature over question 19.

## Sources
- Each quoted source line above is a verbatim file line checked by the generating script in this session.
