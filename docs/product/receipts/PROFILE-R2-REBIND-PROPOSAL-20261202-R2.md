# PROFILE-R2 rebind proposal, corrected (R2), 2026-12-02

Status: PROPOSED. DRAFT. UNSIGNED. Not a receipt, signature, acceptance, admission, sign-script input or canonical register/ADR/receipt edit.
It corrects docs/product/receipts/PROFILE-R2-REBIND-PROPOSAL-20261202.md (the 12-02 proposal). Where the two differ, this file governs. The 12-02 proposal stays as history.
It does not replace PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md (still DRAFT — NOT SIGNED), ADR-007 (Status: Proposed), the register, or the answer sheet.
Owed work before any sign script may exist: docs/evidence/profile-r2-owed-before-signature-20261202.md.

## Provenance

- Drafter of the 12-02 proposal: Hermes job 20261202-011126-hermes-r2-rebind-final, anthropic, claude-haiku-5-5 (as stated in the task brief; the 12-02 proposal itself names only a worker session, docs/product/receipts/PROFILE-R2-REBIND-PROPOSAL-20261202.md:3).
- Reviewer: Hermes job 20261202-014319-codex-r2-rebind-delta-review, openai-codex, gpt-6.1-sol (as stated in the task brief; the review records this as supplied session metadata, docs/evidence/profile-r2-delta-review-20261202.md:9).
- Author of this correction: Hermes job 20261202-021508-hermes-r2-packet-corrections, anthropic, claude-haiku-5-5. This is the same vendor and model as the drafter, so this correction is NOT an independent review and does not establish engine separation.
- The review verdict is NO as written (docs/evidence/profile-r2-delta-review-20261202.md:259, quoted in section E). Its reviewer engine is recorded as supplied metadata; the drafter engine is NOT VERIFIED (docs/evidence/profile-r2-delta-review-20261202.md:9).

## A. Digests (23 section 5 inputs and the section 10 answer sheet)

Command (session run, dev ref 3e69f3e717, ancestor of HEAD 2913ce68df): for each path, `git show 3e69f3e717:<path> | shasum -a 256`.
Paths and canonical values were parsed from receipt lines 246-268 by script; proposal values from the 12-02 proposal section C (lines 88-110).
Result line: `PROPOSAL MATCHES 23 / 23 ; CANONICAL MATCHES 22 / 23`. Review-row equality: `review-row equality: 23 /23 ; proposal: 23 /23 ; canonical: 22 /23`.
Each row below is CONFIRMED: the digest equals the review's CONFIRMED value for that row (docs/evidence/profile-r2-delta-review-20261202.md:21-43). Row 8 is the only row that differs from the canonical receipt value.

