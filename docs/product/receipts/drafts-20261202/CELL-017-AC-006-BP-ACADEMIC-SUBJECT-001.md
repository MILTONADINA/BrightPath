# PROFILE-R2 receipt draft: register line 6, BP-ACADEMIC-SUBJECT-001 (row 17), BP-GLOBAL-AC-006

Status: DRAFT - UNSIGNED - NOT A DECISION. Not accepted, settled, signed, or applied. No owner decision is made here. Canonical register value on this tree: PENDING (csv parse of docs/product/PRODUCT_REQUIREMENT_REGISTER.csv, this session).
This file does not edit the canonical register, any ADR, any answer sheet, or any receipt.
Structure copied from docs/product/receipts/profile-r1/RG-A1.md (a SIGNED N/A group receipt; headings Status, Reason, Approver, Evidence, Re-open condition). Structure only; it is not authority for this cell.
Binding: tree dev 8a802896ea (branch docs/r2-receipts-drafts-20261202, clean at start of this job). The draft commit adds only files under docs/product/receipts/drafts-20261202/.

## Cell
- Register: docs/product/PRODUCT_REQUIREMENT_REGISTER.csv line 6; requirement BP-ACADEMIC-SUBJECT-001 (row 17); profile_id PILOT_TEMPLATE_UNAPPROVED; row disposition APPROVED_REQUIREMENT.
- Cell: BP-GLOBAL-AC-006 (register column BP_GLOBAL_AC_006) = PENDING.
- Global AC wording, docs/product/PRODUCT_SPEC.md:801: "Dates use the authoritative school timezone and calendar semantics; money uses exact decimal/minor-unit arithmetic and never combines currencies without an explicit conversion contract"
- Row's own acceptance, docs/product/PRODUCT_SPEC.md:1028: "Create/supersede one school subject definition | `BP-ACADEMIC-SUBJECT-AC-001`: duplicate code/name, curriculum-version change and in-use archive preserve referenced history and school scope |"

