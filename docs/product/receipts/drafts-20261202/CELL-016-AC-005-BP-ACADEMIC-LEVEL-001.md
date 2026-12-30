# PROFILE-R2 receipt draft: register line 5, BP-ACADEMIC-LEVEL-001 (row 16), BP-GLOBAL-AC-005

Status: DRAFT - UNSIGNED - NOT A DECISION. Not accepted, settled, signed, or applied. No owner decision is made here. Canonical register value on this tree: PENDING (csv parse of docs/product/PRODUCT_REQUIREMENT_REGISTER.csv, this session).
This file does not edit the canonical register, any ADR, any answer sheet, or any receipt.
Structure copied from docs/product/receipts/profile-r1/RG-A1.md (a SIGNED N/A group receipt; headings Status, Reason, Approver, Evidence, Re-open condition). Structure only; it is not authority for this cell.
Binding: tree dev 8a802896ea (branch docs/r2-receipts-drafts-20261202, clean at start of this job). The draft commit adds only files under docs/product/receipts/drafts-20261202/.

## Cell
- Register: docs/product/PRODUCT_REQUIREMENT_REGISTER.csv line 5; requirement BP-ACADEMIC-LEVEL-001 (row 16); profile_id PILOT_TEMPLATE_UNAPPROVED; row disposition APPROVED_REQUIREMENT.
- Cell: BP-GLOBAL-AC-005 (register column BP_GLOBAL_AC_005) = PENDING.
- Global AC wording, docs/product/PRODUCT_SPEC.md:800: "Offline/degraded operation visibly distinguishes draft, locally retained intent, pending, committed, conflicted, rejected, stale and indeterminate state. Server-acknowledged work is durable; local intent survives supported process restart and storage migration while its device storage remains recoverable, the principal remains authorized, and retention policy permits it. Logout, revocation or custody policy may instead require a safe lock/purge with an explicit unsynced-intent warning and authorized recovery path. Physical device loss before sync is an explicit RPO limitation, not a fabricated recovery claim."
- Row's own acceptance, docs/product/PRODUCT_SPEC.md:1027: "Create/supersede one approved school grade/level structure | `BP-ACADEMIC-LEVEL-AC-001`: institution-type mismatch, cross-school reuse and in-use change cannot corrupt current memberships or historical labels |"

## Proposed disposition
- Proposed: APPLIES (owner's provenance answer, question 1). Evidence obligation only; the cell stays PENDING until the receipt exists.
- Owner status: Owner answered APPLIES, recorded as provenance and not a signature. The signature and the settlement of the canonical cell are owner-only (features/feature-24-locale-policy.md, line 350). Answer sheet question 1, line 20: "OWNER ANSWER (provenance, not a signature): APPLIES".
- Sources (quoted, verified against the file line this session):
  docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md:20 "OWNER ANSWER (provenance, not a signature): APPLIES"
  docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md:21 "On 2026-11-29 02:18 CST the owner chose, in the session dialog, “APPLIES to all four (Recommended)” for: “should the level structure and subject structure rows (16 and 17) each owe degraded-network/durability evidence and school-date evidence before they can be enabled?”"
  docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md:28 "Answer: APPLIES, as recorded above. Canonical PENDING is not edited here; it changes only through the competent durable receipt."
  features/feature-24-locale-policy.md:350 "- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only."

## Evidence on this tree
- Command: `cd backend && NODE_OPTIONS=--max-old-space-size=8192 npx jest --runInBand --testPathPatterns 'src/locale-policy/locale-policy.AC-005.replay.spec.ts'`
  Spec: `backend/src/locale-policy/locale-policy.AC-005.replay.spec.ts`
  Title, line 89: describe('AC-005 lost-response replay: level structures (BP-ACADEMIC-LEVEL-001)', () => {
  Title, line 90: it('[BP-GLOBAL-AC-005 BP-ACADEMIC-LEVEL-001 FR-006] a lost level-structure create response retries under the same intent and replays the first version without a second version row', async () => {
  Title, line 103: it('[BP-GLOBAL-AC-005 BP-ACADEMIC-LEVEL-001 FR-006] a different level-structure create under the same intent is refused before any write', async () => {
  Result line (verbatim, this session): "Tests:       10 passed, 10 total"
- Command: `cd apps/portal && npx vitest run src/tests/pages/settings/locale-policy/LocalePolicy.AC-005.test.tsx --maxWorkers=3`
  Spec: `apps/portal/src/tests/pages/settings/locale-policy/LocalePolicy.AC-005.test.tsx`
  Title, line 68: describe('BP-GLOBAL-AC-005 rows 16 and 17: lost-response states on the level and subject screens', () => {
  Title, line 74: it('[BP-GLOBAL-AC-005 BP-ACADEMIC-LEVEL-001 FR-006] a lost level-structure save shows an indeterminate state, and retrying reuses the same intent', async () => {
  Title, line 112: it('[BP-GLOBAL-AC-005 BP-ACADEMIC-LEVEL-001 FR-006] a level-structure save the server refuses is a failure, not an indeterminate state', async () => {
  Result line (verbatim, this session): "      Tests  5 passed (5)"

## Evidence strength: PARTIAL
Covers the server side of the lost-response replay for level structures: a lost create or supersede response retries under the same intent and replays the first version with no second row; a different request under the same intent is refused. The AC's own wording (quoted above) also requires device-side visible states for draft, locally retained intent, pending, committed, conflicted, rejected, stale and indeterminate; local intent surviving process restart and storage migration; degraded-network behaviour; and the stated physical-loss RPO limit. None of those is shown here.

## What the evidence does NOT prove
- device-side visible states for locally retained intent and the rest of the listed states (PRODUCT_SPEC.md:800);
- local intent surviving supported restart and storage migration on the device;
- degraded-network behaviour and the explicit physical-loss RPO limitation;
- the row's own acceptance text (PRODUCT_SPEC.md:1027): institution-type mismatch, cross-school reuse and in-use change are not covered by these specs.

## Receipt fields (MASTERPIECE_WORKFLOW.md)
- Chain (MASTERPIECE_WORKFLOW.md:183): requirement BP-ACADEMIC-LEVEL-001 (row 16) -> BP-GLOBAL-AC-005 -> disposition -> evidence above -> owner decision (pending) -> independent review (not performed).
- Checks run here (verbatim result lines): locale-policy.AC-005.replay.spec.ts "Tests:       10 passed, 10 total"; LocalePolicy.AC-005.test.tsx "      Tests  5 passed (5)".
- Checks not run here: the cell's own remaining evidence listed under 'does NOT prove'.
- Reachability (two axes, docs/architecture/MASTERPIECE_WORKFLOW.md:433): current-impact reachability not assessed by this draft; activation reachability: the cell is PENDING and docs/product/PRODUCT_SPEC.md:751-752 says PENDING blocks approval and activation of the named profile.
- Independent review: NOT PERFORMED. Required for release-boundary changes (docs/architecture/MASTERPIECE_WORKFLOW.md:422-423, fresh-context). The reviewer must not be the drafter; none is named here.
- Owner: owner answered as provenance; the signature and canonical settlement are owner-only. Nothing here is a decision.
- Re-open condition: Device-side AC-005 evidence bound to the exact tree, an independent review, and the owner's own signed commit.

## Who must still act
- Engineering: device-side offline and degraded-network evidence for the level screen, on the low-end measurement device the profile requires (AGENTS.md section 7).
- Independent reviewer: review of this receipt (not performed).
- Owner: signature and canonical settlement (features/feature-24-locale-policy.md, line 350).

## Sources
- Each quoted source line above is a verbatim file line checked by the generating script in this session.