| # | Path (dev 3e69f3e717) | SHA-256 computed in this session | Review row |
| --- | --- | --- | --- |
| 1 | `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md` | `13083608e88536ef6215a465401a6d8e87776095a6f16d914d023b5b87bbf786` | CONFIRMED (review row 1; equals proposal and canonical receipt) |
| 2 | `docs/product/PRODUCT_SPEC.md` | `1fcd65e4d1b8a04827a30799403a3200fddef40e0a05233a8ff6bb41041fe9fb` | CONFIRMED (review row 2; equals proposal and canonical receipt) |
| 3 | `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` | `1eec1122bd5a798ac6aabec2c12f4794ff4bbccf3bbea4ff3b079ca85c54dbc9` | CONFIRMED (review row 3; equals proposal and canonical receipt) |
| 4 | `docs/architecture/BLUEPRINT_RECONCILIATION.json` | `7cb012e534150b9593083ea6456b684537abbbea222574c414754809b10bdb03` | CONFIRMED (review row 4; equals proposal and canonical receipt) |
| 5 | `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json` | `6aa2f801ee942a5af21392896eb05106340aeeaccaddc5e006b05eb5f8dbfd1f` | CONFIRMED (review row 5; equals proposal and canonical receipt) |
| 6 | `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.md` | `09dd280be1470d15cb0b4e17e59b6358d95796815347f5eb745d904ff0c887e7` | CONFIRMED (review row 6; equals proposal and canonical receipt) |
| 7 | `docs/product/release-profiles/k14-tools/reconcile.py` | `c04033919a2082a880283752c4c8f1398844a8a98b13af244914ca81753c1382` | CONFIRMED (review row 7; equals proposal and canonical receipt) |
| 8 | `backend/src/release-catalogue/release-catalogue.entries.ts` | `7f71f669bbcf9ce9df4a9009a8484311e15fccfed174a6fd6241788e23b3c0c6` | CONFIRMED (review row 8; equals proposal; DIFFERS from canonical receipt section 5) |
| 9 | `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT.json` | `af5dec61dff0bc9e6607c0db0b6543d149787d367e095c46d86d855d8613ea1d` | CONFIRMED (review row 9; equals proposal and canonical receipt) |
| 10 | `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT_K14.json` | `35f7a939f48217e68a2187b5659636a13e2eab70c68707aae92e3fea6723ec45` | CONFIRMED (review row 10; equals proposal and canonical receipt) |
| 11 | `docs/audit/REBIND_DELTA_REVIEW_20261125.md` | `367a72e1c511ae5fc13bf29c3b5601eb546cbe8b019219d424ef7e6944963838` | CONFIRMED (review row 11; equals proposal and canonical receipt) |
| 12 | `docs/product/receipts/profile-r1/PROFILE_R2_DELTA_REVIEW_20261128.md` | `0585960ddb6f9e0619dd0ec853f923e0df4749f1dd3a98cf5a738bbac78198a4` | CONFIRMED (review row 12; equals proposal and canonical receipt) |
| 13 | `docs/audit/RECLASS_A_20261125.md` | `5875f8a2fe4fcc9993e529ae4c8e7c3864f7113c90d25685164c5ca89d6be932` | CONFIRMED (review row 13; equals proposal and canonical receipt) |
| 14 | `docs/audit/RECLASS_A2_20261125.md` | `c3c4544d434ef436291dd6e56475b2736d16f21754134f54b99ff514e01b8d14` | CONFIRMED (review row 14; equals proposal and canonical receipt) |
| 15 | `docs/audit/RECLASS_B_20261125.md` | `9bc187d9a951888646c8d6355a722be79b7938e3c18ed217294bf15b4816b163` | CONFIRMED (review row 15; equals proposal and canonical receipt) |
| 16 | `docs/audit/RECLASS_COMPARISON_20261128.md` | `0681bb478f33cce0129769f6484cc2bc6d47a0da49d069cfbdd6a6a0f6ab0e97` | CONFIRMED (review row 16; equals proposal and canonical receipt) |
| 17 | `docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md` | `004d69fb2fc01521e5abf1f35a575a68c4402debf1e877e936eea6e57f2f3d77` | CONFIRMED (review row 17; equals proposal and canonical receipt) |
| 18 | `features/feature-24-locale-policy.md` | `d7652594c8ebb593c0e3b26dfb8e5cd8ebcf187a303ef3c6d62e0e2d8b171d73` | CONFIRMED (review row 18; equals proposal and canonical receipt) |
| 19 | `features/feature-96-workflow-identity-enrolment.md` | `774cdf6e72be9b1112979b046541f985ca6db6c8c68a1c9481c49a4dd7c46f29` | CONFIRMED (review row 19; equals proposal and canonical receipt) |
| 20 | `docs/product/owner-decisions/OWNER_DECISIONS_2026-11-07-K14.md` | `1ecdcccf29680ab1c3ffb75d3246e63030134849b7424ecf9b8b34ac7b288aeb` | CONFIRMED (review row 20; equals proposal and canonical receipt) |
| 21 | `docs/product/receipts/profile-r1/ERRATA-2026-11-25.md` | `9a92d647c56db6b58c59a22a740462d48cdb02d5734a6422e7c2ed80d57debae` | CONFIRMED (review row 21; equals proposal and canonical receipt) |
| 22 | `docs/product/receipts/PROFILE-R1-FIRST_SCHOOL_PORTAL_V1.md` | `438f23669b3d959c6dbbe9bb381f1b7f0a62dc64cf0b0a11e57a7c8dc05e70e1` | CONFIRMED (review row 22; equals proposal and canonical receipt) |
| 23 | `docs/product/receipts/profile-r1/ACKNOWLEDGEMENT.md` | `9e068c3d5914753abbca2af9eb5f19af5015db887b9f5361bb85d2662fed6368` | CONFIRMED (review row 23; equals proposal and canonical receipt) |

