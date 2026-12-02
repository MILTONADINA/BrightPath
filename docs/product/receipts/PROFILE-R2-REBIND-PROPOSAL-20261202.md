# PROFILE-R2 rebind proposal on dev 3e69f3e717 (DRAFT, UNSIGNED, PROPOSED, not a receipt)

Status: PROPOSED — UNSIGNED. Prepared 2026-12-02 by a worker session on branch docs/r2-rebind-20261202, from dev 3e69f3e717 (merge of PR #848, batch 50).
It approves nothing, binds nothing, does not replace PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md or the DRAFT, and is not a signature.
Owner signature remains an owner-authored signed commit (ADR-007 is still `Status: Proposed` in its file, line 3).
Supersedes the row 8 and section 10 values in docs/product/receipts/PROFILE-R2-REBIND-PROPOSAL-20261201.md (dev f98e643dc4) where they differ.
Companion status: docs/evidence/profile-r2-packet-status-20261202.md.

Method: the canonical receipt section 5 method, `git show <ref>:<path> | shasum -a 256`, with <ref> = 3e69f3e717. The 23 bound paths and bound values were parsed from docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md lines 246-268 by script, not retyped. The f98e643dc4 column was recomputed the same way and matches the 12-01 proposal in every row except row 8's dev value, which has moved.

## A. Recomputed digests on 3e69f3e717 (23 section 5 inputs and section 10)

| # | Input | Digest in the canonical receipt | Digest on f98e643dc4 (recomputed; equals 12-01 proposal) | Digest on 3e69f3e717 | Changed since the receipt? | Cause (git log -1 --format='%h %s' for the file, 3e69f3e717) |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md` | `13083608e88536ef6215a465401a6d8e87776095a6f16d914d023b5b87bbf786` | `13083608e88536ef6215a465401a6d8e87776095a6f16d914d023b5b87bbf786` | `13083608e88536ef6215a465401a6d8e87776095a6f16d914d023b5b87bbf786` | no | bd3f79c5db docs(profile): row 9 names the actor decided in Q1 and the exact revoke-all limit |
| 2 | `docs/product/PRODUCT_SPEC.md` | `1fcd65e4d1b8a04827a30799403a3200fddef40e0a05233a8ff6bb41041fe9fb` | `1fcd65e4d1b8a04827a30799403a3200fddef40e0a05233a8ff6bb41041fe9fb` | `1fcd65e4d1b8a04827a30799403a3200fddef40e0a05233a8ff6bb41041fe9fb` | no | 47c34b04d4 feat(release-catalogue): register the ADR-007 pre-principal response rule and bind it to sign-in, refresh and logout |
| 3 | `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` | `1eec1122bd5a798ac6aabec2c12f4794ff4bbccf3bbea4ff3b079ca85c54dbc9` | `1eec1122bd5a798ac6aabec2c12f4794ff4bbccf3bbea4ff3b079ca85c54dbc9` | `1eec1122bd5a798ac6aabec2c12f4794ff4bbccf3bbea4ff3b079ca85c54dbc9` | no | 47c34b04d4 feat(release-catalogue): register the ADR-007 pre-principal response rule and bind it to sign-in, refresh and logout |
| 4 | `docs/architecture/BLUEPRINT_RECONCILIATION.json` | `7cb012e534150b9593083ea6456b684537abbbea222574c414754809b10bdb03` | `7cb012e534150b9593083ea6456b684537abbbea222574c414754809b10bdb03` | `7cb012e534150b9593083ea6456b684537abbbea222574c414754809b10bdb03` | no | 42f3063e2c docs(profile-r2): rebind once after the amendment set; regenerate the K14 reconciliation; recompute receipt sections 5 and 8 |
| 5 | `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json` | `6aa2f801ee942a5af21392896eb05106340aeeaccaddc5e006b05eb5f8dbfd1f` | `6aa2f801ee942a5af21392896eb05106340aeeaccaddc5e006b05eb5f8dbfd1f` | `6aa2f801ee942a5af21392896eb05106340aeeaccaddc5e006b05eb5f8dbfd1f` | no | 42f3063e2c docs(profile-r2): rebind once after the amendment set; regenerate the K14 reconciliation; recompute receipt sections 5 and 8 |
| 6 | `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.md` | `09dd280be1470d15cb0b4e17e59b6358d95796815347f5eb745d904ff0c887e7` | `09dd280be1470d15cb0b4e17e59b6358d95796815347f5eb745d904ff0c887e7` | `09dd280be1470d15cb0b4e17e59b6358d95796815347f5eb745d904ff0c887e7` | no | 42f3063e2c docs(profile-r2): rebind once after the amendment set; regenerate the K14 reconciliation; recompute receipt sections 5 and 8 |
| 7 | `docs/product/release-profiles/k14-tools/reconcile.py` | `c04033919a2082a880283752c4c8f1398844a8a98b13af244914ca81753c1382` | `c04033919a2082a880283752c4c8f1398844a8a98b13af244914ca81753c1382` | `c04033919a2082a880283752c4c8f1398844a8a98b13af244914ca81753c1382` | no | e88df7dde6 docs(k14): restore reconcile.py bytes (its digest is pinned in the PROFILE-R2 receipt) and state the manual check in a sibling note |
| 8 | `backend/src/release-catalogue/release-catalogue.entries.ts` | `0c4c5361a11a725691be85233dc093dd1590158f38c9197a176e480100c4cbbd` | `855547ceb884d33264ed6ecf18d1c4868f6ccb980d11fcf6739ccd5e147c1dd1` | `7f71f669bbcf9ce9df4a9009a8484311e15fccfed174a6fd6241788e23b3c0c6` | YES | 6787de2d52 fix(catalogue): row 55 entries are appended, not prepended (the totality fixture builds from the first entry) |
| 9 | `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT.json` | `af5dec61dff0bc9e6607c0db0b6543d149787d367e095c46d86d855d8613ea1d` | `af5dec61dff0bc9e6607c0db0b6543d149787d367e095c46d86d855d8613ea1d` | `af5dec61dff0bc9e6607c0db0b6543d149787d367e095c46d86d855d8613ea1d` | no | 81af026e72 fix(spec): cite the renumbered marketing public-claims clause as INV-TRUTH-028 |
| 10 | `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT_K14.json` | `35f7a939f48217e68a2187b5659636a13e2eab70c68707aae92e3fea6723ec45` | `35f7a939f48217e68a2187b5659636a13e2eab70c68707aae92e3fea6723ec45` | `35f7a939f48217e68a2187b5659636a13e2eab70c68707aae92e3fea6723ec45` | no | 0be1620ef7 docs(release-profile): add K14 blind second review record (FIRST_SCHOOL_PORTAL_V1) |
| 11 | `docs/audit/REBIND_DELTA_REVIEW_20261125.md` | `367a72e1c511ae5fc13bf29c3b5601eb546cbe8b019219d424ef7e6944963838` | `367a72e1c511ae5fc13bf29c3b5601eb546cbe8b019219d424ef7e6944963838` | `367a72e1c511ae5fc13bf29c3b5601eb546cbe8b019219d424ef7e6944963838` | no | 12d7483f3d docs(product): add register rows for PROFILE-R1 rows 50 and 51 (BP-LEARNER-ONBOARD-001, -BATCH-001) |
| 12 | `docs/product/receipts/profile-r1/PROFILE_R2_DELTA_REVIEW_20261128.md` | `0585960ddb6f9e0619dd0ec853f923e0df4749f1dd3a98cf5a738bbac78198a4` | `0585960ddb6f9e0619dd0ec853f923e0df4749f1dd3a98cf5a738bbac78198a4` | `0585960ddb6f9e0619dd0ec853f923e0df4749f1dd3a98cf5a738bbac78198a4` | no | 22d97d477e docs(audit): independent delta review of K14 inputs R3 and R4 after their last reviewed digests |
| 13 | `docs/audit/RECLASS_A_20261125.md` | `5875f8a2fe4fcc9993e529ae4c8e7c3864f7113c90d25685164c5ca89d6be932` | `5875f8a2fe4fcc9993e529ae4c8e7c3864f7113c90d25685164c5ca89d6be932` | `5875f8a2fe4fcc9993e529ae4c8e7c3864f7113c90d25685164c5ca89d6be932` | no | e00c67837d docs(audit): land the PROFILE-R2 classification packet on a dev branch and regenerate the K14 reconciliation |
| 14 | `docs/audit/RECLASS_A2_20261125.md` | `c3c4544d434ef436291dd6e56475b2736d16f21754134f54b99ff514e01b8d14` | `c3c4544d434ef436291dd6e56475b2736d16f21754134f54b99ff514e01b8d14` | `c3c4544d434ef436291dd6e56475b2736d16f21754134f54b99ff514e01b8d14` | no | e00c67837d docs(audit): land the PROFILE-R2 classification packet on a dev branch and regenerate the K14 reconciliation |
| 15 | `docs/audit/RECLASS_B_20261125.md` | `9bc187d9a951888646c8d6355a722be79b7938e3c18ed217294bf15b4816b163` | `9bc187d9a951888646c8d6355a722be79b7938e3c18ed217294bf15b4816b163` | `9bc187d9a951888646c8d6355a722be79b7938e3c18ed217294bf15b4816b163` | no | e00c67837d docs(audit): land the PROFILE-R2 classification packet on a dev branch and regenerate the K14 reconciliation |
| 16 | `docs/audit/RECLASS_COMPARISON_20261128.md` | `0681bb478f33cce0129769f6484cc2bc6d47a0da49d069cfbdd6a6a0f6ab0e97` | `0681bb478f33cce0129769f6484cc2bc6d47a0da49d069cfbdd6a6a0f6ab0e97` | `0681bb478f33cce0129769f6484cc2bc6d47a0da49d069cfbdd6a6a0f6ab0e97` | no | e00c67837d docs(audit): land the PROFILE-R2 classification packet on a dev branch and regenerate the K14 reconciliation |
| 17 | `docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md` | `004d69fb2fc01521e5abf1f35a575a68c4402debf1e877e936eea6e57f2f3d77` | `004d69fb2fc01521e5abf1f35a575a68c4402debf1e877e936eea6e57f2f3d77` | `004d69fb2fc01521e5abf1f35a575a68c4402debf1e877e936eea6e57f2f3d77` | no | e66bf47819 docs(owner): TRUST-R4: ADR-007 admits sign-in, refresh and logout before a principal exists (signed by the owner) |
| 18 | `features/feature-24-locale-policy.md` | `d7652594c8ebb593c0e3b26dfb8e5cd8ebcf187a303ef3c6d62e0e2d8b171d73` | `d7652594c8ebb593c0e3b26dfb8e5cd8ebcf187a303ef3c6d62e0e2d8b171d73` | `d7652594c8ebb593c0e3b26dfb8e5cd8ebcf187a303ef3c6d62e0e2d8b171d73` | no | bf7a50b01c docs(features): CODE-CONVERGED rows point at the workflow stopping condition |
| 19 | `features/feature-96-workflow-identity-enrolment.md` | `774cdf6e72be9b1112979b046541f985ca6db6c8c68a1c9481c49a4dd7c46f29` | `774cdf6e72be9b1112979b046541f985ca6db6c8c68a1c9481c49a4dd7c46f29` | `774cdf6e72be9b1112979b046541f985ca6db6c8c68a1c9481c49a4dd7c46f29` | no | ccacab30ff fix(authz): admit missing operation supporting reads within grant schools |
| 20 | `docs/product/owner-decisions/OWNER_DECISIONS_2026-11-07-K14.md` | `1ecdcccf29680ab1c3ffb75d3246e63030134849b7424ecf9b8b34ac7b288aeb` | `1ecdcccf29680ab1c3ffb75d3246e63030134849b7424ecf9b8b34ac7b288aeb` | `1ecdcccf29680ab1c3ffb75d3246e63030134849b7424ecf9b8b34ac7b288aeb` | no | 572c3ae1c2 docs(product): record OWNER-2026-11-07-D (owner approves the K14 reconciliation recommendations) |
| 21 | `docs/product/receipts/profile-r1/ERRATA-2026-11-25.md` | `9a92d647c56db6b58c59a22a740462d48cdb02d5734a6422e7c2ed80d57debae` | `9a92d647c56db6b58c59a22a740462d48cdb02d5734a6422e7c2ed80d57debae` | `9a92d647c56db6b58c59a22a740462d48cdb02d5734a6422e7c2ed80d57debae` | no | 0452b161dc docs(product): record the three delegated decisions (row 55 ID, 16d540a9ea ratification scope, T2 re-decision) |
| 22 | `docs/product/receipts/PROFILE-R1-FIRST_SCHOOL_PORTAL_V1.md` | `438f23669b3d959c6dbbe9bb381f1b7f0a62dc64cf0b0a11e57a7c8dc05e70e1` | `438f23669b3d959c6dbbe9bb381f1b7f0a62dc64cf0b0a11e57a7c8dc05e70e1` | `438f23669b3d959c6dbbe9bb381f1b7f0a62dc64cf0b0a11e57a7c8dc05e70e1` | no | 16d540a9ea docs(product): PROFILE-R1 signed in the OWNER-DOC-001-Q2 form (owner instruction 2026-11-25 18:50 CST) |
| 23 | `docs/product/receipts/profile-r1/ACKNOWLEDGEMENT.md` | `9e068c3d5914753abbca2af9eb5f19af5015db887b9f5361bb85d2662fed6368` | `9e068c3d5914753abbca2af9eb5f19af5015db887b9f5361bb85d2662fed6368` | `9e068c3d5914753abbca2af9eb5f19af5015db887b9f5361bb85d2662fed6368` | no | 16d540a9ea docs(product): PROFILE-R1 signed in the OWNER-DOC-001-Q2 form (owner instruction 2026-11-25 18:50 CST) |

Result: 22 of 23 section 5 inputs equal the canonical bound value on 3e69f3e717 and on f98e643dc4. Row 8 differs from the canonical bound value on both trees, and its 3e69f3e717 value differs from the 12-01 proposal's value (855547ceb884...). The 12-01 proposal's row 8 value is stale.

Section 10 answer sheet (docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md):
| Bytes | Digest in the canonical receipt (section 10) | Digest on f98e643dc4 | Digest on 3e69f3e717 | Changed since the receipt? | Cause |
| --- | --- | --- | --- | --- | --- |
| docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md | 70bade7cf46232df1f99e22fe2e42866cfc3bc7f36c18360bdd6505fcf1320fe | eacd930faa4a3d60cdd508af88e9964d57a4407b20acecf1a982ee16808e2df2 | eacd930faa4a3d60cdd508af88e9964d57a4407b20acecf1a982ee16808e2df2 | YES | d77666b4c5 docs(profile-r2): record the owner's answer to signing question 27 (provenance, not a signature) |

The answer sheet is unchanged between f98e643dc4 and 3e69f3e717. The digest is a bytes digest of a provenance record, not an owner signature.

## B. Row 8 (backend/src/release-catalogue/release-catalogue.entries.ts): what changed since the canonical bytes

Canonical bound bytes 0c4c5361a11a... are the file at 47c34b04d4 (feat(release-catalogue): register the ADR-007 pre-principal response rule ...). On 3e69f3e717 the file is 7f71f669bbcf9ce9df4a9009a8484311e15fccfed174a6fd6241788e23b3c0c6 (137765 bytes). `git diff --stat 47c34b04d4 3e69f3e717 -- <file>`: 329 insertions, 10 deletions.
Commits that changed the file between those points (git log 47c34b04d4..3e69f3e717 -- <file>), newest first: 6787de2d52, 8af83a02b0, f8a55a4375, f5a5863a0e, 4c72215b1d, 81c194d2fc, 1aaacff5b7, cf27ec705b, 21d2afc78e, dfa99e6c09, f614b9c4e4. Several of these are finance, aid and F18 changes, not PROFILE-R2 rows; the review must read each.

Added entries (12). Binding and effect are from the file; requirement IDs are from the entries or from batch 50 records.
1. enrolment.existing_batch.validate: POST /api/v1/enrolment-batches; BOUNDED_GRAPH, max 1500; BP-ENROLMENT-BATCH-001 / BP-ENROLMENT-BATCH-AC-001.
2. enrolment.existing_batch.commit: POST /api/v1/enrolment-batches/:batchId/commit; BOUNDED_GRAPH, max 100.
3. enrolment.existing_batch.read: GET /api/v1/enrolment-batches/:batchId; NONE.
4. enrolment.existing_batch.items: GET /api/v1/enrolment-batches/:batchId/items; NONE; keyset page max 100.
5. enrolment.existing_batch.cancel: POST /api/v1/enrolment-batches/:batchId/cancel; ZERO_OR_ONE.
   The five enrolment.existing_batch.* entries are the row 55 route (BP-ENROLMENT-BATCH-001). Adding them does not admit a manifest (batch 50 record).
6. finance.reversal.list: GET /api/v1/finance/reversals; NONE; BP-PAYMENT-REVERSAL-001 (f5a5863a0e). Read of the approver queue.
7. finance.plan_referral.create: POST /api/v1/finance/plan-agreements/:id/referrals; ZERO_OR_ONE; BP-FINANCE-PAYMENT-PLAN-001.
8. finance.plan_referral.read: GET /api/v1/finance/plan-referrals/:id; NONE; BP-FINANCE-PAYMENT-PLAN-001.
9. finance.plan_referral.revoke: POST /api/v1/finance/plan-referrals/:id/revoke; ZERO_OR_ONE; BP-FINANCE-PAYMENT-PLAN-001.
10. aid.award.sponsor_link: POST /api/v1/aid/decisions/:id/sponsorships; ZERO_OR_ONE; BP-AID-CREDIT-001.
11. aid.award.sponsor_link_revoke: POST /api/v1/aid/sponsorships/:id/revoke; ZERO_OR_ONE; BP-AID-CREDIT-001.
12. aid.credit.sponsor_read: GET /api/v1/aid/sponsor-credits; NONE; BP-AID-CREDIT-001.
Entries 6-12 were not in the 12-01 review inventory (only finance.reversal.list was). None is reviewed here.

Changed existing entries (the diff's removed lines and scope/auth changes):
13. Seven pre-principal entries changed scope_kind (f614b9c4e4) and gained an authentication_class line: meta.health.liveness (now CONTROL_PLANE), meta.health.readiness (CONTROL_PLANE), meta.version_policy.check (PUBLICATION), auth.bff.web_session_login (PUBLICATION), auth.bff.web_session_status (TENANT), auth.bff.web_session_refresh (PUBLICATION), auth.bff.web_session_logout (PUBLICATION). public.lead.contact_submit and auth.oauth.provider_callback keep scope_kind PRE_PRINCIPAL and gained authentication_class. Whether these scope values preserve the ADR-007 pre-principal rule is NOT VERIFIED here.
14. Three duty-separation wordings replaced in f8a55a4375 (removed lines, verbatim):
   - finance.settlement.record_manual: 'the recording preparer cannot approve the correction or reversal of the same settlement' (now: the correction/reversal preparer may not decide that correction/reversal). Potentially widens eligible deciders. NOT VERIFIED as scope-neutral.
   - aid.policy.publish: 'the publisher cannot approve a decision under the same policy version' (now: a non-applicant, non-conflicted reviewer). Potentially widens reviewer eligibility. NOT VERIFIED.
   - finance.fee_item.create: 'the creator cannot approve a fee version that charges the fee item' (now: fee-policy draft creator/last-editor restriction). NOT VERIFIED.
Authority for these three rewordings: the brief cites the owner's decision of 2026-11-30 19:47 CST ("Reword to match the spec"). That phrase is NOT present anywhere in the repository on 3e69f3e717 (git grep -i, and git log --all -S, both empty). The 19:47 CST entry in the repo is a different decision ("Build subject effective dates", docs/evidence/r2-subject-effective-dates-20261130.md:3). This proposal therefore does not rely on any owner rewording authority. The three changes remain unreviewed.

Commits 6787de2d52 and 8af83a02b0 (the only batch 50 commits to this file) are the row 55 route entries. Batch 50 did not change any entry listed in item 13 or 14.

Row 8 status: bytes changed and recorded; semantic review OPEN. Nothing here approves row 8.

## C. PROPOSED new section 5 (UNSIGNED)

Proposed header: `## 5. Exact digests bound by PROFILE-R2 (dev 3e69f3e717, rebind proposal 2026-12-02; PROPOSED, UNSIGNED)`.
Every row reads `origin/dev` at the rebind commit. Row 8 is bound only if the engineering and semantic review in section B is completed and accepted by the owner. This proposal does not decide that review.

| # | Ref:path | SHA-256 |
| --- | --- | --- |
| 1 | `origin/dev:docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md` | `13083608e88536ef6215a465401a6d8e87776095a6f16d914d023b5b87bbf786` |
| 2 | `origin/dev:docs/product/PRODUCT_SPEC.md` | `1fcd65e4d1b8a04827a30799403a3200fddef40e0a05233a8ff6bb41041fe9fb` |
| 3 | `origin/dev:docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` | `1eec1122bd5a798ac6aabec2c12f4794ff4bbccf3bbea4ff3b079ca85c54dbc9` |
| 4 | `origin/dev:docs/architecture/BLUEPRINT_RECONCILIATION.json` | `7cb012e534150b9593083ea6456b684537abbbea222574c414754809b10bdb03` |
| 5 | `origin/dev:docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json` | `6aa2f801ee942a5af21392896eb05106340aeeaccaddc5e006b05eb5f8dbfd1f` |
| 6 | `origin/dev:docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.md` | `09dd280be1470d15cb0b4e17e59b6358d95796815347f5eb745d904ff0c887e7` |
| 7 | `origin/dev:docs/product/release-profiles/k14-tools/reconcile.py` | `c04033919a2082a880283752c4c8f1398844a8a98b13af244914ca81753c1382` |
| 8 | `origin/dev:backend/src/release-catalogue/release-catalogue.entries.ts` | `7f71f669bbcf9ce9df4a9009a8484311e15fccfed174a6fd6241788e23b3c0c6` |
| 9 | `origin/dev:docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT.json` | `af5dec61dff0bc9e6607c0db0b6543d149787d367e095c46d86d855d8613ea1d` |
| 10 | `origin/dev:docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT_K14.json` | `35f7a939f48217e68a2187b5659636a13e2eab70c68707aae92e3fea6723ec45` |
| 11 | `origin/dev:docs/audit/REBIND_DELTA_REVIEW_20261125.md` | `367a72e1c511ae5fc13bf29c3b5601eb546cbe8b019219d424ef7e6944963838` |
| 12 | `origin/dev:docs/product/receipts/profile-r1/PROFILE_R2_DELTA_REVIEW_20261128.md` | `0585960ddb6f9e0619dd0ec853f923e0df4749f1dd3a98cf5a738bbac78198a4` |
| 13 | `origin/dev:docs/audit/RECLASS_A_20261125.md` | `5875f8a2fe4fcc9993e529ae4c8e7c3864f7113c90d25685164c5ca89d6be932` |
| 14 | `origin/dev:docs/audit/RECLASS_A2_20261125.md` | `c3c4544d434ef436291dd6e56475b2736d16f21754134f54b99ff514e01b8d14` |
| 15 | `origin/dev:docs/audit/RECLASS_B_20261125.md` | `9bc187d9a951888646c8d6355a722be79b7938e3c18ed217294bf15b4816b163` |
| 16 | `origin/dev:docs/audit/RECLASS_COMPARISON_20261128.md` | `0681bb478f33cce0129769f6484cc2bc6d47a0da49d069cfbdd6a6a0f6ab0e97` |
| 17 | `origin/dev:docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md` | `004d69fb2fc01521e5abf1f35a575a68c4402debf1e877e936eea6e57f2f3d77` |
| 18 | `origin/dev:features/feature-24-locale-policy.md` | `d7652594c8ebb593c0e3b26dfb8e5cd8ebcf187a303ef3c6d62e0e2d8b171d73` |
| 19 | `origin/dev:features/feature-96-workflow-identity-enrolment.md` | `774cdf6e72be9b1112979b046541f985ca6db6c8c68a1c9481c49a4dd7c46f29` |
| 20 | `origin/dev:docs/product/owner-decisions/OWNER_DECISIONS_2026-11-07-K14.md` | `1ecdcccf29680ab1c3ffb75d3246e63030134849b7424ecf9b8b34ac7b288aeb` |
| 21 | `origin/dev:docs/product/receipts/profile-r1/ERRATA-2026-11-25.md` | `9a92d647c56db6b58c59a22a740462d48cdb02d5734a6422e7c2ed80d57debae` |
| 22 | `origin/dev:docs/product/receipts/PROFILE-R1-FIRST_SCHOOL_PORTAL_V1.md` | `438f23669b3d959c6dbbe9bb381f1b7f0a62dc64cf0b0a11e57a7c8dc05e70e1` |
| 23 | `origin/dev:docs/product/receipts/profile-r1/ACKNOWLEDGEMENT.md` | `9e068c3d5914753abbca2af9eb5f19af5015db887b9f5361bb85d2662fed6368` |

## D. PROPOSED new section 10 text (UNSIGNED)

The numbered answer sheet is `docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md`. Its bytes on dev 3e69f3e717 are `eacd930faa4a3d60cdd508af88e9964d57a4407b20acecf1a982ee16808e2df2`, which records the question 27 provenance answer (commit d77666b4c5) and is not a signature. The digest 70bade7c... in the canonical receipt is superseded only after the owner accepts the rebind. Recompute with `git show 3e69f3e717:docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md | shasum -a 256`.

## E. Things a reviewer must not accept from this proposal

- That row 8 (release catalogue) is semantically acceptable. Its bytes changed; the review is open, including the three duty-separation rewordings, the seven scope_kind changes and the twelve added entries.
- That the 12-01 row 8 value 855547ceb884... is current. It is not on 3e69f3e717.
- That the answer-sheet digest is an owner signature.
- That the DRAFT receipt section 1 values (profile 356a3f..., PRODUCT_SPEC 24f256..., register da27cf...) are current; they are pre-amendment-set values.
- That reconcile.py `--check` CHECK OK means the inputs match brief v2. Its stored match flags are False for R1 to R4 (known).
- That the rewording authority "Reword to match the spec (2026-11-30 19:47 CST)" exists; it does not appear in the repository on this tree.
- That any catalogue entry is admitted. Listing an entry grants nothing.
- That the receipt's Q27-open wording (PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md:457-458 and :492) is repaired by a rebind of bytes.

## F. Checklist for a reviewer on another engine

Run from a clean checkout of 3e69f3e717 (or this commit). Do not run jest, vitest, flutter or build for this check. Refute a row if its result differs.
1. For each of the 23 paths in table A: `git show 3e69f3e717:<path> | shasum -a 256`. Expect 22 values equal to the canonical bound values and row 8 equal to 7f71f669bbcf9ce9df4a9009a8484311e15fccfed174a6fd6241788e23b3c0c6. Refutes if any other row differs from the canonical value, or if row 8 differs.
2. `git show 3e69f3e717:docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md | shasum -a 256`. Expect eacd930faa4a3d60cdd508af88e9964d57a4407b20acecf1a982ee16808e2df2.
3. Count "OWNER ANSWER" lines in that sheet. Expect 5.
4. `git diff --stat 47c34b04d4 3e69f3e717 -- backend/src/release-catalogue/release-catalogue.entries.ts`. Expect 329 insertions and 10 deletions. Then list the operation ids added: expect exactly the twelve in section B items 1-12.
5. Confirm the three removed duty lines in section B item 14 are the only removed wording lines other than the seven scope_kind lines (item 13).
6. Search for the cited owner rewording: `git grep -i "reword to match the spec" 3e69f3e717`. Expect no output. If none, the three rewordings have no owner authority on this tree.
7. Register: `git show 3e69f3e717:docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`; lines 790-793 each hold 13 PENDING cells; line 40 AC-005 and AC-006 cells are PENDING.
8. `git grep -c BP-RECON-001 3e69f3e717 -- docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` returns 0.
9. The promotion files (backend/src/enrollments/enrollments-promotions.service.ts, enrollment-batch-promote.helper.ts, enrollment-promotion-prerequisite.helper.ts) contain no `loadPublishedPolicy`. A reference there refutes the promotion closure in the status note.
10. `python3 docs/product/release-profiles/k14-tools/reconcile.py --check`: expect CHECK OK.
11. `git show --stat <rebind commit>`: expect only the two docs files of this branch change. Any Status line change, signature, ADR or register cell edit refutes the packet.
12. Reviewer independence from the author of f8a55a4375 for row 8: NOT VERIFIED here.
