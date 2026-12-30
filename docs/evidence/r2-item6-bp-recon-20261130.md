# R2 section 8 item 6 (BP-RECON-001 and BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001): state on this tree

Date: 2026-11-30. Base: dev 62479e1f99, branch docs/r2-item6-bp-recon-001-20261130.
Scope: read-only inventory plus this note. No code, register cell, profile, ADR,
answer sheet, receipt or canonical lifecycle state was changed. Nothing here is
a signature, an approval or a discharge of the control.

Sources read: receipt section 8 item 6 at
~/Projects/BrightPath-runtime/work/w-profile-r2-q27-1130/docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md:377-383
(the dev copy of the same item is at docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md:377-383);
readiness note ~/Projects/BrightPath-runtime/work/w-profile-r2-readiness-1130/docs/evidence/profile-r2-readiness-20261130.md
(item 6 row, line 24); delta review docs/product/receipts/profile-r1/PROFILE_R2_AMENDMENT_DELTA_REVIEW_20261128.md.

## 1. Where the two IDs appear

BP-RECON-001 (task node, not a register row):
- docs/product/BLUEPRINT_RECONCILIATION_TASKS.json:54 (id), :69 and :37 (added
  by commit 42f3063e2c), :74 (review_allocation: "Source-bound review allocation
  only; it is not a semantic disposition, product approval, or release profile.").
- scripts/masterpiece/engineering-graph.json:694 and scheduler tests under
  scripts/masterpiece/test_*.py (graph node reference only).
- docs/product/PRODUCT_REQUIREMENT_REGISTER.csv: 0 rows (grep -c "BP-RECON-001" = 0).

BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 (control prerequisite, parent BP-RELEASE-TCB-001):
- Register: docs/product/PRODUCT_REQUIREMENT_REGISTER.csv:793 (CONTROL_PREREQUISITE,
  acceptance BP-RELEASE-PRE-PRINCIPAL-RESPONSE-AC-001, thirteen PENDING cells in
  BP_GLOBAL_AC_001..BP_GLOBAL_AC_013). Added by commit 47c34b04d4.
- Requirement text: docs/product/PRODUCT_SPEC.md:577-590.
- Catalogue: backend/src/release-catalogue/release-catalogue.entries.ts:31-36
  (constant PRE_PRINCIPAL_RESPONSE_ACCEPTANCE), used at :490, :549, :580. Commit 47c34b04d4.
  Pattern count of pre-principal references in that file: 21 (readiness note says 18;
  the counting pattern is not recorded there, so the difference is unexplained).
- Reconciliation task entry: docs/product/BLUEPRINT_RECONCILIATION_TASKS.json:37, :69.
- Backend: 45 spec files and 48 non-spec .ts files match the release-auth, preprincipal
  and pre-principal names under backend/src (find, this session).

## 2. Which ACs apply (the 13 cells)

Register row 793 holds 13 PENDING cells, BP-GLOBAL-AC-001 to -013 (CSV line 793).
Two classifications exist and they disagree on three cells:
- docs/audit/RECLASS_A3_20261129.md:122 AC-006=PENDING_OWNER; :126 AC-008=APPLIES;
  :128 AC-009=APPLIES.
- docs/audit/RECLASS_B3_20261129.md:112 AC-006, :114 AC-008, :115 AC-009 = N/A_RECEIPT_REQUIRED.
- docs/audit/RECLASS_COMPARISON_20261129.md: 19 compared, 16 AGREE, 3 DISAGREE
  (D1 AC-006, D2 AC-008, D3 AC-009), resolved only by owner interpretation.
The other ten cells agree (APPLIES, AC-001 to -005, -007, -010 to -013). AC-005 is tagged online_only.

## 3. The four items in the task

(a) Added requirement/AC review
- Exists: the requirement ID and AC ID were added to BP-RECON-001 at
  BLUEPRINT_RECONCILIATION_TASKS.json:37 and :69 (commit 42f3063e2c). The delta review
  calls these "added review-allocation entries, not a disposition" (delta review :326-328)
  and says they are "not just a pin refresh" (delta review :481-483).
- Not done: no review record independently classifies the 13 cells. Delta F1
  (HIGH, delta review section 9) says the control is outside the K14 reconciliation
  subject (reconcile.py:165, :188), so `--check` does not cover it.
- Still to produce: a review record for the added requirement/AC binding and a
  classification of all 13 cells. Owner: ENGINEERING, then INDEPENDENT-REVIEW.
- Test run here: none specific to this item.

(b) Independently reviewed admission-contract tuples
- Exists: RequirementEvidenceBinding (catalogue_operation_id, requirement_id,
  acceptance_id, evidence_digest) at backend/src/release-authority/release-authority.types.ts:117-121.
  Admission checks at backend/src/release-authority/profile-evidence-admission.helper.ts:176-198
  require exact canonicalJson equality per enabled operation and reject substituted tuples.
- Not done: no code derives the contract from acceptance_ids; delta review :399-412
  says appending an AC to the catalogue alone does not enforce its evidence. No
  independently reviewed tuple for the new acceptance exists on this tree.
- Test: backend/src/release-authority/adr007-preprincipal-evidence-digest-binding.spec.ts
  (describe "the response evidence is bound to the artifact digest", :53) passes in the run
  in section 4. It tests digest binding of response evidence, not a reviewed tuple set.
- Still to produce: an independently reviewed tuple set for the new acceptance, its
  admission test, and an admission test that refuses a missing or substituted tuple.
  Owner: ENGINEERING, then INDEPENDENT-REVIEW.

(c) Exact-artifact response, key and mutation evidence
- Exists: response evidence helper backend/src/release-authority/pre-principal-response-evidence.helper.ts;
  specs including adr007-preprincipal-account-oracle.spec.ts, adr007-preprincipal-openapi-schema.spec.ts,
  adr007-preprincipal-503-single-body.spec.ts, adr007-preprincipal-publication-key.spec.ts. All pass (section 4).
- Not verified here: whether each spec tests a controlling check that RECLASS_B3 G-12 lists
  (extra field, flag present, raw identifier, key-absent sign-in, key generated at boot).
  I did not read those specs line by line.
- Not produced: no mutation run exists for this control in this session. I did not
  run a mutation (it would require editing source, outside the permitted paths).
- Still to produce: per-check mutation evidence on the exact content-addressed artifact
  (RECLASS_B3 G-10, G-12), key-absent refusal evidence (G-11), and the admission tuples above.
  Owner: ENGINEERING, then INDEPENDENT-REVIEW.

(d) Decision on G-3/G-4 evidence allocation
- Open questions: RECLASS_B3_20261129.md:85 (G-3) and :87 (G-4) say the sources do not decide.
- Owner questions: docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md
  question 8 (lines 107-116, attack proofs for AC-003; recommended: require attack proofs
  as well as content-absence) and question 9 (lines 118-128, replay/concurrency for AC-004;
  recommended: explicit control entry).
- Status: recommended answers only; the owner has not signed them (receipt section 7, item 7).
- Still to produce: owner signature of questions 8 and 9 (OWNER); then per-row evidence entries
  for AC-003 and AC-004 bound to the admission tuples in (b) (ENGINEERING), then independent review.
  Blanket inheritance from dependent rows is not allowed (PRODUCT_SPEC.md:808).

## 4. Tests run here

Command: cd backend && ./node_modules/.bin/jest --maxWorkers=3 <the 45 spec files matching
find backend/src backend/test -name "*.spec.ts" with names release-auth*, *preprincipal*,
*pre-principal* (list in the run log); log in $TMPDIR/r2i6/jest-release-preprincipal.log.
Result: Test Suites: 45 passed, 45 total; Tests: 733 passed, 733 total; exit 0.
The two repo-contract files backend/src/release-authority/release-auth-p2-gap2-admin-leaf.repo-contract.test.ts
and release-auth-ac-003.state-machine.repo-contract.test.ts use the .test.ts suffix; the
jest testRegex is ".*\.spec\.ts$" (backend/package.json:169), so they are not run by the
backend unit command and were not run here. The canonical backend runner was not run.

## 5. Register row: must one be added?

- For the control: no source found requires a new row. Row 793 already exists. The receipt
  (section 8 item 1, :342-348 and item 6, :377-383) asks for per-ID/profile traceability
  of the thirteen cells, not a new row. The delta review decides only that a row outside the
  K14 subject is "not independently classified merely because --check succeeds" (:293-298).
- For BP-RECON-001: no source decides whether a register row is needed. The readiness note
  (line 95) says the same. Two candidates:
  A. Keep BP-RECON-001 as a reconciliation task entry only (current state). Cost: no register
     edit; the receipt must state this, because item 6 presently reads as if the review
     needs its own row.
  B. Add a BP-RECON-001 register row. Cost: a canonical register edit outside this task's
     permitted paths, plus ACs and cell classifications for it, plus K14 subject coverage
     (reconcile.py) decisions. Requires the canonical process.
- Neither candidate was chosen here. This is an open question for the owner and reviewer.

## 6. Discrepancies noted

- A3 and B3 disagree on AC-006, AC-008, AC-009 (section 2). The comparison records the disagreement; it is not resolved.
- Pre-principal reference count in the catalogue: 21 here, 18 in the readiness note.
- The receipt copy at the dev path and the q27 copy have different bytes (md5 37b3c86166... vs e1a6a2cff0...);
  item 6 wording is identical in both at lines 377-383.

## 7. Status

Item 6 is OPEN. Nothing in this note closes any part of it.