Section 10 (answer sheet): `git show 3e69f3e717:docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md | shasum -a 256` returned `eacd930faa4a3d60cdd508af88e9964d57a4407b20acecf1a982ee16808e2df2`. CONFIRMED: equal to the review value at docs/evidence/profile-r2-delta-review-20261202.md:45 and to 12-02 proposal lines 44, 114, 131.
The canonical receipt value `70bade7cf46232df1f99e22fe2e42866cfc3bc7f36c18360bdd6505fcf1320fe` (docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md:497) is stale. It is not a signature; the digest is a bytes digest of a provenance record.

## B. Row 8: FOURTEEN added operations (replaces the 12-02 proposal, section B items 1-12, which said "Added entries (12)")

Source: docs/evidence/profile-r2-delta-review-20261202.md:51, which reports `PARSED CATALOGUE baseline=91 target=105 added=14 removed=0`. Session check: `git diff --stat 47c34b04d4 3e69f3e717 -- backend/src/release-catalogue/release-catalogue.entries.ts` returned `1 file changed, 329 insertions(+), 10 deletions(-)`. Its added lines contain 7 literal `id:` operation IDs and 7 helper-form IDs (2 `catalogue_operation_id` academic reads, 5 `enrolment.existing_batch.*` in helper lists), 14 in total. This matches the review.

The two omitted by the 12-02 proposal are `academic.level_structure.in_force` (binding GET /api/v1/academic/level-structures/in-force; BP-ACADEMIC-LEVEL-001, S:1027; existing row 16) and `academic.subject.in_force` (binding GET /api/v1/academic/subject-versions/in-force; BP-ACADEMIC-SUBJECT-001, S:1028; existing row 17). Both were added by commit f8a55a4375 (review docs/evidence/profile-r2-delta-review-20261202.md:49-51, 61-62).

| # | Operation ID | Binding | Requirement | Added by commit | In 12-02 proposal list? | Review verdict (not re-decided here) |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `academic.level_structure.in_force` | `GET /api/v1/academic/level-structures/in-force` | BP-ACADEMIC-LEVEL-001 (S:1027) | f8a55a4375 | NO (omitted, F1) | ACCEPTABLE-FOR-REBIND (review section 2a) |
| 2 | `academic.subject.in_force` | `GET /api/v1/academic/subject-versions/in-force` | BP-ACADEMIC-SUBJECT-001 (S:1028) | f8a55a4375 | NO (omitted, F1) | ACCEPTABLE-FOR-REBIND (review section 2a) |
| 3 | `aid.award.sponsor_link` | `POST /api/v1/aid/decisions/:id/sponsorships` | BP-AID-CREDIT-001 (S:1167,9480) | 1aaacff5b7 | yes (item 10) | ACCEPTABLE-FOR-REBIND (review section 2a) |
| 4 | `aid.award.sponsor_link_revoke` | `POST /api/v1/aid/sponsorships/:id/revoke` | BP-AID-CREDIT-001 (S:1167,9480) | 81c194d2fc | yes (item 11) | ACCEPTABLE-FOR-REBIND (review section 2a) |
| 5 | `aid.credit.sponsor_read` | `GET /api/v1/aid/sponsor-credits` | BP-AID-CREDIT-001 (S:1167,9480) | cf27ec705b | yes (item 12) | ACCEPTABLE-FOR-REBIND (review section 2a) |
| 6 | `enrolment.existing_batch.validate` | `POST /api/v1/enrolment-batches` | BP-ENROLMENT-BATCH-001 / -AC-001 (S:1038) | 8af83a02b0, reordered 6787de2d52 | yes (item 1) | ACCEPTABLE-FOR-REBIND (review section 2a) |
| 7 | `enrolment.existing_batch.commit` | `POST /api/v1/enrolment-batches/:batchId/commit` | BP-ENROLMENT-BATCH-001 (S:1038) | 8af83a02b0, reordered 6787de2d52 | yes (item 2) | ACCEPTABLE-FOR-REBIND (review section 2a) |
| 8 | `enrolment.existing_batch.read` | `GET /api/v1/enrolment-batches/:batchId` | BP-ENROLMENT-BATCH-001 (S:1038) | 8af83a02b0, reordered 6787de2d52 | yes (item 3) | ACCEPTABLE-FOR-REBIND (review section 2a) |
| 9 | `enrolment.existing_batch.items` | `GET /api/v1/enrolment-batches/:batchId/items` | BP-ENROLMENT-BATCH-001 (S:1038) | 8af83a02b0, reordered 6787de2d52 | yes (item 4) | ACCEPTABLE-FOR-REBIND (review section 2a) |
| 10 | `enrolment.existing_batch.cancel` | `POST /api/v1/enrolment-batches/:batchId/cancel` | BP-ENROLMENT-BATCH-001 (S:1038) | 8af83a02b0, reordered 6787de2d52 | yes (item 5) | ACCEPTABLE-FOR-REBIND (review section 2a) |
| 11 | `finance.plan_referral.create` | `POST /api/v1/finance/plan-agreements/:id/referrals` | BP-FINANCE-PAYMENT-PLAN-001 (S:6768-6776) | 21d2afc78e | yes (item 7) | ACCEPTABLE-FOR-REBIND (review section 2a) |
| 12 | `finance.plan_referral.read` | `GET /api/v1/finance/plan-referrals/:id` | BP-FINANCE-PAYMENT-PLAN-001 (S:6776) | 21d2afc78e | yes (item 8) | ACCEPTABLE-FOR-REBIND (review section 2a) |
| 13 | `finance.plan_referral.revoke` | `POST /api/v1/finance/plan-referrals/:id/revoke` | BP-FINANCE-PAYMENT-PLAN-001 (S:6776) | 21d2afc78e | yes (item 9) | ACCEPTABLE-FOR-REBIND (review section 2a) |
| 14 | `finance.reversal.list` | `GET /api/v1/finance/reversals` | BP-PAYMENT-REVERSAL-001 (S:1174) | f5a5863a0e | yes (item 6) | ACCEPTABLE-FOR-REBIND (review section 2a) |

