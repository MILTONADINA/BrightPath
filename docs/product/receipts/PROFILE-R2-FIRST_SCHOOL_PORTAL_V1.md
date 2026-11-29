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
Updated: 2026-11-28 by the PROFILE-R2 amendment-set worker (base `origin/dev`
`f968c0a7c5`): the amendment set landed in the profile and PRODUCT_SPEC, the
pre-principal response requirement was registered, `reconcile.py` reads
register membership from the register, the inputs were rebound once and
section 5 was recomputed; section 8 says what is still missing.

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
| 9 | `BP-SESSION-REVOKE-001` | row text names the Q1 actor (school or tenant administrator inside their own tenant, at staff exit; operator only through its own governed operation) and states that the bare `revoke-all` takes no reason and writes no audit row of its own; AC `BP-BLUEPRINT-0154-R01-AC-001` widened in PRODUCT_SPEC (security-actor clause) | AC PARTIAL [`online_only`, `absence_test`, `scope_gap`]; `actor_gap` closed by decision Q1; row ACCEPT_WITH_CHANGES |
| 46 | `BP-OPS-SIGNAL-001` | none in row text; AC `BP-BLUEPRINT-0189-R01-AC-001` widened in PRODUCT_SPEC | AC MISFIT [`scope_gap`, `online_only`, `absence_test`]; row ACCEPT_WITH_CHANGES |
| 50 | `BP-LEARNER-ONBOARD-001` | register row added (line 791); row text now learner-only; PRODUCT_SPEC 7.2.1 clause and `BP-LEARNER-ONBOARD-AC-001` text added | AC-001..012 APPLIES (A2 and B agree); AC-013 BLOCKED (decision Q3): its condition, the PRODUCT_SPEC clause, now exists, and the new value needs an independent reclassification; own AC now has text, not yet classified |
| 51 | `BP-LEARNER-ONBOARD-BATCH-001` | register row added (line 792); row text now learner-only; PRODUCT_SPEC 7.2.1 clause and `BP-LEARNER-ONBOARD-BATCH-AC-001` text added | AC-001..012 APPLIES (A2 and B agree); AC-013 BLOCKED (decision Q3): its condition, the PRODUCT_SPEC clause, now exists, and the new value needs an independent reclassification; own AC now exists in PRODUCT_SPEC (the Q2 condition), not yet classified |
| 55 | `BP-ENROLMENT-BATCH-001` | `UNASSIGNED` → new ID and row text; register row added (line 790); stale "no register row" sentence removed; PRODUCT_SPEC 7.2.1 clause and `BP-ENROLMENT-BATCH-AC-001` text added | 12 cells APPLIES, AC-013 BLOCKED (A and B, resolved): the PRODUCT_SPEC clause now exists, and the new value needs an independent reclassification; own AC now has text, not yet classified |

