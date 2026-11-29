# PROFILE-R2 owner-approval receipt: FIRST_SCHOOL_PORTAL_V1 (post-rebind confirmation and R1 amendment)

Status: DRAFT — NOT SIGNED
Signer (if signed): Milton Adina (accountable owner, OWNER-DOC-001)
Signature: none. The owner makes the signed commit that changes this status line
themselves, with the owner's registered signing key. An agent may draft this
file and prepare the command, but must not sign it, and no agent signs it on the
owner's behalf.
Drafted: 2026-11-28 (America/Chicago) by a worker session, against `origin/dev`
`f1f833552639c016927fe8f019aedc89d57e1120`.
Updated: 2026-11-28 by a worker session on branch
`docs/profile-r2-packet-20261128`: reconciliation regenerated (`CHECK OK`),
section 5 recomputed, and the CTO's delegated decisions on Q1 to Q3 recorded.

This draft approves nothing, enables nothing and confers no authority. Merging
it is not approval. It supersedes nothing until signed; the earlier worker draft
`docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1-DRAFT.md` stays as
history.

## What the owner would be accepting (plain lines)

1. The profile now enables 55 rows. Rows 47 to 55 are new since R1's base, and
   row 55 carries a new ID, `BP-ENROLMENT-BATCH-001`.
2. Row 55 is an **R1 amendment**: R1 signed a patch in which row 55 was
   `UNASSIGNED`. Rows 50 and 51 are part of the same amendment (section 3).
3. Row 46 (`BP-OPS-SIGNAL-001`): its grade-testing acceptance
   `BP-BLUEPRINT-0189-R01-AC-001` cannot prove the signal row. It moves to the
   grade rows by a later governed change. The row stays enabled,
   ACCEPT_WITH_CHANGES.
4. Row 9 (`BP-SESSION-REVOKE-001`): stays enabled, ACCEPT_WITH_CHANGES.
   Revoking *another* person's sessions with a reason and an audit record is
   for the school or tenant administrator acting inside their own tenant; a
   platform operator does it only through its own governed operation (Q1,
   decided by the CTO under the owner's delegation, 2026-11-28).
5. It **ratifies the 20 digest entries** that commit `16d540a9ea` bound in
   `ACKNOWLEDGEMENT.md` (section 2). The owner's original "yes" was given to a
   request that quoted only 3 fingerprints, and only one of them is among the 20.
6. It does **not** ratify the LB-06-ACCOUNT-STATUS residual-risk acceptance.
   That is the delegated decision already on record (`ERRATA-2026-11-25.md`,
   delegated decision 2); signing confirms it (section 2, last line).
7. It confirms the CTO's three delegated decisions of 2026-11-28 (Q1 to Q3,
   `RECLASS_COMPARISON_20261128.md` section 2): row 9's actor as in line 4;
   AC-013 BLOCKED for rows 50 and 51 as for row 55; row 51's own acceptance
   not satisfied until `BP-LEARNER-ONBOARD-BATCH-AC-001` exists in
   PRODUCT_SPEC.
8. It re-affirms two schedule facts from the R1 record:
   - TRUST-R2 landed on 2026-11-24, after the recorded 2026-11-16 reversal date.
   - The 2026-11-28 admission condition is a standing condition that only a
     signature-bound narrowing may move.
9. It binds the post-rebind profile, PRODUCT_SPEC.md, register and
   reconciliation digests in section 5, and the classification records that
   classify rows 46, 9, 50, 51 and 55.
10. It grants no activation, no key and no hosting (section 6).

## What the owner would be deciding (owner-only dispositions; plain lines)

No agent and no delegated decision settles these two. They are listed so the
owner sees them; signing this receipt does not decide them unless the owner
writes a value in the owner block.