Review sources for the rows above: docs/evidence/profile-r2-delta-review-20261202.md:61-74 (verdicts and authority), :51 (count), :49 (the two reads). The review's verdict is a semantic recommendation for catalogue bytes, not implementation acceptance or enablement (docs/evidence/profile-r2-delta-review-20261202.md:55). Listing an entry grants nothing.

Items 13 and 14 of the 12-02 proposal (seven scope_kind changes; three duty-separation rewordings) are confirmed. The ten removed lines in the baseline-to-target diff are the seven `scope_kind: 'PRE_PRINCIPAL'` lines and the three duty wording lines (session `git diff 47c34b04d4 3e69f3e717` removed-line list).

## C. F2: owner authority for the three duty-separation rewordings

The 12-02 proposal says no owner rewording authority exists (proposal lines 75, 123, 135; status note lines 16, 108). That was true for 3e69f3e717 only. On this branch the authority record exists: docs/product/owner-decisions/OWNER_DECISIONS_2026-11-30-DUTY-SEPARATION.md, added by commit db8f828b36 (session: `git grep -i 'reword to match the spec' HEAD -- docs/product/owner-decisions` returns docs/product/owner-decisions/OWNER_DECISIONS_2026-11-30-DUTY-SEPARATION.md:26; the same grep on 3e69f3e717 is empty).

Verbatim from that record (lines 3-5, the status):

> **Status:** provenance record of a decision the owner gave in the working session. It is not a signature. The
> owner's signature on the PROFILE-R2 packet, which binds the release catalogue (section 5, input 8), is what
> confirms it.

Verbatim: the question table (lines 12-16):

> | Operation | Before, verbatim | After, verbatim |
> |---|---|---|
> | `finance.settlement.record_manual` | the recording preparer cannot approve the correction or reversal of the same settlement | the preparer of a correction or reversal cannot decide that same correction or reversal |
> | `aid.policy.publish` | the publisher cannot approve a decision under the same policy version | publishing changes no recorded award; a decision is recorded by a reviewer who is not the applicant or a conflicted reviewer |
> | `finance.fee_item.create` | the creator cannot approve a fee version that charges the fee item | the creator or last editor of a fee-policy draft cannot publish that draft |

Verbatim: the owner's answer (line 26):

> > Reword to match the spec (Recommended)

What the owner's signature on the PROFILE-R2 packet would accept for these three, verbatim (docs/product/owner-decisions/OWNER_DECISIONS_2026-11-30-DUTY-SEPARATION.md, lines 30-40):

