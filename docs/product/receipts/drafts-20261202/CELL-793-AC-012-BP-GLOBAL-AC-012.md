# PROFILE-R2 receipt draft: register line 793, BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001, BP-GLOBAL-AC-012

Status: DRAFT - UNSIGNED - NOT A DECISION. Not accepted, settled, signed, or applied. No owner decision is made here. Canonical register value on this tree: PENDING (csv parse of docs/product/PRODUCT_REQUIREMENT_REGISTER.csv, this session).
This file does not edit the canonical register, any ADR, any answer sheet, or any receipt.
Structure copied from docs/product/receipts/profile-r1/RG-A1.md (a SIGNED N/A group receipt; headings Status, Reason, Approver, Evidence, Re-open condition). Structure only; it is not authority for this cell.
Binding: tree dev 8a802896ea (branch docs/r2-receipts-drafts-20261202, clean at start of this job). The draft commit adds only files under docs/product/receipts/drafts-20261202/.

## Cell
- Register: docs/product/PRODUCT_REQUIREMENT_REGISTER.csv line 793; requirement BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 (control; parent BP-RELEASE-TCB-001 does not settle it); profile_id PILOT_TEMPLATE_UNAPPROVED; row disposition PENDING_INDEPENDENT_SEMANTIC_REVIEW.
- Cell: BP-GLOBAL-AC-012 (register column BP_GLOBAL_AC_012) = PENDING.
- Global AC wording, docs/product/PRODUCT_SPEC.md:807: "A mutation proves each controlling check can fail; the production-mode build and exact tested artifact are content-addressed; no skip, mask, warning suppression, or implementation-authored assertion is accepted as sole proof"

## Proposed disposition
- Proposed: APPLIES (agreed by the two blind records).
- Owner status: OWNER TO DECIDE. No owner answer for this cell. The cell is an agreed classification (per-ID draft). A signature over question 19 would accept the recommendation to retain the agreements.
- Sources (quoted, verified against the file line this session):
  docs/product/receipts/PROFILE-R2-PER-ID-TRACEABILITY-DRAFT.md:37 "18 | control | BP-GLOBAL-AC-012 | APPLIES (agree) | A3:95,134 / B3:94,118 / comparison:44 | docs/product/PRODUCT_SPEC.md:721-723, 807 | 793"
  docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md:242 "Recommended answer: Retain the sixteen agreements; recommend APPLIES for each disputed control cell as in answers 5–7, without rewriting either blind review."

## Evidence on this tree
- Command: `cd backend && NODE_OPTIONS=--max-old-space-size=8192 npx jest --runInBand --testPathPatterns 'src/release-authority/adr007-preprincipal-ac012-receipt.spec.ts'`
  Spec: `backend/src/release-authority/adr007-preprincipal-ac012-receipt.spec.ts`
  Title, line 222: it('userId in a built artifact yields no producer evidence and refuses enablement', async () => {
  Result line (verbatim, this session): "Tests:       52 passed, 52 total"
- Command: `cd backend && NODE_OPTIONS=--max-old-space-size=8192 npx jest --runInBand --testPathPatterns 'src/release-authority/adr007-preprincipal-evidence-digest-binding.spec.ts'`
  Spec: `backend/src/release-authority/adr007-preprincipal-evidence-digest-binding.spec.ts`
  Title, line 53: describe('the response evidence is bound to the artifact digest', () => {
  Title, line 57: it('accepts the proof produced for this artifact', () => {
  Title, line 63: it('refuses a self-consistent proof produced for another artifact', () => {
  Result line (verbatim, this session): "Tests:       2 passed, 2 total"

## Evidence strength: PARTIAL
These check that a built artifact without producer evidence refuses enablement and that response evidence is bound to one artifact digest. They are not a mutation proof that each controlling check can fail. The review record names the control-specific mutation proof as owed (docs/evidence/profile-r2-owed-before-signature-20261202.md:109).

## What the evidence does NOT prove
- a mutation proof that each controlling check fails on a deliberate defect (PRODUCT_SPEC.md:807);
- production-mode build and content-addressed exact artifact for this control.

## Receipt fields (MASTERPIECE_WORKFLOW.md)
- Chain (MASTERPIECE_WORKFLOW.md:183): requirement BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 (control; parent BP-RELEASE-TCB-001 does not settle it) -> BP-GLOBAL-AC-012 -> disposition -> evidence above -> owner decision (pending) -> independent review (not performed).
- Checks run here (verbatim result lines): adr007-preprincipal-ac012-receipt.spec.ts "Tests:       52 passed, 52 total"; adr007-preprincipal-evidence-digest-binding.spec.ts "Tests:       2 passed, 2 total".
- Checks not run here: the cell's own remaining evidence listed under 'does NOT prove'.
- Reachability (two axes, docs/architecture/MASTERPIECE_WORKFLOW.md:433): current-impact reachability not assessed by this draft; activation reachability: the cell is PENDING and docs/product/PRODUCT_SPEC.md:751-752 says PENDING blocks approval and activation of the named profile.
- Independent review: NOT PERFORMED. Required for release-boundary changes (docs/architecture/MASTERPIECE_WORKFLOW.md:422-423, fresh-context). The reviewer must not be the drafter; none is named here.
- Owner: owner has not answered this cell; the signature is owner-only. Nothing here is a decision.
- Re-open condition: Mutation evidence bound to the exact artifact; independent review.

## Who must still act
- Independent reviewer: fresh-context review of this receipt (not performed).
- Engineering: mutation proof for each controlling check.
- Owner: signature over question 19.

## Sources
- Each quoted source line above is a verbatim file line checked by the generating script in this session.
