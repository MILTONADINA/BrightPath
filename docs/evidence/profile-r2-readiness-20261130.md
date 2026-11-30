# PROFILE-R2 readiness on dev 62479e1f99 (2026-11-30)

Read-and-record only. No source, receipt, answer sheet, profile, ADR or register cell was changed.
Base: origin/dev 62479e1f99 (branch docs/profile-r2-readiness-20261130).
Receipt read from: ~/Projects/BrightPath-runtime/work/w-profile-r2-q27-1130/docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md (q27 clone HEAD d77666b4c5).

Owner tags: ENGINEERING = code/test/doc work; INDEPENDENT-REVIEW = second reviewer; OWNER = signature or owner-only choice.
Digest/test evidence lines are quoted in the final report with their commands.

## 1. The eight section 8 items

| # | Item (receipt section 8) | Status on this tree | Evidence | Next owner | Next step (size) |
|---|---|---|---|---|---|
| 1 | Bind six row-50/51/55 classifications and 13 new-control cells; owner resolves D1-D3; durable receipts | PARTLY | Comparison exists: commit 6be2367164 (docs/audit/RECLASS_COMPARISON_20261129.md). Register rows 790, 791, 792, 793 each have 13 PENDING cells. No durable per-ID receipt on dev. | ENGINEERING, then OWNER (D1-D3) | Write per-ID/profile receipt for the six cells and 13 control cells (4 h). Owner decides D1-D3. |
| 2 | Rows 16/17 AC-005 and AC-006: engineering evidence and durable receipts; canonical PENDING | OPEN | Register line 5 (row 16) and line 6 (row 17): AC-005 PENDING, AC-006 PENDING. Owner APPLIES answers are provenance only (dev answer sheet: 4 owner answers). | ENGINEERING, then OWNER | Attach AC-005/006 evidence per row and a receipt for each (6 h). Receipts must exist before any cell changes. |
| 3a | Existing-learner prerequisite and status set (K14-F17) decided as platform defaults | DECIDED (recorded) but no list | Receipt item 3 and answer sheet Q14, Q15, Q17. Sources define no literal status list (receipt Q15). | ENGINEERING | Obtain the enumerated list from the delegated decision; do not invent it. |
| 3b | One versioned default (policy v1) used by single, batch enrolment and promotion | OPEN | Gate in single enrolment and onboarding only: enrolment-create.service.ts:67 and learner-onboard.service.ts:104 call prerequisiteNotConfigured. Bulk and promotion services have zero gate references (see Section 2). | ENGINEERING | Add v1 default; gate enrollments-bulk.service.ts and enrollments-promotions.service.ts (about 8 h). |
| 3c | Resolve AC 0470-R04 conflict by keeping both routes | OPEN | FR-022.spec.ts:20 cites BP-BLUEPRINT-0470-R04-AC-001 (1 reference). No resolution recorded. | ENGINEERING, INDEPENDENT-REVIEW | Review the admissions transitions; keep both routes; add test (3 h). |
| 3d | Independently reclassify BP-ENROLMENT-CREATE-001 REJECT | OPEN | Register line 40: disposition APPROVED_REQUIREMENT; AC-005/006 PENDING. Receipt says the parent REJECT remains. | INDEPENDENT-REVIEW | Independent reclassification record (2 h). |
| 4 | Row 50 learner-only: split membership out of onboarding; check batch path; prove no membership/file/guardian/payer/login/history effects | OPEN (membership still created) | learner-onboard.service.ts:172 calls commitOnboarding; learner-onboard-write.helper.ts:95 calls tx.enrolment_memberships.create. Spec BP-LEARNER-ONBOARD-001.spec.ts:259 asserts "one membership". Batch sibling path not verified. | ENGINEERING, then OWNER (Q12, Q13) | Remove membership create from onboarding and update spec:259 (6 h); prove absent effects (4 h). Owner decides duplicate rule (Q12) and data class (Q13). |
| 4a | Storage choices (Q25 enrolment date, Q26 replay record) | OPEN (recommended answers, awaiting signature) | Receipt Q25, Q26. | ENGINEERING after sign-off | Implement after the sheet is accepted (size set then). |
| 4b | Q27 date of birth and sex (OWNER-ONLY) | ANSWERED as provenance in q27 clone only | Commit d77666b4c5 in q27 clone. Dev sheet has 4 OWNER ANSWER lines; q27 has 5. | OWNER (signature) | Carry the answer to dev through a governed change, then rebind section 10. |
| 5 | Row 9 staff exit: verify scope, reason, audit, sibling grants, globallyDisabled/tenantWide | PARTLY (code read; scope gap stands) | staff-offboarding.helper.ts:315-325: sessions are revoked only when globallyDisabled or scope.tenantWide. The staff-offboarding specs passed (5 suites, 74 tests), but neither helper spec nor organization-scope spec names tenantWide. | ENGINEERING, then OWNER (Q22) | Add a test that a school-scoped exit keeps a sibling-grant user's sessions and writes the reason and audit row (4 h). Row stays PARTIAL/scope_gap. |
| 6 | BP-RECON-001 added requirement/AC review; admission-contract tuples; exact-artifact response/key/mutation evidence; G-3/G-4 | OPEN | BP-RECON-001 has 0 register rows. Mentioned only in docs/evidence/r2-section8-a-20261129.md and r2-compare-ab3-20261129.md. Pre-principal catalogue refs: 18. Practice proof commit 10bd7d50f8 exists but is not an admission binding. | ENGINEERING, INDEPENDENT-REVIEW | Add the requirement/AC to the BP-RECON-001 review, add admission-contract tuples, allocate G-3/G-4 (8-16 h). |
| 7 | Owner: state of 27 signing questions | OPEN (owner signature only) | Dev answer sheet has 27 question headings. Answers 1-4 provenance; 14, 15, 17 platform defaults; 5-13, 16, 18-26 recommended; 27 owner answer only in the q27 clone. | OWNER | Owner signs answers and D1-D3 decisions (after the edits below). |
| 8 | Canonical integration, section 5 verification, R1 erratum, owner's signed commit | OPEN | Dev holds an older PROFILE-R2 receipt; the q27 receipt is not on dev. ERRATA-2026-11-25.md is on dev. | ENGINEERING, INDEPENDENT-REVIEW, OWNER | After the rebind and delta review, merge a reviewed packet, then the owner's own commit. |