> - The three clauses carry the wording in the "After" column. The code did not change: it already enforced the
>   "After" relation.
> - The stated restriction is NOT equivalent to the old one. It is narrower in who it excludes, and the owner's
>   signature on the packet accepts exactly this (independent delta review, docs/evidence/profile-r2-delta-review-20261202.md
>   section 3):
>   - **Settlement:** the person who recorded a settlement may decide a later correction or reversal of it, provided
>     someone else prepared that correction or reversal. Only the preparer of the adjustment is excluded from deciding it.
>   - **Aid:** the person who published an aid policy may review an application under it, provided they are neither
>     the applicant nor a declared conflicted reviewer. (Aid is disabled in the first-school profile.)
>   - **Fees:** the person who created a fee item may publish a fee-policy draft that charges it, provided they neither
>     created nor last edited that draft.

Review disposition: each rewording is NEEDS-OWNER (docs/evidence/profile-r2-delta-review-20261202.md:195-197), not ACCEPTABLE, and the restriction is NOT equivalent to the old one (docs/evidence/profile-r2-delta-review-20261202.md:191, :205). The record's provenance is not a signature (docs/product/owner-decisions/OWNER_DECISIONS_2026-11-30-DUTY-SEPARATION.md:3-5). The owner confirms the per-record relation only by signing.

## D. F3: contradictory statements about question 27

Current facts, all verified in this session:
- Owner answer, 2026-11-30 03:59 CST, quoted verbatim from docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md:340: OWNER ANSWER (provenance, not a signature): collect them once the supplied LB-08 matrix requires them, under the consent and lawful basis it names (the second candidate below). Until that matrix is supplied they are not collected at learner-only onboarding. Given by the owner in chat, 2026-11-30 03:59 CST, in answer to the CTO's question.
- Commit d77666b4c5 (2026-11-30 04:02:17 -0600): "docs(profile-r2): record the owner's answer to signing question 27 (provenance, not a signature)".
- Answer sheet line 7, verbatim: No owner-only question is still open (27 answered 2026-11-30); silence never accepts a school policy or commercial fact.
- Receipt section 8 item 7 (docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md:386-391) already says the owner answered 27 on 2026-11-30 and that "No question is unanswered."

Stale statements (the receipt and answer sheet still treat 27 as open or as the restrictive default pending an answer). Each row gives the stale line and PROPOSED replacement text. PROPOSED ONLY: no canonical file is edited by this file.

S1. docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md:456-457 (current text): (date of birth and sex are not collected at learner-only onboarding) until the / owner records a value in the durable record. Question 27 is the one OWNER-ONLY
PROPOSED replacement for S1: "Question 27 was answered by the owner on 2026-11-30 (provenance, not a signature). Until a supplied LB-08 matrix requires them, date of birth and sex are not collected at learner-only onboarding; then only under the consent and lawful basis that matrix names."

S2. docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md:489-492 (current text): It preserves all 24 questions above and adds questions 25–27 for row 50: 27
questions in all: 19 recommendations (5–13, 16, 18–26), 4 owner answers recorded
as provenance (1–4), 3 platform defaults decided under delegation (14, 15, 17)
and 1 OWNER-ONLY question still open (27, the restrictive default stands). It is
PROPOSED replacement for the sentence at :490-492: "...5 owner answers recorded as provenance (1–4, and 27 on 2026-11-30), 3 platform defaults decided under delegation (14, 15, 17), and no owner-only question still open. It is DRAFT — NOT SIGNED, as is this receipt."

S3. docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md:506-509 (current text): It does not silently answer question 27, authorize any unlisted choice,
settle canonical cells, supply missing evidence, or establish implementation
acceptance or readiness. The owner records the reserved answer to question 27 separately
in the durable numbered record referenced by the owner block. All section 8 work
PROPOSED replacement for the sentence at :506-508: "Question 27's 2026-11-30 answer is recorded in the answer sheet as provenance, not a signature. The owner confirms it, with the other numbered answers, in the section 9 owner block at signing."

