# PROFILE-R2 receipt draft: register line 793, BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001, BP-GLOBAL-AC-003

Status: DRAFT - UNSIGNED - NOT A DECISION. Not accepted, settled, signed, or applied. No owner decision is made here. Canonical register value on this tree: PENDING (csv parse of docs/product/PRODUCT_REQUIREMENT_REGISTER.csv, this session).
This file does not edit the canonical register, any ADR, any answer sheet, or any receipt.
Structure copied from docs/product/receipts/profile-r1/RG-A1.md (a SIGNED N/A group receipt; headings Status, Reason, Approver, Evidence, Re-open condition). Structure only; it is not authority for this cell.
Binding: tree dev 8a802896ea (branch docs/r2-receipts-drafts-20261202, clean at start of this job). The draft commit adds only files under docs/product/receipts/drafts-20261202/.

## Cell
- Register: docs/product/PRODUCT_REQUIREMENT_REGISTER.csv line 793; requirement BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 (control; parent BP-RELEASE-TCB-001 does not settle it); profile_id PILOT_TEMPLATE_UNAPPROVED; row disposition PENDING_INDEPENDENT_SEMANTIC_REVIEW.
- Cell: BP-GLOBAL-AC-003 (register column BP_GLOBAL_AC_003) = PENDING.
- Global AC wording, docs/product/PRODUCT_SPEC.md:798: "Cross-tenant, cross-school, cross-role, cross-relationship, stale-authority, and direct-object-reference attacks are denied independently by NestJS and by applicable RLS/provider boundaries. Client guards are presentation evidence only and never a security control; service-role Prisma always supplies explicit tenant and applicable organization/resource predicates."

## Proposed disposition
- Proposed: APPLIES (agreed by the two blind records; the scope question is separate).
- Owner status: OWNER TO DECIDE. Scope question 8: the recommendation is to require the independent attack proofs in addition to content-absence checks (answer sheet line 113). The cell itself is agreed as APPLIES (per-ID draft line 28). Question 19 signature covers the agreement.
- Sources (quoted, verified against the file line this session):
  docs/product/receipts/PROFILE-R2-PER-ID-TRACEABILITY-DRAFT.md:28 "9 | control | BP-GLOBAL-AC-003 | APPLIES (agree) | A3:86,116 / B3:85,109 / comparison:35 | docs/product/PRODUCT_SPEC.md:714-723 | 793"
  docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md:113 "Recommended answer: Require the independent attack proofs in addition to content-absence checks."

## Evidence on this tree
- Command: `cd backend && NODE_OPTIONS=--max-old-space-size=8192 npx jest --runInBand --testPathPatterns 'src/auth/adr007-preprincipal-account-oracle.spec.ts'`
  Spec: `backend/src/auth/adr007-preprincipal-account-oracle.spec.ts`
  Title, line 74: describe('ADR-007 AC-006 / INV-SEC-020: an outage after the lookup does not tell a caller which address is an account (review F2)', () => {
  Title, line 98: it('both dependencies up and the password wrong: 401 for known, unknown and ambiguous alike', async () => {
  Title, line 109: it('an unknown address makes exactly the provider call a known one makes, against one fixed reserved address', async () => {
  Title, line 124: it('the fixed address and the submitted address are never written to a log or a query', async () => {
  Title, line 184: it('same scopes, limits and windows; the subject is only the submitted address, never the lookup result', async () => {
  Result line (verbatim, this session): "Tests:       7 passed, 7 total"

## Evidence strength: PARTIAL
Enumeration resistance is checked: known, unknown and ambiguous addresses get the identical answer, and the login budgets are charged identically. Cross-tenant, cross-school, cross-role, cross-relationship, stale-authority and direct-object-reference attacks are not run here.

## What the evidence does NOT prove
- independent denial of cross-tenant, cross-school, cross-role, cross-relationship, stale-authority and direct-object-reference attacks by NestJS and by RLS/provider boundaries (PRODUCT_SPEC.md:798);
- the absence-only alternative is not decided (question 8); this draft does not reduce the criterion.

## Receipt fields (MASTERPIECE_WORKFLOW.md)
- Chain (MASTERPIECE_WORKFLOW.md:183): requirement BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 (control; parent BP-RELEASE-TCB-001 does not settle it) -> BP-GLOBAL-AC-003 -> disposition -> evidence above -> owner decision (pending) -> independent review (not performed).
- Checks run here (verbatim result lines): adr007-preprincipal-account-oracle.spec.ts "Tests:       7 passed, 7 total".
- Checks not run here: the cell's own remaining evidence listed under 'does NOT prove'.
- Reachability (two axes, docs/architecture/MASTERPIECE_WORKFLOW.md:433): current-impact reachability not assessed by this draft; activation reachability: the cell is PENDING and docs/product/PRODUCT_SPEC.md:751-752 says PENDING blocks approval and activation of the named profile.
- Independent review: NOT PERFORMED. Required for release-boundary changes (docs/architecture/MASTERPIECE_WORKFLOW.md:422-423, fresh-context). The reviewer must not be the drafter; none is named here.
- Owner: owner has not answered this cell; the signature is owner-only. Nothing here is a decision.
- Re-open condition: Attack proofs bound to the exact artifact; owner answer to question 8.

## Who must still act
- Independent reviewer: fresh-context review of this receipt (not performed).
- Engineering: cross-account and scope attack proofs (answer sheet line 116).
- Owner: decision on question 8 and signature over question 19.

## Sources
- Each quoted source line above is a verbatim file line checked by the generating script in this session.