The post-rebind profile of the 2026-11-25 rebind (`356a3f2f…`) differed from
R1's expected amended profile (`f91b1cf5…`, reproduced by `git apply` of the
R1-bound patch to the R1-bound base) in exactly 4 diff lines: the row 55 table
line and the section 3 count sentence. The amendment set then changed the
profile to `13083608…` (section 5); the brief
`docs/evidence/profile-r2-amendment-set-20261128.md` lists each change.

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
| 50 | `BP-LEARNER-ONBOARD-001` | line 791, parent `NONE`, AC `BP-LEARNER-ONBOARD-AC-001` | The row is learner-only: "creates one learner record", with membership through `BP-ENROLMENT-CREATE-001` (O-3; review S3-3; delta R1-F3). It read "creates one learner record and its membership"; since the amendment set it reads "creates one learner record, typed or pasted; no file reaches the server. Learner-only: it creates no membership". AC-001..012 APPLIES, classified by A2 and B, who agree; AC-013 BLOCKED until the PRODUCT_SPEC clause exists (decided by the CTO under the owner's delegation, 2026-11-28, Q3). Own AC UNDEFINED until PRODUCT_SPEC text exists. |
| 51 | `BP-LEARNER-ONBOARD-BATCH-001` | line 792, parent `BP-BLUEPRINT-0472-001`, AC `BP-LEARNER-ONBOARD-BATCH-AC-001` | Learner-only batch: at most 1,500 items, a per-item outcome list, validate then commit, idempotent and restartable, creating learners without memberships. AC-001..012 APPLIES (A2 and B agree); AC-013 BLOCKED (Q3). Own AC: feature 96's `BP-BLUEPRINT-0472-AC-001` scenarios do not stand in; the cell is not satisfied until `BP-LEARNER-ONBOARD-BATCH-AC-001` exists in PRODUCT_SPEC (decided by the CTO under the owner's delegation, 2026-11-28, Q2; S:764-765 "a missing paired AC or a register row without a Product clause fail the product-spec self-test"). |
| 55 | `BP-ENROLMENT-BATCH-001` (new; did not reuse row 51's ID) | line 790, parent `BP-ENROLMENT-CREATE-001`, AC `BP-ENROLMENT-BATCH-AC-001` | A bounded enrolment batch of already-onboarded learners into one period and cohort, through `BP-ENROLMENT-CREATE-001` semantics, restartable, at most 1,500 items, and deniable independently of row 51. Classified by A and B: AC-001..004 and AC-006..012 APPLIES (agree); AC-005 APPLIES [`online_only`]; AC-013 BLOCKED (both resolved by sources). Own AC UNDEFINED. The profile's stale "the row has no register row" sentence is removed by the amendment set. |

All three register rows carry `FULL_SCOPE_PROPOSAL_UNAPPROVED`. The profile
used to say "All 614 `FULL_SCOPE_PROPOSAL_UNAPPROVED` rows stay disabled". The
measured count is 617
(`grep -c ",FULL_SCOPE_PROPOSAL_UNAPPROVED," docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`),
and five list A rows carry that profile, not three: rows 48 and 49
(`BP-FEE-POLICY-DRAFT-001`, `BP-FEE-POLICY-PUBLISH-001`) as well as 50, 51 and
55. The profile now says that 617 such rows exist, five are enabled and 612
stay disabled.

## 4. Schedule facts the signature re-affirms (from the R1 record, section 4)

- TRUST-R2 landed on 2026-11-24 (`ADR007_TRUST_R2_RECEIPT.md`, signature date
  2026-11-24), after the recorded 2026-11-16 reversal date. The date did not
  lapse with the calendar; this signature re-affirms it.
- The 2026-11-28 admission condition ("LB-09 sizing shows the set cannot be
  admitted by 2026-11-28 (then narrow, never weaken a gate)") is a standing
  condition that only a signature-bound narrowing may move. This signature
  re-affirms it. It does not claim that the set was admitted by 2026-11-28.

## 5. Exact digests bound by PROFILE-R2 (recomputed 2026-11-28, after the amendment-set rebind)

Every value was recomputed on 2026-11-28. `<set>` is the commit that carries
this section: the rebind commit of the PROFILE-R2 amendment set, a descendant of
`origin/dev` `f968c0a7c5`. For a `<set>` row the command is
`git show <set>:<path> | shasum -a 256`; for an `origin/dev` row it is
`git show origin/dev:<path> | shasum -a 256`. The owner re-runs them at signing,
and any difference means this draft is stale. After the set merges to dev,
every `<set>` row reads `origin/dev`.

| Role | Ref:path | SHA-256 |
| --- | --- | --- |
| Profile, after the amendment set | `<set>:docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md` | `13083608e88536ef6215a465401a6d8e87776095a6f16d914d023b5b87bbf786` |
| PRODUCT_SPEC.md, after the amendment set | `<set>:docs/product/PRODUCT_SPEC.md` | `1fcd65e4d1b8a04827a30799403a3200fddef40e0a05233a8ff6bb41041fe9fb` |
| Register, after the amendment set (row 793 added) | `<set>:docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` | `1eec1122bd5a798ac6aabec2c12f4794ff4bbccf3bbea4ff3b079ca85c54dbc9` |
| BLUEPRINT_RECONCILIATION.json (R4 input; pins rebound, `manifest_id` `41ca583d…7908`) | `<set>:docs/architecture/BLUEPRINT_RECONCILIATION.json` | `7cb012e534150b9593083ea6456b684537abbbea222574c414754809b10bdb03` |
| Reconciliation JSON, regenerated by `reconcile.py` (`--check`: `CHECK OK`) | `<set>:docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json` | `6aa2f801ee942a5af21392896eb05106340aeeaccaddc5e006b05eb5f8dbfd1f` |
| Reconciliation MD, regenerated by `reconcile.py` | `<set>:docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.md` | `09dd280be1470d15cb0b4e17e59b6358d95796815347f5eb745d904ff0c887e7` |
| Reconciliation tool (register-derived groups, stale-label check) | `<set>:docs/product/release-profiles/k14-tools/reconcile.py` | `c04033919a2082a880283752c4c8f1398844a8a98b13af244914ca81753c1382` |
| Release catalogue entries (pre-principal acceptance added) | `<set>:backend/src/release-catalogue/release-catalogue.entries.ts` | `0c4c5361a11a725691be85233dc093dd1590158f38c9197a176e480100c4cbbd` |
| First review record (unchanged) | `origin/dev:docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT.json` | `af5dec61dff0bc9e6607c0db0b6543d149787d367e095c46d86d855d8613ea1d` |
| K14 review record (unchanged) | `origin/dev:docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT_K14.json` | `35f7a939f48217e68a2187b5659636a13e2eab70c68707aae92e3fea6723ec45` |
| Rebind delta review | `origin/dev:docs/audit/REBIND_DELTA_REVIEW_20261125.md` | `367a72e1c511ae5fc13bf29c3b5601eb546cbe8b019219d424ef7e6944963838` |
| PROFILE-R2 delta review (R3 to `da27cf79…`, R4 to `79a75083…`) | `origin/dev:docs/product/receipts/profile-r1/PROFILE_R2_DELTA_REVIEW_20261128.md` | `0585960ddb6f9e0619dd0ec853f923e0df4749f1dd3a98cf5a738bbac78198a4` |
| Blind classifier A (rows 46, 9, 55) | `origin/dev:docs/audit/RECLASS_A_20261125.md` | `5875f8a2fe4fcc9993e529ae4c8e7c3864f7113c90d25685164c5ca89d6be932` |
| Blind classifier A2 (rows 50, 51) | `origin/dev:docs/audit/RECLASS_A2_20261125.md` | `c3c4544d434ef436291dd6e56475b2736d16f21754134f54b99ff514e01b8d14` |
| Blind classifier B (rows 46, 9, 55, 50, 51) | `origin/dev:docs/audit/RECLASS_B_20261125.md` | `9bc187d9a951888646c8d6355a722be79b7938e3c18ed217294bf15b4816b163` |
| Comparison, resolutions and the Q1-Q3 decisions | `origin/dev:docs/audit/RECLASS_COMPARISON_20261128.md` | `0681bb478f33cce0129769f6484cc2bc6d47a0da49d069cfbdd6a6a0f6ab0e97` |
| ADR-007, TRUST-R4 (source of the pre-principal response requirement; not edited) | `origin/dev:docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md` | `004d69fb2fc01521e5abf1f35a575a68c4402debf1e877e936eea6e57f2f3d77` |
| Feature 24 (rows 16 and 17, owner-only cells; items 11 and 12) | `origin/dev:features/feature-24-locale-policy.md` | `d7652594c8ebb593c0e3b26dfb8e5cd8ebcf187a303ef3c6d62e0e2d8b171d73` |
| Feature 96 (source of the rows 50, 51 and 55 clauses; does not stand in, Q2) | `origin/dev:features/feature-96-workflow-identity-enrolment.md` | `774cdf6e72be9b1112979b046541f985ca6db6c8c68a1c9481c49a4dd7c46f29` |
| K14 owner decisions (O-1..O-16) | `origin/dev:docs/product/owner-decisions/OWNER_DECISIONS_2026-11-07-K14.md` | `1ecdcccf29680ab1c3ffb75d3246e63030134849b7424ecf9b8b34ac7b288aeb` |
| R1 erratum (disclosures the signing request must show; LB-06 delegated decision 2) | `origin/dev:docs/product/receipts/profile-r1/ERRATA-2026-11-25.md` | `9a92d647c56db6b58c59a22a740462d48cdb02d5734a6422e7c2ed80d57debae` |
| R1 receipt | `origin/dev:docs/product/receipts/PROFILE-R1-FIRST_SCHOOL_PORTAL_V1.md` | `438f23669b3d959c6dbbe9bb381f1b7f0a62dc64cf0b0a11e57a7c8dc05e70e1` |
| R1 acknowledgement | `origin/dev:docs/product/receipts/profile-r1/ACKNOWLEDGEMENT.md` | `9e068c3d5914753abbca2af9eb5f19af5015db887b9f5361bb85d2662fed6368` |

The values this table bound before the amendment set (profile `356a3f2f…`,
spec `24f25601…`, register `da27cf79…`, R4 `79a75083…`, reconciliation JSON
`ed5292d6…` and MD `20578947…`, tool `59ebb814…`) are no longer bound. The
independent delta reviews reviewed R1 to R4 up to those old values only; the
changes since are listed for the next independent reviewer in
`docs/evidence/profile-r2-amendment-set-20261128.md`.

R2 no longer states that the files implement R1 exactly except for the section
3 amendment: the amendment set also changes rows 9, 50, 51 and 55 of the
profile, adds four PRODUCT_SPEC clauses with their acceptance text and appends
one register row. Each change is in the brief above.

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

1. (Done 2026-11-28.) The two earlier deltas have an independent review:
   `docs/product/receipts/profile-r1/PROFILE_R2_DELTA_REVIEW_20261128.md`
   (R3 `84aafa96…` → `da27cf79…`: VERDICT_AFFECTED for rows 50 and 51 by
   construction; R4 `35b9d7a6…` → `79a75083…`: NO_VERDICT_AFFECTED).
2. (Done.) The PROFILE-R2 packet is on dev (`origin/dev` `f968c0a7c5` holds the
   comparison, A, A2, B and this draft).
3. (Done on this set, not yet on dev.) The amendment set has landed: rows 50
   and 51 learner-only, row 55's stale sentence removed, the 614/617 sentence
   fixed to the measured 617 (five enabled, 612 disabled), row 9's actor (Q1)
   with the exact `revoke-all` limit, and PRODUCT_SPEC clauses for
   `BP-ENROLMENT-BATCH-AC-001`, `BP-LEARNER-ONBOARD-AC-001` and
   `BP-LEARNER-ONBOARD-BATCH-AC-001`. `reconcile.py` now reads register
   membership from the register, and `--check` fails on a stale label; on the
   regenerated outputs it prints `CHECK OK`. The 26 row-50/51 cells carry over
   unchanged in value (K14 value, status and reconciled value), and their
   register label is now `PENDING`.
4. Open: the amendment set's own deltas need an independent delta review
   before signature: R1 profile `356a3f2f…` → `13083608…`, R2 PRODUCT_SPEC
   `24f25601…` → `1fcd65e4…`, R3 register `da27cf79…` → `1eec1122…`, R4
   `79a75083…` → `7cb012e5…` (pins only). The brief is
   `docs/evidence/profile-r2-amendment-set-20261128.md`. K14 return condition
   (a) is open again until that review exists.
5. Open: AC-013 for rows 50, 51 and 55 and the three rows' own acceptance cells
   need an independent reclassification against the new clauses. Decision
   Q3's condition (the clause exists) is met; the BLOCKED value stays until a
   classifier records the new value.
6. Open: the owner-only dispositions in items 11 and 12 (rows 16 and 17,
   AC-005 and AC-006).
7. Open: row 55 cannot be enabled while its parent `BP-ENROLMENT-CREATE-001` is
   held at `REJECT`.
8. Open, outside this set's write lanes: the register digest is also pinned in
   `backend/src/common/full-platform-coverage-register.fixture.ts` (still
   `da27cf79…`, and its `BP-RELEASE` family lacks
   `BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001`) and in
   `apps/portal/src/pages/platform/coverage-census/CoverageCensusPage.test.tsx`
   (`registerDigest: "da27cf79"`). Both need a governed change in their own
   lanes.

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