Items 2, 4, 6 and 3b are the largest engineering blocks. Items 1, 2, 3d, 6 need independent review.

## 2. Gate references checked on dev (grep counts)

| Check | Result |
|---|---|
| prerequisiteNotConfigured or loadPublishedPolicy in enrolment-create.service.ts and learner-onboard.service.ts | 2 files (enrolment-create.service.ts:62-67; learner-onboard.service.ts:99-104) |
| Same references in enrollments-bulk.service.ts and enrollments-promotions.service.ts | 0 |
| BP-RECON-001 rows in PRODUCT_REQUIREMENT_REGISTER.csv | 0 |
| Pre-principal refs in release-catalogue.entries.ts | 18 |
| 0470-R04 refs in enrolment-create/FR-022.spec.ts | 1 |

## 3. Section 5 digests (23 bound inputs)

Method: sha256 of `git show <ref>:<path>` on dev 62479e1f99 compared with the receipt value. The set (<set>) rows read origin/dev now, because the amendment set has merged to dev.

| # | Input | Receipt value (first 12 hex) | Dev value | Differs? |
|---|---|---|---|---|
| 1 | Profile FIRST_SCHOOL_PORTAL_V1.md | 13083608e885 | 13083608e885 | no |
| 2 | PRODUCT_SPEC.md | 1fcd65e4d1b8 | 1fcd65e4d1b8 | no |
| 3 | PRODUCT_REQUIREMENT_REGISTER.csv | 1eec1122bd5a | 1eec1122bd5a | no |
| 4 | BLUEPRINT_RECONCILIATION.json | 7cb012e53415 | 7cb012e53415 | no |
| 5 | Reconciliation JSON | 6aa2f801ee94 | 6aa2f801ee94 | no |
| 6 | Reconciliation MD | 09dd280be147 | 09dd280be147 | no |
| 7 | k14-tools/reconcile.py | c04033919a20 | c04033919a20 | no |
| 8 | release-catalogue.entries.ts | 0c4c5361a11a | d3b6d1d380c9 | YES |
| 9 | First review record | af5dec61dff0 | af5dec61dff0 | no |
| 10 | K14 review record | 35f7a939f482 | 35f7a939f482 | no |
| 11 | Rebind delta review | 367a72e1c511 | 367a72e1c511 | no |
| 12 | PROFILE_R2 delta review | 0585960ddb6f | 0585960ddb6f | no |
| 13 | RECLASS_A_20261125 | 5875f8a2fe4f | 5875f8a2fe4f | no |
| 14 | RECLASS_A2_20261125 | c3c4544d434e | c3c4544d434e | no |
| 15 | RECLASS_B_20261125 | 9bc187d9a951 | 9bc187d9a951 | no |
| 16 | RECLASS_COMPARISON_20261128 | 0681bb478f33 | 0681bb478f33 | no |
| 17 | ADR-007 | 004d69fb2fc0 | 004d69fb2fc0 | no |
| 18 | features/feature-24-locale-policy.md | d7652594c8eb | d7652594c8eb | no |
| 19 | features/feature-96-workflow-identity-enrolment.md | 774cdf6e72be | 774cdf6e72be | no |
| 20 | K14 owner decisions | 1ecdcccf2968 | 1ecdcccf2968 | no |
| 21 | ERRATA-2026-11-25.md | 9a92d647c56d | 9a92d647c56d | no |
| 22 | R1 receipt | 438f23669b3d | 438f23669b3d | no |
| 23 | R1 ACKNOWLEDGEMENT.md | 9e068c3d5914 | 9e068c3d5914 | no |

