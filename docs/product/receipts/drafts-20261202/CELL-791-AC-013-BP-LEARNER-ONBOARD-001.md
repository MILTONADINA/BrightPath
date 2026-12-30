# PROFILE-R2 receipt draft: register line 791, BP-LEARNER-ONBOARD-001, BP-GLOBAL-AC-013

Status: DRAFT - UNSIGNED - NOT A DECISION. Not accepted, settled, signed, or applied. No owner decision is made here. Canonical register value on this tree: PENDING (csv parse of docs/product/PRODUCT_REQUIREMENT_REGISTER.csv, this session).
This file does not edit the canonical register, any ADR, any answer sheet, or any receipt.
Structure copied from docs/product/receipts/profile-r1/RG-A1.md (a SIGNED N/A group receipt; headings Status, Reason, Approver, Evidence, Re-open condition). Structure only; it is not authority for this cell.
Binding: tree dev 8a802896ea (branch docs/r2-receipts-drafts-20261202, clean at start of this job). The draft commit adds only files under docs/product/receipts/drafts-20261202/.

## Cell
- Register: docs/product/PRODUCT_REQUIREMENT_REGISTER.csv line 791; requirement BP-LEARNER-ONBOARD-001 (row 50); profile_id FULL_SCOPE_PROPOSAL_UNAPPROVED; row disposition PENDING_INDEPENDENT_SEMANTIC_REVIEW.
- Cell: BP-GLOBAL-AC-013 (register column BP_GLOBAL_AC_013) = PENDING.
- Global AC wording, docs/product/PRODUCT_SPEC.md:808: "Every activatable requirement has exactly one explicit applicability entry for every global criterion and proposed profile. `N/A:<decision-receipt-ref>` resolves to the reason, approver and evidence; `PENDING` blocks; a bare `N/A`, blanket inheritance statement, parent-family row or omitted cell is not traceability."
- Row's own acceptance, docs/product/PRODUCT_SPEC.md:1036: "Create one learner record in the administrator's own school from typed or pasted minimum data, without creating a membership | `BP-LEARNER-ONBOARD-AC-001`: the record carries minimum data only (name, school learner number, status; date of birth or sex only if the LB-08 matrix requires them); a file, a period/cohort membership, a guardian or payer link, a login and imported history are refused or absent; after success the learner has no membership until `BP-ENROLMENT-CREATE-001` creates one |"

## Proposed disposition
- Proposed: APPLIES as an applicability entry only. Basis: the per-ID draft records APPLIES, with A3 and B3 agreeing; answer sheet question 19 recommends retaining the agreements.
- Owner status: OWNER TO DECIDE. No owner answer for this cell. A signature over question 19 would accept the recommendation. Row-specific owner questions remain: question 12 (duplicate rule; recommendation at answer sheet line 158), question 13 (data class; line 169), questions 25 and 26 (recommended at lines 319 and 331), question 27 (OWNER-ONLY; restrictive default, answer line 340).
- Sources (quoted, verified against the file line this session):
  docs/product/receipts/PROFILE-R2-PER-ID-TRACEABILITY-DRAFT.md:17 "1 | BP-LEARNER-ONBOARD-001 (row 50) | BP-GLOBAL-AC-013 | APPLIES (A3 and B3 agree) | A3:61 / B3:46 / comparison:27 | docs/audit/RECLASS_COMPARISON_20261129.md | 791"
  docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md:242 "Recommended answer: Retain the sixteen agreements; recommend APPLIES for each disputed control cell as in answers 5–7, without rewriting either blind review."
  docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md:158 "Recommended answer: Use the school-scoped learner number; return a typed conflict on a duplicate, with no merge, update or extra learner."
  docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md:169 "Recommended answer: Amend the data-class line to separate the learner from the later membership; onboarding accepts learner fields only."
  docs/evidence/profile-r2-owed-before-signature-20261202.md:161 "## 9. Learner onboarding and the published-policy gate (review open question; status Item 3b)"

## Evidence on this tree
- Command: `cd backend && NODE_OPTIONS=--max-old-space-size=8192 npx jest --runInBand --testPathPatterns 'src/learner-onboard/BP-LEARNER-ONBOARD-001.spec.ts'`
  Spec: `backend/src/learner-onboard/BP-LEARNER-ONBOARD-001.spec.ts`
  Title, line 257: describe('BP-LEARNER-ONBOARD-001 single-record onboarding', () => {
  Title, line 258: it('commit creates the learner with minimum data and no membership, and stores the replay record keyed by learner and intent (PRODUCT_SPEC S:1036; PROFILE-R2 Q26)', async () => {
  Title, line 389: it('BP-LEARNER-ONBOARD-001 PROFILE-R2 Q12: a single entry under a school learner number this school already holds is a typed duplicate in validate and commit, with no merge, update or extra learner', async () => {
  Result line (verbatim, this session): "Tests:       37 passed, 37 total"

## Evidence strength: NONE
The AC-013 applicability cell has no test. The spec above covers the row's own behaviour (learner created, no membership in the tested path); it is context for the row, not proof of the applicability entry.

## What the evidence does NOT prove
- that BP-LEARNER-ONBOARD-001 has an explicit AC-013 applicability entry (the cell is PENDING);
- every refused or absent effect in the row's own text (PRODUCT_SPEC.md:1036: file, membership, guardian or payer link, login, imported history); this draft did not check each of those tests;
- the learner-only split and absent-effects proof the answer sheet and per-ID draft name as owed (per-ID draft section 4, item 4; docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md:364);
- the policy-gate decision (per-ID draft section 9; docs/evidence/profile-r2-owed-before-signature-20261202.md:161);
- any owner decision on questions 12, 13, 25, 26 or 27.

## Receipt fields (MASTERPIECE_WORKFLOW.md)
- Chain (MASTERPIECE_WORKFLOW.md:183): requirement BP-LEARNER-ONBOARD-001 (row 50) -> BP-GLOBAL-AC-013 -> disposition -> evidence above -> owner decision (pending) -> independent review (not performed).
- Checks run here (verbatim result lines): ROW50 "Tests:       37 passed, 37 total".
- Checks not run here: the cell's own remaining evidence listed under 'does NOT prove'.
- Reachability (two axes, docs/architecture/MASTERPIECE_WORKFLOW.md:433): current-impact reachability not assessed by this draft; activation reachability: the cell is PENDING and docs/product/PRODUCT_SPEC.md:751-752 says PENDING blocks approval and activation of the named profile.
- Independent review: NOT PERFORMED. Required for release-boundary changes (docs/architecture/MASTERPIECE_WORKFLOW.md:422-423, fresh-context). The reviewer must not be the drafter; none is named here.
- Owner: owner has not answered the cell; the signature is owner-only. Nothing here is a decision.
- Re-open condition: Owner answers to questions 12, 13, 25, 26, 27 and signature over question 19; engineering split and absent-effects proof; independent review of this receipt.

## Who must still act
- Engineering: split and verify the row-50 learner-only path and absent-effects proof (docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md:364).
- Independent reviewer: review of this receipt (not performed).
- Owner: signature over question 19; questions 12, 13, 25, 26, 27.

## Sources
- Each quoted source line above is a verbatim file line checked by the generating script in this session.