11. Row 16 `BP-ACADEMIC-LEVEL-001`: global cells `BP-GLOBAL-AC-005` and
    `BP-GLOBAL-AC-006`.
    - Now: both `PENDING` in the register (line 5 of
      `PRODUCT_REQUIREMENT_REGISTER.csv`; the other 11 cells are `APPLIES`).
    - Why it is the owner's: feature 24 line 350, `STRUCT-GLOBAL-AC-PENDING`
      (OWNER-ONLY): "no atomic requirement is activated ... until each
      `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or
      `N/A:<decision-receipt-ref>`" and "Stays open, owner-only".
    - Candidate values: `APPLIES` for both, or keep `PENDING`. `N/A` is not a
      candidate: no decision receipt carries a reason for either cell.
    - Evidence for `APPLIES`: both review records propose it and the
      reconciliation records the two cells as AGREE → APPLIES. For AC-005 the
      K14 reason is "Online-only (LB-18, J-C23): local-intent and restart
      clauses are vacuous; degraded-network half applies". For AC-006 the
      first record's reason is "level structures are versioned with
      effective dates tied to the school calendar; historical labels are
      resolved by period".
    - Evidence it is implemented but not admitted: the create and supersede
      routes are in `backend/src/locale-policy/locale-policy-level-structure.controller.ts`
      (`docs/audit/P2_PROFILE_ROW_OPERATION_MAP_20261125.md` line 70), and
      `docs/release/V1_LIST_A_INVENTORY.md` line 51 records the row as
      `NOT_PROVEN` because release admission is off.
    - Still open whatever the owner chooses: LB-07 (status "OPEN; needs LB-04
      first"; feature 24 `LB-07-VALUES` names "curriculum, calendar and levels
      (24)").
12. Row 17 `BP-ACADEMIC-SUBJECT-001`: global cells `BP-GLOBAL-AC-005` and
    `BP-GLOBAL-AC-006`.
    - Now: both `PENDING` (register line 6; the other 11 cells are
      `APPLIES`).
    - Why it is the owner's: the same feature 24 line 350 rule. Feature 24
      line 96 lists rows 16 and 17 with `PENDING` 005..006.
    - Candidate values: `APPLIES` for both, or keep `PENDING`; no `N/A`
      receipt exists.
    - Evidence for `APPLIES`: both records propose it, and the reconciliation
      records AGREE → APPLIES. The AC-005 reason is the same online-only K14
      reason. The AC-006 first-record reason is "subject and curriculum
      versions are effective-dated (BP-AFR-CURRICULUM-001): effective-date
      semantics in school-local dates".
    - Evidence it is implemented but not admitted: the create, supersede and
      archive routes are in `backend/src/locale-policy/locale-policy-subject.controller.ts`
      (operation map line 71); the inventory line 52 records `NOT_PROVEN`
      because release admission is off.
    - Still open: LB-07, as for row 16.

## 1. Rows that change and how

| Row | ID | Change from R1's bound bytes | Classification (two independent records, resolved in `docs/audit/RECLASS_COMPARISON_20261128.md`) |
| --- | --- | --- | --- |
| 9 | `BP-SESSION-REVOKE-001` | none in row text; AC `BP-BLUEPRINT-0154-R01-AC-001` widened in PRODUCT_SPEC (security-actor clause) | AC PARTIAL [`online_only`, `absence_test`, `scope_gap`]; `actor_gap` closed by decision Q1; row ACCEPT_WITH_CHANGES |
| 46 | `BP-OPS-SIGNAL-001` | none in row text; AC `BP-BLUEPRINT-0189-R01-AC-001` widened in PRODUCT_SPEC | AC MISFIT [`scope_gap`, `online_only`, `absence_test`]; row ACCEPT_WITH_CHANGES |
| 50 | `BP-LEARNER-ONBOARD-001` | register row added (line 791); wording to become learner-only (section 3) | AC-001..012 APPLIES (A2 and B agree); AC-013 BLOCKED (decision Q3); own AC UNDEFINED |
| 51 | `BP-LEARNER-ONBOARD-BATCH-001` | register row added (line 792); wording to become learner-only (section 3) | AC-001..012 APPLIES (A2 and B agree); AC-013 BLOCKED (decision Q3); own AC not satisfied until `BP-LEARNER-ONBOARD-BATCH-AC-001` exists in PRODUCT_SPEC (decision Q2) |
| 55 | `BP-ENROLMENT-BATCH-001` | `UNASSIGNED` → new ID and row text; register row added (line 790) | 12 cells APPLIES, AC-013 BLOCKED (A and B, resolved); own AC UNDEFINED |

The post-rebind profile (`356a3f2f…`) differs from R1's expected amended
profile (`f91b1cf5…`, reproduced by `git apply` of the R1-bound patch to the
R1-bound base) in exactly 4 diff lines: the row 55 table line and the section 3
count sentence.

## 2. Ratification of the 20 digest entries bound by `16d540a9ea`

The owner's 18:50 CST "Yes, sign for me" (2026-11-25) answered a request
quoting three fingerprints: the receipt `2e57f7b7…`, the amendment patch
`9324b465…` and the amended profile `f91b1cf5…`. Commit `16d540a9ea` then bound
the 20 entries below. Only the patch digest overlaps with the three quoted.

Each value was recomputed on 2026-11-28 with
`git show 16d540a9ea:<path> | shasum -a 256`. All 20 equal the value in
`ACKNOWLEDGEMENT.md`. Entries 8 and 10 are the same file and digest, bound
twice. The last column is the value at `origin/dev` `f1f8335526`, from
`git show origin/dev:<path> | shasum -a 256`.

| # | What it is | File | SHA-256 at `16d540a9ea` | Same on dev? |
| --- | --- | --- | --- | --- |
| 1 | Profile, pre-rebind base | `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md` | `44ff67b6052f056ad9b160efc992383554912b79c7911347ba78057ef88cb2b2` | no (rebound; section 5) |
| 2 | PRODUCT_SPEC.md, pre-rebind | `docs/product/PRODUCT_SPEC.md` | `04193ec098f1e8f5c3773596fa8ed0f18870873adf18d07e7d00dbce00b2a5c9` | no (rebound) |
| 3 | Register, pre-rebind | `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` | `5d5cc38b321122a88fe48114a43cd90746714522386263fa872e7c3e145185d3` | no (rows 790-792 added) |
| 4 | Independent review record 1 (first record) | `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT.json` | `af5dec61dff0bc9e6607c0db0b6543d149787d367e095c46d86d855d8613ea1d` | yes |
| 5 | Independent review record 2 (K14 blind record) | `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT_K14.json` | `35f7a939f48217e68a2187b5659636a13e2eab70c68707aae92e3fea6723ec45` | yes |
| 6 | Reconciliation table | `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json` | `bce8c6d57b746b00a2f6818539e609c8cbb576774957ec28e39b4e724793d104` | no (regenerated; section 5) |
| 7 | Amendment patch (also quoted to the owner) | `docs/product/pending-bound-edits/FIRST_SCHOOL_PORTAL_V1_AMENDMENT_2026-11-25.patch` | `9324b4650bc6e2d81e13df0cbe5076ba38b7fda86223436869c35d3fac1e9e2e` | yes |
| 8 | Owner decision record (carries LB-06-ACCOUNT-STATUS) | `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md` | `3b2d97ff89d3b38acb46936ad92ddf0fdeb22eb6e7317b5c285c2ca6faaf9b95` | yes |
| 9 | Decision extract quoted by the RG files | `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.K14-EXTRACT.md` | `9e2b0a75345ba516d0f2fda6485ceebc72b207c862d2e044edf6e260c12851bb` | yes |
| 10 | Same record, bound again as the LB-06-ACCOUNT-STATUS acceptance (ACK section 2) | `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md` | `3b2d97ff89d3b38acb46936ad92ddf0fdeb22eb6e7317b5c285c2ca6faaf9b95` | yes |
| 11 | N/A receipt group RG-A1 | `docs/product/receipts/profile-r1/RG-A1.md` | `40326c7312f0085aa6fb29427f8116f4623264842e694fa0ec7fcf6c59529ea8` | yes |
| 12 | N/A receipt group RG-A2 | `docs/product/receipts/profile-r1/RG-A2.md` | `43dfff7586359ee1ad7f669d1ca541c78880bff732d9319d92971efc9707a987` | yes |
| 13 | N/A receipt group RG-C1 | `docs/product/receipts/profile-r1/RG-C1.md` | `9d913928a2909e5e10268c773a535c821ad08b3f695577f9a0c15353d5987da8` | yes |
| 14 | N/A receipt group RG-C2 | `docs/product/receipts/profile-r1/RG-C2.md` | `ddb16d9198750fe5991abf24bb4e80fa83afea539a167eefda00da876ef4761b` | yes |
| 15 | N/A receipt group RG-C3 | `docs/product/receipts/profile-r1/RG-C3.md` | `cbc4f2df35f92e92492c2d71ecdff8b5002e9359e71d0af678b19f15696d0d67` | yes |
| 16 | N/A receipt group RG-C4 | `docs/product/receipts/profile-r1/RG-C4.md` | `9fd334dc1c8aed824df1e8058803afa605cc04774107b7be05e50397d7ce0fbc` | yes |
| 17 | N/A receipt group RG-C5 | `docs/product/receipts/profile-r1/RG-C5.md` | `676f2696931bbff14b9fc597fa82f78b67a94a97a891221f80cb40349cf23a81` | yes |
| 18 | N/A receipt group RG-C6 (conditional on LB-34) | `docs/product/receipts/profile-r1/RG-C6.md` | `367e4ab1a3182cad3a2a362c7e7a29e1885a985477463185df744eb1fd45bc02` | yes |
| 19 | N/A receipt group RG-C7 | `docs/product/receipts/profile-r1/RG-C7.md` | `26b61e2a447617d7e0525b65170aeb2c3cef125bef8d2f47e31a80eac07b38ec` | yes |
| 20 | N/A receipt group RG-B1 | `docs/product/receipts/profile-r1/RG-B1.md` | `0d35ad90bf13aa740a3be676511e01e166ee2babc8255ab233d9cedfc943b06c` | yes |

The 2026-11-25 delegated decision 2 (`ERRATA-2026-11-25.md`, "Delegated
decisions") ratified the 20 digests and did **not** ratify the
LB-06-ACCOUNT-STATUS acceptance, because `RolesGuard` authorizes from
`user_roles` with no grant check. That was a delegated decision, not an owner
review. By signing, the owner:

- ratifies entries 1 to 20 as the bytes R1 bound; and
- confirms the delegated decision already on record: the LB-06-ACCOUNT-STATUS
  acceptance is NOT RATIFIED and its cell stays PENDING.

## 3. The rows 50, 51 and 55 R1 amendment

The register cells below stay `PENDING` until this receipt, or a later
receipt it names, settles them.

| Row | ID | Register | What the amendment must say |
| --- | --- | --- | --- |
| 50 | `BP-LEARNER-ONBOARD-001` | line 791, parent `NONE`, AC `BP-LEARNER-ONBOARD-AC-001` | The row is learner-only: "creates one learner record", with membership through `BP-ENROLMENT-CREATE-001` (O-3; review S3-3; delta R1-F3). Today it reads "creates one learner record and its membership". AC-001..012 APPLIES, classified by A2 and B, who agree; AC-013 BLOCKED until the PRODUCT_SPEC clause exists (decided by the CTO under the owner's delegation, 2026-11-28, Q3). Own AC UNDEFINED until PRODUCT_SPEC text exists. |
| 51 | `BP-LEARNER-ONBOARD-BATCH-001` | line 792, parent `BP-BLUEPRINT-0472-001`, AC `BP-LEARNER-ONBOARD-BATCH-AC-001` | Learner-only batch: at most 1,500 items, a per-item outcome list, validate then commit, idempotent and restartable, creating learners without memberships. AC-001..012 APPLIES (A2 and B agree); AC-013 BLOCKED (Q3). Own AC: feature 96's `BP-BLUEPRINT-0472-AC-001` scenarios do not stand in; the cell is not satisfied until `BP-LEARNER-ONBOARD-BATCH-AC-001` exists in PRODUCT_SPEC (decided by the CTO under the owner's delegation, 2026-11-28, Q2; S:764-765 "a missing paired AC or a register row without a Product clause fail the product-spec self-test"). |
| 55 | `BP-ENROLMENT-BATCH-001` (new; did not reuse row 51's ID) | line 790, parent `BP-ENROLMENT-CREATE-001`, AC `BP-ENROLMENT-BATCH-AC-001` | A bounded enrolment batch of already-onboarded learners into one period and cohort, through `BP-ENROLMENT-CREATE-001` semantics, restartable, at most 1,500 items, and deniable independently of row 51. Classified by A and B: AC-001..004 and AC-006..012 APPLIES (agree); AC-005 APPLIES [`online_only`]; AC-013 BLOCKED (both resolved by sources). Own AC UNDEFINED. The profile's "the row has no register row" sentence is stale and must go. |

All three register rows carry `FULL_SCOPE_PROPOSAL_UNAPPROVED`, while profile
lines 62-63 say "All 614 `FULL_SCOPE_PROPOSAL_UNAPPROVED` rows stay disabled".
The register now has 617 such rows. The amendment must reconcile that sentence
with the three enabled rows.

## 4. Schedule facts the signature re-affirms (from the R1 record, section 4)

- TRUST-R2 landed on 2026-11-24 (`ADR007_TRUST_R2_RECEIPT.md`, signature date
  2026-11-24), after the recorded 2026-11-16 reversal date. The date did not
  lapse with the calendar; this signature re-affirms it.
- The 2026-11-28 admission condition ("LB-09 sizing shows the set cannot be
  admitted by 2026-11-28 (then narrow, never weaken a gate)") is a standing
  condition that only a signature-bound narrowing may move. This signature
  re-affirms it. It does not claim that the set was admitted by 2026-11-28.

## 5. Exact digests bound by PROFILE-R2 (recomputed 2026-11-28, after the regeneration)

Every value was recomputed on 2026-11-28 with the command
`git show <ref>:<path> | shasum -a 256`, with `<ref>` as given in each row
(`origin/dev` is `f1f8335526`; `docs/profile-r2-packet-20261128` is the branch that carries this draft).
The owner re-runs them at signing, and any difference means this draft is
stale. After this branch merges to dev, every `docs/profile-r2-packet-20261128` ref reads `origin/dev`.

| Role | Ref:path | SHA-256 |
| --- | --- | --- |
| Profile, post-rebind | `origin/dev:docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md` | `356a3f2f3081b3181da3cb84294d95f83bfb7e0cc205f63edb51801fea4381ce` |
| PRODUCT_SPEC.md, post-rebind | `origin/dev:docs/product/PRODUCT_SPEC.md` | `24f25601c80f164f2039bd74666a9de8e8528b2a90ffd21d52d53bc249938c2a` |
| Register, post-rebind (rows 790-792) | `origin/dev:docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` | `da27cf792f323aceb218a38803a88fbd5cf01f2bb135971d04548d0643ccdc87` |
| BLUEPRINT_RECONCILIATION.json (R4 input) | `origin/dev:docs/architecture/BLUEPRINT_RECONCILIATION.json` | `79a750831b06f6bf757d4b6ef427a97d150dfb013737610edfac9dc7c8d25bb2` |
| Reconciliation JSON, regenerated by `reconcile.py` (`--check`: `CHECK OK`) | `docs/profile-r2-packet-20261128:docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json` | `ed5292d6ee6c14318c90f5d3bcd1f10232c98a80d394bdac9094493c175abed9` |
| Reconciliation MD, regenerated by `reconcile.py` | `docs/profile-r2-packet-20261128:docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.md` | `20578947ab431498776aa73fb04622fdc052aef6149b8d2626f405d76049efcb` |
| Reconciliation tool | `origin/dev:docs/product/release-profiles/k14-tools/reconcile.py` | `59ebb8142dcc732982205dc214457ac0441a98c0a813c8c40b0f3a3ae787cc43` |
| First review record (unchanged) | `origin/dev:docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT.json` | `af5dec61dff0bc9e6607c0db0b6543d149787d367e095c46d86d855d8613ea1d` |
| K14 review record (unchanged) | `origin/dev:docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT_K14.json` | `35f7a939f48217e68a2187b5659636a13e2eab70c68707aae92e3fea6723ec45` |
| Rebind delta review | `origin/dev:docs/audit/REBIND_DELTA_REVIEW_20261125.md` | `367a72e1c511ae5fc13bf29c3b5601eb546cbe8b019219d424ef7e6944963838` |
| Blind classifier A (rows 46, 9, 55; copied unchanged from `7cfed0f948`) | `docs/profile-r2-packet-20261128:docs/audit/RECLASS_A_20261125.md` | `5875f8a2fe4fcc9993e529ae4c8e7c3864f7113c90d25685164c5ca89d6be932` |
| Blind classifier A2 (rows 50, 51; copied unchanged from `c2cc6c96d2`) | `docs/profile-r2-packet-20261128:docs/audit/RECLASS_A2_20261125.md` | `c3c4544d434ef436291dd6e56475b2736d16f21754134f54b99ff514e01b8d14` |
| Blind classifier B (O-9 second classifier; rows 46, 9, 55, 50, 51; copied unchanged from `ba588b7fe7`) | `docs/profile-r2-packet-20261128:docs/audit/RECLASS_B_20261125.md` | `9bc187d9a951888646c8d6355a722be79b7938e3c18ed217294bf15b4816b163` |
| Comparison, resolutions and the Q1-Q3 decisions | `docs/profile-r2-packet-20261128:docs/audit/RECLASS_COMPARISON_20261128.md` | `0681bb478f33cce0129769f6484cc2bc6d47a0da49d069cfbdd6a6a0f6ab0e97` |
| Feature 96 (considered for row 51; does not stand in, Q2) | `origin/dev:features/feature-96-workflow-identity-enrolment.md` | `774cdf6e72be9b1112979b046541f985ca6db6c8c68a1c9481c49a4dd7c46f29` |
| K14 owner decisions (O-1..O-16) | `origin/dev:docs/product/owner-decisions/OWNER_DECISIONS_2026-11-07-K14.md` | `1ecdcccf29680ab1c3ffb75d3246e63030134849b7424ecf9b8b34ac7b288aeb` |
| R1 erratum (disclosures the signing request must show; LB-06 delegated decision 2) | `origin/dev:docs/product/receipts/profile-r1/ERRATA-2026-11-25.md` | `9a92d647c56db6b58c59a22a740462d48cdb02d5734a6422e7c2ed80d57debae` |
| R1 receipt | `origin/dev:docs/product/receipts/PROFILE-R1-FIRST_SCHOOL_PORTAL_V1.md` | `438f23669b3d959c6dbbe9bb381f1b7f0a62dc64cf0b0a11e57a7c8dc05e70e1` |
| R1 acknowledgement | `origin/dev:docs/product/receipts/profile-r1/ACKNOWLEDGEMENT.md` | `9e068c3d5914753abbca2af9eb5f19af5015db887b9f5361bb85d2662fed6368` |

The stored reconciliation that drifted (`origin/dev` JSON `85543c73…7208840`,
MD `7321d3d2…7e6a6d`) is no longer bound; the only change is the R4 digest line
in each file.

R2 states that the post-rebind files implement R1 exactly, **except** for the
section 3 amendment. The profile differs from R1's expected `f91b1cf5…` only by
row 55. The register differs from R1's `5d5cc38b…` only by the appended rows
790-792.

## 6. What it grants and what it does not

Grants, once signed: the owner's design confirmation of the rebound
FIRST_SCHOOL_PORTAL_V1 at the digests in section 5; the rows 50/51/55
amendment; the ratification in section 2; the confirmation of the delegated
LB-06-ACCOUNT-STATUS and Q1 to Q3 decisions; and the classification resolutions
in `RECLASS_COMPARISON_20261128.md` as the O-9 per-ID result for rows 46, 9, 50,
51 and 55.

It does not grant or do any of the following:

- **No activation.** No row becomes `ENABLED`, no manifest is issued, and the
  ADR-007 activation lock stays shut.
- **No key.** It is not an ADR-007 key signature, trusts no key and installs no
  boot policy.
- **No hosting.** It chooses no host or provider (OWNER-2026-11-07-C).
- It sets no school policy value (LB-07).
- It does not settle the privacy-rights cells AC-008 and AC-009, which stay
  PENDING and block activation (O-12).
- It does not remove an exclusion beyond the rows named here (O-9).
- It does not change `| Approved release profile | None |` in PRODUCT_SPEC
  until a governed edit lands after signature.

## 7. Provenance

- The owner's earlier chat answers are recorded as provenance only; none of
  them is this signature:
  - "Yes, sign for me" (2026-11-25 18:50 CST), given to a request that quoted
    three fingerprints;
  - "use advosor to make all those decisions, you have jev too" (2026-11-25
    16:06 CST);
  - "you know how we define masterpiece, you can make this decision ..."
    (2026-11-25 19:59 CST).
- The 2026-11-25 rulings, including the row 55 ID and the ratification
  direction in section 2, are **delegated decisions**. The owner did not review
  their text.
- The blind classifications A, A2 and B and the comparison were produced by
  agent sessions, not by the owner.
- The 2026-11-28 decisions on Q1 to Q3 were made by the CTO under the owner's
  delegation; the owner did not review their text.
- This text does not say that the owner reviewed any of these records. It
  becomes owner text only through the owner's own signed commit.
- The signing request must also show the R1 erratum: the R1 receipt's
  `CHECK OK on 2026-11-25` was wrong, and `--check` gave `CHECK DRIFT`.

## 8. Not ready for signature until

1. (Done 2026-11-28.) The two deltas have an independent review:
   `docs/product/receipts/profile-r1/PROFILE_R2_DELTA_REVIEW_20261128.md`
   (R3 `84aafa96…` → `da27cf79…`: VERDICT_AFFECTED for rows 50 and 51 by
   construction, their 26 cells classified identically by A2 and B; R4
   `35b9d7a6…` → `79a75083…`: NO_VERDICT_AFFECTED). The same review found that
   `reconcile.py` still labels those 26 cells "NOT IN REGISTER" (its row
   groups are hard-coded) although the register now holds rows 50 and 51;
   `--check` cannot detect this. It is corrected with the amendment set of
   item 3, never by hand.
2. Branch `docs/profile-r2-packet-20261128` is merged to dev at the section 5
   digests.
3. The amendment set lands in the profile and PRODUCT_SPEC: rows 50 and 51
   learner-only, row 55's stale "no register row" sentence, the 614/617
   sentence, row 9's actor (Q1), and PRODUCT_SPEC clauses for
   `BP-ENROLMENT-BATCH-AC-001`, `BP-LEARNER-ONBOARD-AC-001` and
   `BP-LEARNER-ONBOARD-BATCH-AC-001`; then section 5 is rebound and a delta
   check confirms the 26 row-50/51 cells carry over. Until those clauses exist,
   AC-013 for rows 50, 51 and 55 stays BLOCKED.
4. Row 55 cannot be enabled while its parent `BP-ENROLMENT-CREATE-001` is held
   at `REJECT`.

## 9. Owner block (blank; completed only by the owner)

| Field | Entry |
| --- | --- |
| Profile SHA-256 re-computed at signing | |
| PRODUCT_SPEC.md SHA-256 | |
| Register SHA-256 | |
| Reconciliation JSON / MD SHA-256 (re-run `--check`: `CHECK OK`) | |
| 20 `16d540a9ea` digests ratified (yes / no) | |
| LB-06-ACCOUNT-STATUS: delegated decision NOT RATIFIED confirmed (yes / no) | |
| Rows 50/51/55 amendment (ACCEPT / ACCEPT WITH CHANGES / REJECT) | |
| CTO's delegated Q1 / Q2 / Q3 decisions of 2026-11-28 confirmed (yes / no) | |
| Schedule facts in section 4 re-affirmed (yes / no) | |
| Row 16 `BP-ACADEMIC-LEVEL-001` AC-005 / AC-006 (APPLIES / keep PENDING), item 11 | |
| Row 17 `BP-ACADEMIC-SUBJECT-001` AC-005 / AC-006 (APPLIES / keep PENDING), item 12 | |
| Decision (CONFIRM / CONFIRM WITH CHANGES / REJECT) | |
| Owner name | |
| Date | |
| Signature | the owner's own signed commit changing the Status line; no agent makes it |
