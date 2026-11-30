# PROFILE-R2 per-ID/profile traceability (draft)

Status: DRAFT — NOT SIGNED

Drafted 2026-11-30 on branch `docs/r2-item1-per-id-receipts-20261130` (base dev `62479e1f99`) for PROFILE-R2 section 8 item 1 (`PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md`). This draft records traceability only. It approves nothing, settles no register cell, decides no owner question, changes no profile, ADR, answer sheet or receipt, and is not a durable decision receipt. Owner decisions D1 to D3 and questions 5 to 7 remain open.

Scope: 19 rows = 6 agreed classifications for rows 50, 51 and 55 (AC-013 applicability plus each row's own acceptance ID) and 13 new-control cells for `BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001` (register line 793). Of these, 16 are register cells (3 AC-013 cells on lines 790 to 792, 13 control cells on line 793). The three own acceptance IDs are text definitions (PRODUCT_SPEC.md:1036 to 1038) and have no register cell.

Sources: A3 = `docs/audit/RECLASS_A3_20261129.md`; B3 = `docs/audit/RECLASS_B3_20261129.md`; comparison = `docs/audit/RECLASS_COMPARISON_20261129.md`; register = `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`; spec = `docs/product/PRODUCT_SPEC.md`; answer sheet = `docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md`. Line numbers are of those files on this tree.

## 1. Per-cell table

Columns: # | requirement | AC | classification | A3 line / B3 line / comparison line | evidence path on this tree | register line.

Rows 50, 51, 55 (agreed; comparison rows 1 to 6):

1 | BP-LEARNER-ONBOARD-001 (row 50) | BP-GLOBAL-AC-013 | APPLIES (A3 and B3 agree) | A3:61 / B3:46 / comparison:27 | docs/audit/RECLASS_COMPARISON_20261129.md | 791
2 | BP-LEARNER-ONBOARD-BATCH-001 (row 51) | BP-GLOBAL-AC-013 | APPLIES (agree) | A3:63 / B3:47 / comparison:28 | docs/audit/RECLASS_COMPARISON_20261129.md | 792
3 | BP-ENROLMENT-BATCH-001 (row 55) | BP-GLOBAL-AC-013 | APPLIES (agree) | A3:65 / B3:48 / comparison:29 | docs/audit/RECLASS_COMPARISON_20261129.md | 790
4 | BP-LEARNER-ONBOARD-001 (row 50) | BP-LEARNER-ONBOARD-AC-001 | DEFINED (own acceptance text, not satisfied; agree) | A3:62 / B3:60 / comparison:30 | docs/product/PRODUCT_SPEC.md:1036 | 791 (no register cell)
5 | BP-LEARNER-ONBOARD-BATCH-001 (row 51) | BP-LEARNER-ONBOARD-BATCH-AC-001 | DEFINED (agree) | A3:64 / B3:61 / comparison:31 | docs/product/PRODUCT_SPEC.md:1037 | 792 (no register cell)
6 | BP-ENROLMENT-BATCH-001 (row 55) | BP-ENROLMENT-BATCH-AC-001 | DEFINED (agree) | A3:66 / B3:62 / comparison:32 | docs/product/PRODUCT_SPEC.md:1038 | 790 (no register cell)

Control `BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001` (comparison rows 7 to 19; B3 numbers its criteria G-1 to G-13 at B3:83 to 95, verdicts at B3:107 to 119; control definition at PRODUCT_SPEC.md:714-723, catalogue acceptance reference at backend/src/release-catalogue/release-catalogue.entries.ts:37):

7 | control | BP-GLOBAL-AC-001 | APPLIES (agree) | A3:84,112 / B3:83,107 / comparison:33 | docs/product/PRODUCT_SPEC.md:714-723 | 793
8 | control | BP-GLOBAL-AC-002 | APPLIES (agree) | A3:85,114 / B3:84,108 / comparison:34 | docs/product/PRODUCT_SPEC.md:714-723 | 793
9 | control | BP-GLOBAL-AC-003 | APPLIES (agree) | A3:86,116 / B3:85,109 / comparison:35 | docs/product/PRODUCT_SPEC.md:714-723 | 793
10 | control | BP-GLOBAL-AC-004 | APPLIES (agree) | A3:87,118 / B3:86,110 / comparison:36 | docs/product/PRODUCT_SPEC.md:714-723 | 793
11 | control | BP-GLOBAL-AC-005 | APPLIES, online_only (agree) | A3:88,120 / B3:87,111 / comparison:37 | docs/product/PRODUCT_SPEC.md:714-723 | 793
12 | control | BP-GLOBAL-AC-006 | UNRESOLVED (D1): A3 PENDING_OWNER; B3 N/A (receipt required); interim PENDING_OWNER | A3:89,122 / B3:88,112 / comparison:38, D1 at :53 | docs/product/PRODUCT_SPEC.md:801 (school-date/money clause) | 793
13 | control | BP-GLOBAL-AC-007 | APPLIES (agree) | A3:90,124 / B3:89,113 / comparison:39 | docs/product/PRODUCT_SPEC.md:714-723 | 793
14 | control | BP-GLOBAL-AC-008 | UNRESOLVED (D2): A3 APPLIES; B3 N/A (receipt required); interim APPLIES | A3:91,126 / B3:90,114 / comparison:40, D2 at :82 | docs/product/PRODUCT_SPEC.md:803 | 793
15 | control | BP-GLOBAL-AC-009 | UNRESOLVED (D3): A3 APPLIES; B3 N/A (receipt required); interim APPLIES | A3:92,128 / B3:91,115 / comparison:41, D3 at :109 | docs/product/PRODUCT_SPEC.md:804 | 793
16 | control | BP-GLOBAL-AC-010 | APPLIES (agree) | A3:93,130 / B3:92,116 / comparison:42 | docs/product/PRODUCT_SPEC.md:721-723, 805 | 793
17 | control | BP-GLOBAL-AC-011 | APPLIES (agree) | A3:94,132 / B3:93,117 / comparison:43 | docs/product/PRODUCT_SPEC.md:806 | 793
18 | control | BP-GLOBAL-AC-012 | APPLIES (agree) | A3:95,134 / B3:94,118 / comparison:44 | docs/product/PRODUCT_SPEC.md:721-723, 807 | 793
19 | control | BP-GLOBAL-AC-013 | APPLIES (agree) | A3:96,136 / B3:95,119 / comparison:45 | docs/product/PRODUCT_SPEC.md:808 | 793

Count check: 19 rows = 16 agreed (rows 1 to 11, 13, 16 to 19; the comparison's own count of 16 agreements) + 3 unresolved (rows 12, 14, 15).

## 2. Decisions the owner has not made (D1 to D3)

The sources do not decide these. The answer sheet's recommended answers are quoted verbatim below and are not decisions.

D1, row 12, AC-006 (answer sheet question 5, heading :74, recommendation :80): "Recommended answer: APPLIES as the proposed obligation; no exclusion. The sources do not decide; this is the restrictive choice."

D2, row 14, AC-008 (answer sheet question 6, heading :85, recommendation :91): "Recommended answer: APPLIES, with changed-flow screen evidence explicitly bound to this control."

D3, row 15, AC-009 (answer sheet question 7, heading :96, recommendation :102): "Recommended answer: APPLIES; English-only does not remove the local-format obligation."

Until the owner answers, the canonical cells stay PENDING and no N/A receipt exists (PRODUCT_SPEC.md:758-762 requires a criterion-specific reason, approver and evidence).

## 3. Register cells a later signed commit would change

The register is `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`. Every cell named here is `PENDING` on this tree (lines 790 to 793, columns BP_GLOBAL_AC_001 to BP_GLOBAL_AC_013). The values below are the candidates the classifications support. None is applied by this draft, and each depends on the owner's decision and on the durable receipt the readiness note (`docs/evidence/profile-r2-readiness-20261130.md` in the readiness worktree, item 1 and item 2) says must exist before a cell changes.

Line 790 (BP-ENROLMENT-BATCH-001), BP_GLOBAL_AC_013: PENDING to APPLIES. Parent REJECT is unchanged; the activation block stays.
Line 791 (BP-LEARNER-ONBOARD-001), BP_GLOBAL_AC_013: PENDING to APPLIES.
Line 792 (BP-LEARNER-ONBOARD-BATCH-001), BP_GLOBAL_AC_013: PENDING to APPLIES.
Line 793 (BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001), BP_GLOBAL_AC_001, _002, _003, _004, _005, _007, _010, _011, _012, _013: PENDING to APPLIES (10 cells, agreed).
Line 793, BP_GLOBAL_AC_008 and BP_GLOBAL_AC_009: PENDING to APPLIES only if the owner accepts recommended answers 6 and 7; otherwise they stay PENDING, or become N/A:<receipt-ref> only with a reasoned receipt.
Line 793, BP_GLOBAL_AC_006: stays PENDING until the owner answers question 5.

Not changed by any of these: the disposition column (column 9), acceptance_ids, parent_id, source_refs, and every other cell. The own acceptance IDs carry no cell and are unchanged. Row 50, 51 and 55 disposition decisions (PRODUCT_SPEC and receipt question 18) are not part of this list.

Total: 15 cells would change to APPLIES (3 plus 12); 1 stays PENDING (line 793, AC-006), so the set is 16 register cells.

## 4. Evidence still owed, one line per cell

1. Row 50, AC-013 (line 791): a competent durable receipt (PRODUCT_SPEC.md:808) and the row 50 learner-only split with absent-effects proof (readiness item 4); no cell is settled by this draft.
2. Row 51, AC-013 (line 792): a durable receipt and batch-path verification against PRODUCT_SPEC.md:1037 (no membership, no file effect), readiness item 4; the feature 96 parent scenarios do not stand in.
3. Row 55, AC-013 (line 790): a durable receipt, repair of the rejected parent BP-ENROLMENT-CREATE-001 with independent reclassification (readiness items 3c and 3d), and the v1 default in enrollments-bulk and promotions (readiness item 3b); receipt order is owner question 11.
4. Row 50, BP-LEARNER-ONBOARD-AC-001: test proof that the create path makes no membership (learner-onboard.service.ts:172 calls commitOnboarding; learner-onboard-write.helper.ts:95 calls tx.enrolment_memberships.create), plus owner questions 12, 13, 25, 26 and 27.
5. Row 51, BP-LEARNER-ONBOARD-BATCH-AC-001: per-item outcome, restart and no-membership proof on the batch path, and the supersession outcome set (owner question 16).
6. Row 55, BP-ENROLMENT-BATCH-AC-001: per-item membership or refusal proof under BP-ENROLMENT-CREATE-AC-001 after the parent repair, with owner questions 14 and 15 (status set and prerequisite).
7. BP-GLOBAL-AC-001 (control): exact-artifact outcome tests at the public interface (PRODUCT_SPEC.md:796).
8. BP-GLOBAL-AC-002 (control): tests that malformed, oversized and hostile sign-in input is refused with no partial effect or leakage (PRODUCT_SPEC.md:797).
9. BP-GLOBAL-AC-003 (control): independent cross-account and scope attack proofs; owner question 8 on absence-only scope.
10. BP-GLOBAL-AC-004 (control): replay and concurrency evidence; owner question 9 on allocation.
11. BP-GLOBAL-AC-005 (control): online_only lost-response, degraded-network and server-durability tests (PRODUCT_SPEC.md:800).
12. BP-GLOBAL-AC-006 (control): nothing owed until owner question 5 is answered; then either the school-date/money evidence or a criterion-specific N/A receipt.
13. BP-GLOBAL-AC-007 (control): redaction and minimisation tests for sign-in, refresh and telemetry (PRODUCT_SPEC.md:802).
14. BP-GLOBAL-AC-008 (control): accessible success and refusal consumption evidence bound to the dependent sign-in screens, subject to owner question 6.
15. BP-GLOBAL-AC-009 (control): enabled-fixture response invariance and consumption evidence, subject to owner question 7.
16. BP-GLOBAL-AC-010 (control): mixed-version, rollback and key-loss rehearsal against the exact artifact set (PRODUCT_SPEC.md:805, 721-723).
17. BP-GLOBAL-AC-011 (control): failure signal with owner and runbook, carrying no identifier (PRODUCT_SPEC.md:806).
18. BP-GLOBAL-AC-012 (control): mutation proof on the exact content-addressed artifact for each controlling check (PRODUCT_SPEC.md:807).
19. BP-GLOBAL-AC-013 (control): BP-RECON-001 requirement and AC review, admission-contract tuples and exact-artifact response, key and mutation evidence (readiness item 6); the parent BP-RELEASE-TCB-001 acceptance does not settle it (PRODUCT_SPEC.md:589-591).

## 5. Limits

Classifications are proposals from two blind records and a comparison; they are not register settlements. APPLIES records an evidence obligation, not evidence. DEFINED means testable text exists, not that acceptance is satisfied. This draft does not record any test result, implementation status or owner decision.