Result: 22 of 23 unchanged. Row 8 differs. Dev history for that file after the set: 47c34b04d4 (register ADR-007 pre-principal rule), f614b9c4e4 (separate profile-scope kind from authentication class), dfa99e6c09 and 4c72215b1d (merges). Dev has authentication_class fields and different scope_kind values that the bound bytes do not have. A rebind is needed, and an engineering review of the change, before a new digest is bound.

## 4. Section 10 answer sheet binding

| Bytes | SHA-256 | Matches receipt section 10 (70bade7c...)? |
|---|---|---|
| Dev docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md (39398 bytes, Nov 29 16:03) | 70bade7cf46232df1f99e22fe2e42866cfc3bc7f36c18360bdd6505fcf1320fe | yes (no Q27 answer) |
| q27 clone HEAD (after commit d77666b4c5, which records the Q27 answer) | eacd930faa4a3d60cdd508af88e9964d57a4407b20acecf1a982ee16808e2df2 | no |

The Q27 answer changed the sheet bytes. Section 10 must be rebound to eacd930f... once the answer lands on dev.

## 5. Ordered path before a sign script can go to the owner

1. Land the Q27 answer on dev through a reviewed change (the answer sheet and receipt text from d77666b4c5). It is provenance, not a signature.
2. Engineering work that changes bound inputs or supports section 8 (items 3b, 3c, 4, 5, 6), each with its own test. Do not edit canonical register cells.
3. Review row 8 (catalogue): decide whether the dev change (f614b9c4e4 and later) is accepted as the new bytes.
4. Run `python3 docs/product/release-profiles/k14-tools/reconcile.py --check` and require CHECK OK after the edits.
5. ONE rebind: recompute all 23 section 5 digests and the section 10 answer sheet digest.
6. Independent delta review of the rebind (a new review record; the old delta review is stale for row 8).
7. Only then write the sign script: owner-facing, binds the rebound digests, shows the R1 erratum (ERRATA-2026-11-25.md), and never signs.

Could not be determined from the sources or this tree:
- The concrete school learner status list for K14-F17 (receipt Q15 says none is defined).
- Whether the row 8 catalogue change is semantically acceptable (needs review).
- Whether the learner batch path creates memberships (not verified; only commitOnboarding was traced).
- Whether BP-RECON-001 needs a new register row or only a review entry (receipt does not say which).
- Owner decisions D1-D3, Q12, Q13, Q22 (owner choices, not engineering).
- Existence of a "sign script": no script is defined in the receipt or on dev.