S4. docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md:453-457 (current text): sets are: recommended answers 5-13, 16 and 18-26 (19); owner answers recorded as
provenance, not a signature: 1-4 (APPLIES); platform defaults decided under the
owner's delegation: 14, 15 and 17; and 27, where the restrictive default stands
(date of birth and sex are not collected at learner-only onboarding) until the
owner records a value in the durable record. Question 27 is the one OWNER-ONLY
PROPOSED replacement for the clause "and 27, where the restrictive default stands ... until the owner records a value in the durable record. Question 27 is the one OWNER-ONLY question still open": "and 27, as answered by the owner on 2026-11-30 (provenance): date of birth and sex are not collected at learner-only onboarding until a supplied LB-08 matrix requires them."

S5. docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md:16 (current text, part): "question 27 stays at its restrictive default until the owner records a value separately"
PROPOSED replacement: "question 27 was answered by the owner on 2026-11-30 (provenance); until a supplied LB-08 matrix requires them, date of birth and sex are not collected."

S6. docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md:301 (current text, part): "and 27, where the restrictive default stands (date of birth and sex are not collected at learner-only onboarding)"
PROPOSED replacement: "and 27, as answered by the owner on 2026-11-30 (provenance): collected only once a supplied LB-08 matrix requires them, under the consent and lawful basis it names."

Historical, not a contradiction once annotated: docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md:310 quotes a 2026-11-29 02:05 CST chat that said "for 27 the restrictive default stands". PROPOSED annotation appended to that line: "Superseded for question 27 by the owner's 2026-11-30 answer (see question 27)."

The operative effect is unchanged by these corrections: date of birth and sex are not collected at learner-only onboarding until a supplied LB-08 matrix requires them. What changes is the status label (answered, not open).

## E. Review section 5 table, and the review's list of what the signature would accept

The review's section 5 table ("what accepting each recommended answer accepts", questions 5-26 plus provenance and delegated defaults) is incorporated by reference: docs/evidence/profile-r2-delta-review-20261202.md:231-257. It is not reproduced here.

The review's one-paragraph list of what the owner's signature would accept beyond digests, reproduced verbatim (docs/evidence/profile-r2-delta-review-20261202.md:259):

NO: the proposal as written is not fit to bind into a sign script for the owner. Its proposed hashes are confirmed, but its “twelve additions” omits two reads (F1), its owner-authority disclosure is stale relative to the newly supplied duty decision (F2), its canonical Q27-open disclosure remains contradictory (F3), different-engine provenance is NOT VERIFIED, and receipt section 8's engineering/competent-receipt prerequisites remain open; a script cannot convert these into owner acceptance. Beyond exact hashes, the owner's signature would accept only the answer sheet's nineteen recommendations 5–13, 16 and 18–26 with their conditions, confirm owner provenance for 1–4 and 27 and delegated defaults 14/15/17, and confirm OD's three concrete replacements: settlement recorder may decide another person's later adjustment, aid policy publisher may review an application only if not its applicant/conflicted reviewer, and fee-item creator may publish a draft only if not its creator/last editor (receipt:451-459,504-510; OD:3-5,18-38; section 3). The catalogue rebind would acknowledge the fourteen named additions and all scope/authentication metadata changes reviewed above as candidate coverage, NOT enlarge the enabled profile; any intention to enable payment-plan/sponsor/aid operations, relax a rejected parent, admit a fourth pre-principal id or bypass the launch amendment would require separate explicit authority, not this signature (P:165-210; ADR-007:748-817). No signature settles PENDING cells, manufactures durable receipts/D/key evidence or makes the artifact release-ready (receipt:506-511; MASTERPIECE_WORKFLOW:468-483). Recommendation remains PROPOSED pending CTO review, not accepted.

## F. Limits of this correction

- It binds no row 8 value. The row 8 semantic review (14 additions, 7 scope changes, 3 duty rewordings) is open; the review's verdicts are recommendations.
- It is not an engine-separation proof. The 12-02 proposal names no engine (proposal line 3), and this correction's author is the same vendor and model as its drafter.
- No sign script run, no signature, no acceptance, no register/ADR/receipt/answer-sheet edit, no jest/vitest/flutter/build run.
- Section 5 and section 10 digests in the canonical receipt are NOT rebound by this file. A rebind happens only after the owner accepts the row 8 review and the owed items are closed.
- The review's NOT VERIFIED list (review section 4, docs/evidence/profile-r2-delta-review-20261202.md:207-229) still applies in full.