## Proposed disposition
- Proposed: APPLIES (owner's provenance answer, question 4). Evidence obligation only.
- Owner status: Owner answered APPLIES, recorded as provenance and not a signature. The signature and the settlement of the canonical cell are owner-only (features/feature-24-locale-policy.md, line 350). Answer sheet question 4, line 62: "OWNER ANSWER (provenance, not a signature): APPLIES".
- Sources (quoted, verified against the file line this session):
  docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md:62 "OWNER ANSWER (provenance, not a signature): APPLIES"
  docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md:70 "Answer: APPLIES, as recorded above. Canonical PENDING is not edited here; it changes only through the competent durable receipt."
  features/feature-24-locale-policy.md:350 "- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only."

## Evidence on this tree
- Command: `cd backend && NODE_OPTIONS=--max-old-space-size=8192 npx jest --runInBand --testPathPatterns 'src/locale-policy/locale-policy.AC-006.school-date.spec.ts'`
  Spec: `backend/src/locale-policy/locale-policy.AC-006.school-date.spec.ts`
  Title, line 113: it('[BP-GLOBAL-AC-006 BP-ACADEMIC-SUBJECT-001] a UTC+3 school at 22:30 UTC is on the next school day, so the subject version starting that day is in force', async () => {
  Title, line 143: it('[BP-GLOBAL-AC-006 BP-ACADEMIC-SUBJECT-001] a UTC-5 school at 03:00 UTC is still on the previous school day, so the subject version starting the next UTC day is not yet in force', async () => {
  Title, line 196: it('[BP-GLOBAL-AC-006 BP-ACADEMIC-SUBJECT-001] supersede closes the prior version on the new version school date and starts the new one there', async () => {
  Result line (verbatim, this session): "Tests:       8 passed, 8 total"
- Command: `node --test supabase/migrations/tests/BP-ACADEMIC-SUBJECT-001.effective-dates.test.mjs`
  Spec: `supabase/migrations/tests/BP-ACADEMIC-SUBJECT-001.effective-dates.test.mjs`
  Title, line 114: test("[BP-GLOBAL-AC-006 BP-ACADEMIC-SUBJECT-001] backfill sets effective_from to the calendar date in the tenant's timezone, not UTC", async () => {
  Title, line 130: test("[BP-GLOBAL-AC-006 BP-ACADEMIC-SUBJECT-001] a superseded version ends where its successor starts; the open version has no end; an archived legacy version ends on its archive school date", async () => {
  Title, line 223: test("[BP-GLOBAL-AC-006 BP-ACADEMIC-SUBJECT-001] RLS stays enabled on the subject version table after the migration", async () => {
  Result line (verbatim, this session): "ℹ pass 7"
- Command: `cd apps/portal && npx vitest run src/pages/settings/locale-policy/BP-GLOBAL-AC-006.school-date.test.tsx --maxWorkers=3`
  Spec: `apps/portal/src/pages/settings/locale-policy/BP-GLOBAL-AC-006.school-date.test.tsx`
  Title, line 120: it('[BP-GLOBAL-AC-006 BP-ACADEMIC-SUBJECT-001] shows each subject effective date and which version is in force today', async () => {
  Title, line 147: it('[BP-GLOBAL-AC-006 BP-ACADEMIC-SUBJECT-001] refuses an effective date that is not YYYY-MM-DD and sends nothing', async () => {
  Result line (verbatim, this session): "      Tests  5 passed (5)"

## Evidence strength: PARTIAL
The school-date clause is covered for subject versions: in-force by school timezone, backfill of effective_from in the tenant's timezone rather than UTC, supersede and archive windows on the school date, and RLS on the version table (migration test, 7 passed). The money clause has no subject-version evidence, and no recorded vacuous-subcase evidence exists (answer sheet line 81).

## What the evidence does NOT prove
- the money clause of PRODUCT_SPEC.md:801 for subjects (no recorded absence evidence);
- calendar semantics beyond the version-in-force and window rules shown by these titles;
- the row's own acceptance text (PRODUCT_SPEC.md:1028) is not covered by the date specs.

## Receipt fields (MASTERPIECE_WORKFLOW.md)
- Chain (MASTERPIECE_WORKFLOW.md:183): requirement BP-ACADEMIC-SUBJECT-001 (row 17) -> BP-GLOBAL-AC-006 -> disposition -> evidence above -> owner decision (pending) -> independent review (not performed).
- Checks run here (verbatim result lines): locale-policy.AC-006.school-date.spec.ts "Tests:       8 passed, 8 total"; BP-ACADEMIC-SUBJECT-001.effective-dates.test.mjs "ℹ pass 7"; BP-GLOBAL-AC-006.school-date.test.tsx "      Tests  5 passed (5)".
- Checks not run here: the cell's own remaining evidence listed under 'does NOT prove'.
- Reachability (two axes, docs/architecture/MASTERPIECE_WORKFLOW.md:433): current-impact reachability not assessed by this draft; activation reachability: the cell is PENDING and docs/product/PRODUCT_SPEC.md:751-752 says PENDING blocks approval and activation of the named profile.
- Independent review: NOT PERFORMED. Required for release-boundary changes (docs/architecture/MASTERPIECE_WORKFLOW.md:422-423, fresh-context). The reviewer must not be the drafter; none is named here.
- Owner: owner answered as provenance; the signature and canonical settlement are owner-only. Nothing here is a decision.
- Re-open condition: Money subcase recorded and calendar evidence bound to the exact tree; independent review; owner signature.

## Who must still act
- Engineering: recorded absence (vacuous) money subcase for subjects, and calendar-semantics evidence.
- Independent reviewer: review of this receipt (not performed).
- Owner: signature and canonical settlement (features/feature-24-locale-policy.md, line 350).

## Sources
- Each quoted source line above is a verbatim file line checked by the generating script in this session.
