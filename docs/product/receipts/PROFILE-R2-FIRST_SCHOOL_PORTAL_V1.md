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
Updated: 2026-11-29 by classifier A: section 8 reflects the independent
amendment delta review and this lane's A3 proposals. No bound input, digest,
canonical applicability value or owner decision was changed.
Updated: 2026-11-29 by the A3/B3 comparison worker: the second blind record
and nineteen-cell comparison are present; sixteen agree and three exclusion
questions remain for the owner. Section 8 separates engineering from owner
acts, and the signing checklist collects the unanswered questions. No bound
input, canonical cell, declaredGlobalAc, signed receipt or ADR was changed.

This draft approves nothing, enables nothing and confers no authority. Merging
it is not approval. It supersedes nothing until signed; the earlier worker draft
`docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1-DRAFT.md` stays as
history.

## What the owner would be accepting (plain lines)

1. The draft profile proposes 55 enabled rows, not runtime enablement. Rows 47 to 55 are new since R1's base, and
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
   This is actor/design confirmation, not unconditional implemented acceptance:
   `staff-offboarding.helper.ts:323-325` says "a school-scoped actor cannot end
   sessions another school's surviving grant relies on" and gates revocation
   with `if (globallyDisabled || scope.tenantWide)`. Row 9 stays PARTIAL with
   `scope_gap`; a school-scoped exit is not proof that all sessions ended.
5. It **ratifies the 20 digest entries** that commit `16d540a9ea` bound in
   `ACKNOWLEDGEMENT.md` (section 2). The owner's original "yes" was given to a
   request that quoted only 3 fingerprints, and only one of them is among the 20.
6. It does **not** ratify the LB-06-ACCOUNT-STATUS residual-risk acceptance.
   That is the delegated decision already on record (`ERRATA-2026-11-25.md`,
   delegated decision 2); signing confirms it (section 2, last line).
7. It confirms the CTO's three delegated decisions of 2026-11-28 (Q1 to Q3,
   `RECLASS_COMPARISON_20261128.md` section 2): row 9's actor as in line 4;
   the historical AC-013 BLOCKED values for rows 50 and 51 as for row 55;
   Q2's missing-own-ID condition for row 51. PRODUCT_SPEC:1036-1038 now defines
   all three own ACs; existence meets the absence condition, not acceptance.
   A3 and B3 agree on AC-013 APPLIES and own AC DEFINED; the comparison
   carries that agreement, not implemented acceptance or register settlement.
8. It re-affirms two schedule facts from the R1 record:
   - TRUST-R2 landed on 2026-11-24, after the recorded 2026-11-16 reversal date.
   - The 2026-11-28 admission condition is a standing condition that only a
     signature-bound narrowing may move.
9. It binds the post-rebind profile, PRODUCT_SPEC.md, register and
   reconciliation digests in section 5, and the classification records that
   classify rows 46, 9, 50, 51 and 55.
10. It grants no activation, no key and no hosting (section 6).

Additional design disclosures, not implemented acceptance:

- Row 50's learner-only design is not the current implementation:
  PRODUCT_SPEC:1036 says "without creating a membership", but
  `backend/src/learner-onboard/learner-onboard.service.ts:172` calls
  `commitOnboarding` and `learner-onboard-write.helper.ts:95` executes
  `tx.enrolment_memberships.create`. The authorized implementation lane must
  split and verify that behavior; this draft proves no learner-only success.
  The single-entry duplicate-key rule remains an owner interpretation; the
  batch rule in PRODUCT_SPEC:1037 is not a single-entry rule (:1036).
- `BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001` is a separate prerequisite with
  thirteen canonical PENDING global cells (register:793), not an inherited
  TCB verdict. A3/B3 and their comparison supply proposals, not settlement. Catalogue acceptance IDs
  alone do not create admission-contract evidence (independent amendment
  delta review:263-269,475-483); this remains explicit readiness work.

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

| Row | ID | Change from R1's bound bytes | Historical classification (`docs/audit/RECLASS_COMPARISON_20261128.md`); A3 is a new proposal, not settlement |
| --- | --- | --- | --- |
| 9 | `BP-SESSION-REVOKE-001` | row text names the Q1 actor (school or tenant administrator inside their own tenant, at staff exit; operator only through its own governed operation) and states that the bare `revoke-all` takes no reason and writes no audit row of its own; AC `BP-BLUEPRINT-0154-R01-AC-001` widened in PRODUCT_SPEC (security-actor clause) | AC PARTIAL [`online_only`, `absence_test`, `scope_gap`]; `actor_gap` closed by decision Q1; row ACCEPT_WITH_CHANGES |
| 46 | `BP-OPS-SIGNAL-001` | none in row text; AC `BP-BLUEPRINT-0189-R01-AC-001` widened in PRODUCT_SPEC | AC MISFIT [`scope_gap`, `online_only`, `absence_test`]; row ACCEPT_WITH_CHANGES |
| 50 | `BP-LEARNER-ONBOARD-001` | register row added (line 791); row text now learner-only; PRODUCT_SPEC 7.2.1 clause and `BP-LEARNER-ONBOARD-AC-001` text added | Historical AC-001..012 APPLIES (A2 and B agree), with evidence now learner-only; historical AC-013 BLOCKED (Q3). S:1036 now defines the own AC. A3/B3 AGREE: AC-013 APPLIES / own AC DEFINED; no register settlement or implementation acceptance |
| 51 | `BP-LEARNER-ONBOARD-BATCH-001` | register row added (line 792); row text now learner-only; PRODUCT_SPEC 7.2.1 clause and `BP-LEARNER-ONBOARD-BATCH-AC-001` text added | Historical AC-001..012 APPLIES (A2 and B agree), with evidence now learner-only; historical AC-013 BLOCKED (Q3). S:1037 supplies Q2's own-ID text. A3/B3 AGREE: AC-013 APPLIES / own AC DEFINED; settlement/evidence remain open |
| 55 | `BP-ENROLMENT-BATCH-001` | `UNASSIGNED` → new ID and row text; register row added (line 790); stale "no register row" sentence removed; PRODUCT_SPEC 7.2.1 clause and `BP-ENROLMENT-BATCH-AC-001` text added | Historical 12 cells APPLIES and AC-013 BLOCKED (A and B resolved). S:1038 defines the own AC. A3/B3 AGREE: AC-013 APPLIES / own AC DEFINED; parent REJECT unchanged; no implemented acceptance |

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
| 50 | `BP-LEARNER-ONBOARD-001` | line 791, parent `NONE`, AC `BP-LEARNER-ONBOARD-AC-001` | Learner-only design: S:1036 says "without creating a membership" and defines the exact own AC. A2/B's AC-001..012 applicability remains historical, with learner-only evidence scope. Q3's missing-clause condition is met; A3/B3 agree AC-013 APPLIES and own AC DEFINED. Current membership-producing code is not conformance; duplicate-key policy remains open. |
| 51 | `BP-LEARNER-ONBOARD-BATCH-001` | line 792, parent `BP-BLUEPRINT-0472-001`, AC `BP-LEARNER-ONBOARD-BATCH-AC-001` | Learner-only batch: at most 1,500 items, per-item outcomes, validate then commit, idempotent and restartable. S:1037 defines the own ID: "no membership is created and no file is accepted". This meets Q2's text-existence condition, not acceptance satisfaction; feature 96's parent scenarios do not stand in. A3/B3 agree AC-013 APPLIES and own AC DEFINED; canonical cells remain PENDING. |
| 55 | `BP-ENROLMENT-BATCH-001` (new; did not reuse row 51's ID) | line 790, parent `BP-ENROLMENT-CREATE-001`, AC `BP-ENROLMENT-BATCH-AC-001` | Bounded enrolment batch of already-onboarded learners into one period/cohort through parent semantics, at most 1,500 items, independently deniable from row 51. S:1038 defines its exact own AC: "the batch creates no learner record". A3/B3 agree AC-013 APPLIES / own AC DEFINED; historical values are not rewritten and canonical cells are not settled. Parent REJECT remains (section 8). |

All three register rows carry `FULL_SCOPE_PROPOSAL_UNAPPROVED`. The profile
used to say "All 614 `FULL_SCOPE_PROPOSAL_UNAPPROVED` rows stay disabled". The
measured count was 617 at the amendment and is 618 since register line 794
(`BP-IDENTITY-LOCKOUT-READ-001`, not a profile row) was appended on 2026-12-13
(`grep -c ",FULL_SCOPE_PROPOSAL_UNAPPROVED," docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`),
and five list A rows carry that profile, not three: rows 48 and 49
(`BP-FEE-POLICY-DRAFT-001`, `BP-FEE-POLICY-PUBLISH-001`) as well as 50, 51 and
55. The profile now says that 618 such rows exist, five are enabled and 613
stay disabled; `scripts/profile-register-counts.test.mjs` derives both numbers
from the register (INV-VERIFY-211).

## 4. Schedule facts the signature re-affirms (from the R1 record, section 4)

- TRUST-R2 landed on 2026-11-24 (`ADR007_TRUST_R2_RECEIPT.md`, signature date
  2026-11-24), after the recorded 2026-11-16 reversal date. The date did not
  lapse with the calendar; this signature re-affirms it.
- The 2026-11-28 admission condition ("LB-09 sizing shows the set cannot be
  admitted by 2026-11-28 (then narrow, never weaken a gate)") is a standing
  condition that only a signature-bound narrowing may move. This signature
  re-affirms it. It does not claim that the set was admitted by 2026-11-28.

## 5. Exact digests bound by PROFILE-R2 (recomputed 2026-11-28, after the amendment-set rebind)

Rebound after integrating batch 81 with the 2026-12-21 train. The table below
binds the merged files, including register rows 793 and 794 and the owner's
three settled cells. The register pin and manifest id were checked with
`refresh-register-pin.py`; the two subset reconciliation outputs were regenerated
with `k14-tools/reconcile.py` and checked with `--check`. This is an unsigned
draft pin refresh, not a signature or a disposition of any section 8 item.

Rebound 2026-12-18 after the owner's signed receipt
`docs/product/receipts/OWNER-CELLS-FIRST-SCHOOL-20261218.draft.md` settled three
register cells APPLIES (pin values only; no row, answer or scope edited; not a
signature). Eight bound inputs had changed since 2026-12-11; each pin below now
carries the current bytes:

- `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`: 740c8fa1ac 12-13 added row BP-IDENTITY-LOCKOUT-READ-001; the owner receipt's three cells (line 5 AC-005/AC-006, line 77 AC-005) PENDING -> APPLIES
- `docs/product/PRODUCT_SPEC.md`: 6f22b342ba 12-14 PLATFORM first-binding fence; +1/-1
- `docs/architecture/BLUEPRINT_RECONCILIATION.json`: register and PRODUCT_SPEC.md pin values only (74603b1550, 0a5186dfab and this rebind); +1/-1
- `backend/src/release-catalogue/release-catalogue.entries.ts`: 21 commits 12-11..12-17 (reissue, scheduler, lockout read, onboarding, cohort and academic-year routes, MFA and step-up admission); +992/-26
- reconciliation JSON and MD: regenerated by `reconcile.py` (`--check`: `CHECK OK`); input digests R2-R4 and the three settled cells' `register_current`
- `docs/product/release-profiles/k14-tools/reconcile.py`: the three owner-settled cells stay in the brief's subject (counts unchanged: 346 cells; 72/288/311), fail-closed unless scripts/owner-cells-accept.py verifies the owner-signed ACCEPT
- `features/feature-24-locale-policy.md`: its register-generated applicability table splits row 16 out (no PENDING cell)

Section 8 item 2 is thereby done for row 16 only: row 17's AC-005/AC-006 stay
PENDING. Rebinding the pins does not clear section 8.

Rebound 2026-12-11 by the CTO (pin values only; no row, answer or scope edited;
not a signature). Four bound inputs had changed since 2026-11-28/29; each pin
below and the section 10 answer-sheet pin now carry the current bytes:

- `docs/product/PRODUCT_SPEC.md`: 4 commits 12-08..12-10: security fixes (SEC-006/022/025 residuals, replay reauthorization, route-input validation), the session-freshness clause renumbered to INV-SEC-166, numeric pagination forms; +10/-3 lines
- `docs/architecture/BLUEPRINT_RECONCILIATION.json`: 2 gate fixes 12-09/12-10 refreshed its PRODUCT_SPEC.md pin values only; +1/-1
- `backend/src/release-catalogue/release-catalogue.entries.ts`: 14 commits 11-30..12-10: catalogue entries for row 55 enrolment-batch routes, crash route templates, mounted release controls and provisioning step-up, generated-output re-pins; +1151/-11 lines
- `docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md`: 1 commit 11-30: records the owner answer to signing question 27 (provenance, not a signature); +4/-2

Rebinding the pins does not clear section 8: this receipt stays not ready for
signature until every section 8 item is done.

Rebound again 2026-12-17 by an agent (pin values, the `manifest_id` label and
the register row label in the table below; no row, answer, scope, status or
section 8 item edited; not a signature), against batch 79 head
`c3de3d9e88`. Four bound inputs had changed since the 2026-12-11 rebind, and the
two reconciliation outputs were regenerated by `reconcile.py` (the committed
outputs gave `CHECK DRIFT` before regeneration; after it, `CHECK OK`):

- `docs/product/PRODUCT_SPEC.md`: 1 commit 12-14 (`6f22b342ba`): the
  `BP-GRANT-ISSUE-AC-001` text adds that PLATFORM issuance, bootstrap and
  release-owner issuance lock the target profile through commit and refuse a
  first tenant binding that won the lock (`INV-AUTHZ-174`, SEC-124); +1/-1.
- `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`: 1 commit 12-13
  (`740c8fa1ac`): appends line 794, `BP-IDENTITY-LOCKOUT-READ-001`
  (`FULL_SCOPE_PROPOSAL_UNAPPROVED`, every global cell `PENDING`). It is not a
  FIRST_SCHOOL_PORTAL_V1 row. Lines 5, 6 and 790-793 cited here are unchanged.
  The register now holds 618 `FULL_SCOPE_PROPOSAL_UNAPPROVED` rows, so the
  "617 ... 612 stay disabled" sentences in section 3 and in the bound profile
  (lines 62-64) are one short: the true figures are 618 and 613. The profile
  text is not edited by this rebind; correcting it is a governed profile edit
  that changes the profile pin.
- `docs/architecture/BLUEPRINT_RECONCILIATION.json`: 2 commits 12-13/12-15:
  only its PRODUCT_SPEC.md and register pin values changed (proved by comparing
  the two versions with every 64-hex value masked); `manifest_id` is now
  `7de610a0…af30`.
- `backend/src/release-catalogue/release-catalogue.entries.ts`: 20 commits
  12-11..12-17; the loaded catalogue goes from 133 to 157 entries: 24 added, 0
  removed. Added for profile rows: `platform.tenant.activation_offers_read` and
  `platform.tenant.subscription_activate` (row 3), the platform administrator
  invitation (row 10), `auth.bff.setup_complete` (row 11, pre-principal),
  `academic.year.create` (row 15), `learner.onboard.create` (row 50), and MFA
  factors/enrol/replace (row 52). Added outside the profile rows:
  invitation reissue, staff recovery link, lockout read, store alerts, the
  cohort change route and ten scheduler (cron) operations under
  `BP-RELEASE-TCB-001`. Changed: step-up (`auth.bff.web_session_elevate`) and
  MFA challenge/verify move from release-control operations to ordinary
  signed-in user operations scoped to a tenant and school, and each of the
  three may now also serve as the step-up before two more operations (the
  release cohort change and the platform administrator invitation), in
  addition to the six release-control and tenant-provision operations it
  already served; the session status read is now scoped to a tenant and
  school. The added ids, from the loaded catalogue arrays:
  `academic.year.create`, `asset.alert.list`, `auth.bff.setup_complete`,
  `auth.bff.web_session_mfa_enroll`, `auth.bff.web_session_mfa_factors`,
  `auth.bff.web_session_mfa_replace`, `identity.invitation.reissue`,
  `identity.platform_administrator.invitation_issue`,
  `identity.recovery_link.issue`, `learner.onboard.create`,
  `platform.tenant.activation_offers_read`,
  `platform.tenant.subscription_activate`, `release.authority.change_cohort`,
  `scheduler.attendance.notice_dispatch`, `scheduler.audit.integrity`,
  `scheduler.communication.evidence_expiry`, `scheduler.communication.outbox`,
  `scheduler.events.retention`, `scheduler.exports.generate`,
  `scheduler.jobs.drain`, `scheduler.payments.cleanup`,
  `scheduler.principals.exit_fence`, `scheduler.subscriptions.lifecycle`,
  `security.lockouts.read`. Every entry stays disabled
  until a signed manifest admits it; catalogue listing enables nothing.
- Reconciliation JSON and MD: regenerated by `reconcile.py`; only their
  three input-digest lines changed (spec, register, R4). No count, verdict or
  cell changed.

Row-50 disclosure (above, "Additional design disclosures"): at `c3de3d9e88`
`learner-onboard-write.helper.ts:42-44` says the commit "creates no membership,
prerequisite, guardian, payer, file, login or history" and writes a
`learner_onboard_intents` row; the cited `tx.enrolment_memberships.create` is
gone. That is a code statement, not independent verification: section 8 item 4
stays open until the split is verified.

Rebound again 2026-12-18 by an agent (pin values only for the profile and the
two reconciliation outputs; no row, answer, scope, status or section 8 item
edited; not a signature). The profile's section 3 count sentence was corrected
from "617 ... 612 stay disabled" to "618 ... 613 stay disabled" (the register
count since line 794 was appended; +2/-2 bytes of two numbers, no other
change), and section 3 of this receipt restates the corrected numbers.
`scripts/profile-register-counts.test.mjs` (INV-VERIFY-211) now derives both
numbers from the register and list A, so the sentences cannot drift again. The
reconciliation outputs were regenerated by `reconcile.py` (before:
`CHECK DRIFT`; after: `CHECK OK`); only their profile-digest line changed.

Row-50 independent check (2026-12-18, section 8 item 4, engineering part):
`backend/src/learner-onboard/learner-onboard-no-membership.independent.spec.ts`
answers every model of `backend/prisma/schema.prisma` through a recording
transaction, derives the membership class from the schema (a `student_id` or
`learner_id` column, or a member/enrol model name) and proves that a row-50
commit writes `students` and `learner_onboard_intents` only, with no raw write
SQL, and that a row-51 learner-only batch item writes `students` only. A
membership create, a raw membership INSERT and an enrolment create in the batch
item each fail it (mutation proofs). This verifies absent membership effects;
it does not settle the owner decisions item 4 names, and the row-51 batch item
still writes `date_of_birth` and `gender` when supplied
(`learner-only-item-helper.ts`), which answer-sheet question 27 restricts until
an LB-08 matrix is supplied. Item 4 stays listed.

Item 1 traceability (2026-12-18): the per-ID/profile traceability of the six
row-50/51/55 classifications and the thirteen new-control cells, with each
live register cell and every list A row's catalogue operations, is generated at
`docs/product/receipts/PROFILE-R2-PER-ID-TRACEABILITY.md` by
`scripts/profile-r2-per-id-traceability.mjs` (`--check`: `CHECK OK`;
INV-VERIFY-212). All sixteen register cells it covers are `PENDING`; no cell was
changed. Traceability is not the owner's D1-D3 decisions or the durable receipts
item 1 also requires, so item 1 stays listed.

Every value was recomputed on 2026-11-28. `<set>` is the commit that carries
this section: the rebind commit of the PROFILE-R2 amendment set, a descendant of
`origin/dev` `f968c0a7c5`. For a `<set>` row the command is
`git show <set>:<path> | shasum -a 256`; for an `origin/dev` row it is
`git show origin/dev:<path> | shasum -a 256`. The owner re-runs them at signing,
and any difference means this draft is stale. After the set merges to dev,
every `<set>` row reads `origin/dev`. The answer sheet is additionally bound in section 10.

| Role | Ref:path | SHA-256 |
| --- | --- | --- |
| Profile, after the amendment set | `<set>:docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md` | `7f52ded3a1e1d53687f4cdbc18d35eda21b3d7628ea6c7ed6090c49adff6d65e` |
| PRODUCT_SPEC.md, after the amendment set | `<set>:docs/product/PRODUCT_SPEC.md` | `a25d4b1dab97a127ae98832741ccdb1a1a1de56e40a19b3b8f9215147604f935` |
| Register, after the amendment set (row 793 added; row 794 added 2026-12-13, see the 2026-12-17 rebind) | `<set>:docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` | `daf290e3affc43b2b18f0f15dafa224fc3aa521bd82a171b030510176a36a6d2` |
| BLUEPRINT_RECONCILIATION.json (R4 input; pins rebound, `manifest_id` `e0617f29…121e`) | `<set>:docs/architecture/BLUEPRINT_RECONCILIATION.json` | `f05ee70054ba448629ccd60081eba7cbff2cdc72b5d7c0fb68b61963d1f1e657` |
| Reconciliation JSON, regenerated by `reconcile.py` (`--check`: `CHECK OK`) | `<set>:docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json` | `b9d8833df7baa846691a1c94a4e0a257ced0f2b896912f9492a07d883f3d2b6c` |
| Reconciliation MD, regenerated by `reconcile.py` | `<set>:docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.md` | `7ffb9b6821b5a3e47466740bfcaf16ee3a6598b05ef365aab429943d5345aed7` |
| Reconciliation tool (register-derived groups, stale-label check) | `<set>:docs/product/release-profiles/k14-tools/reconcile.py` | `20dd66de0f209954c93caf28876c36561c98998573aeb6d35e003666a960ca66` |
| Release catalogue entries (pre-principal acceptance added) | `<set>:backend/src/release-catalogue/release-catalogue.entries.ts` | `3872e728cff1dfa4d7e46c4dd91a03282100a388d1c83d41691fc4e8c8b03c56` |
| First review record (unchanged) | `origin/dev:docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT.json` | `af5dec61dff0bc9e6607c0db0b6543d149787d367e095c46d86d855d8613ea1d` |
| K14 review record (unchanged) | `origin/dev:docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT_K14.json` | `35f7a939f48217e68a2187b5659636a13e2eab70c68707aae92e3fea6723ec45` |
| Rebind delta review | `origin/dev:docs/audit/REBIND_DELTA_REVIEW_20261125.md` | `367a72e1c511ae5fc13bf29c3b5601eb546cbe8b019219d424ef7e6944963838` |
| PROFILE-R2 delta review (R3 to `da27cf79…`, R4 to `79a75083…`) | `origin/dev:docs/product/receipts/profile-r1/PROFILE_R2_DELTA_REVIEW_20261128.md` | `0585960ddb6f9e0619dd0ec853f923e0df4749f1dd3a98cf5a738bbac78198a4` |
| Blind classifier A (rows 46, 9, 55) | `origin/dev:docs/audit/RECLASS_A_20261125.md` | `5875f8a2fe4fcc9993e529ae4c8e7c3864f7113c90d25685164c5ca89d6be932` |
| Blind classifier A2 (rows 50, 51) | `origin/dev:docs/audit/RECLASS_A2_20261125.md` | `c3c4544d434ef436291dd6e56475b2736d16f21754134f54b99ff514e01b8d14` |
| Blind classifier B (rows 46, 9, 55, 50, 51) | `origin/dev:docs/audit/RECLASS_B_20261125.md` | `9bc187d9a951888646c8d6355a722be79b7938e3c18ed217294bf15b4816b163` |
| Comparison, resolutions and the Q1-Q3 decisions | `origin/dev:docs/audit/RECLASS_COMPARISON_20261128.md` | `0681bb478f33cce0129769f6484cc2bc6d47a0da49d069cfbdd6a6a0f6ab0e97` |
| ADR-007, TRUST-R4 (source of the pre-principal response requirement; not edited) | `origin/dev:docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md` | `004d69fb2fc01521e5abf1f35a575a68c4402debf1e877e936eea6e57f2f3d77` |
| Feature 24 (rows 16 and 17, owner-only cells; items 11 and 12) | `origin/dev:features/feature-24-locale-policy.md` | `3ae88d831f257f8907957317f59100e7fd4a222776efe365366bca8fb402bc1d` |
| Feature 96 (source of the rows 50, 51 and 55 clauses; does not stand in, Q2) | `origin/dev:features/feature-96-workflow-identity-enrolment.md` | `774cdf6e72be9b1112979b046541f985ca6db6c8c68a1c9481c49a4dd7c46f29` |
| K14 owner decisions (O-1..O-16) | `origin/dev:docs/product/owner-decisions/OWNER_DECISIONS_2026-11-07-K14.md` | `1ecdcccf29680ab1c3ffb75d3246e63030134849b7424ecf9b8b34ac7b288aeb` |
| R1 erratum (disclosures the signing request must show; LB-06 delegated decision 2) | `origin/dev:docs/product/receipts/profile-r1/ERRATA-2026-11-25.md` | `9a92d647c56db6b58c59a22a740462d48cdb02d5734a6422e7c2ed80d57debae` |
| R1 receipt | `origin/dev:docs/product/receipts/PROFILE-R1-FIRST_SCHOOL_PORTAL_V1.md` | `438f23669b3d959c6dbbe9bb381f1b7f0a62dc64cf0b0a11e57a7c8dc05e70e1` |
| R1 acknowledgement | `origin/dev:docs/product/receipts/profile-r1/ACKNOWLEDGEMENT.md` | `9e068c3d5914753abbca2af9eb5f19af5015db887b9f5361bb85d2662fed6368` |

The values this table bound before the amendment set (profile `356a3f2f…`,
spec `24f25601…`, register `da27cf79…`, R4 `79a75083…`, reconciliation JSON
`ed5292d6…` and MD `20578947…`, tool `59ebb814…`) are no longer bound. The
earlier delta reviews covered R1 to R4 only up to those old values. The
subsequent independent amendment delta review now covers the amendment and
follow-ups (scope :5-12) at
`docs/product/receipts/profile-r1/PROFILE_R2_AMENDMENT_DELTA_REVIEW_20261128.md`.
Its Closing answer (:598-609) retains classification, prerequisite,
implementation-evidence and owner obligations; it is not signature readiness.
The change inventory remains in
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
51 and 55. The recommended answers and signature limits in section 10 also apply.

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

Existing local documents: the earlier delta review, amendment delta review,
amended clauses, pin-carrier follow-ups and both blind records are present.
`docs/audit/RECLASS_COMPARISON_20261129.md` compares all nineteen cells:
sixteen agreements are retained without reclassification; three control
exclusions remain owner questions (AC-006, AC-008, AC-009). This is local
documentation completion, not completion of the engineering or owner work.
The following list is exactly the work still open; no item is marked done.

1. Engineering/review, then competent owner receipt: bind the six agreed
   row-50/51/55 classifications and all thirteen new-control cells into explicit
   per-ID/profile traceability. The owner resolves comparison D1-D3; engineering
   records the resulting durable receipts under governed review. The new
   control is outside the historical K14 tool subject (delta review:293-298).
   Neither CHECK OK nor parent TCB evidence settles it. O-9 requires the second
   classification before exclusion, not automatic exclusion after comparison.
2. Evidence and durable receipts: the owner answered APPLIES to all four of
   signing questions 1-4 (rows 16 and 17, AC-005 and AC-006), recorded as
   provenance, not a signature, in the answer sheet. What remains is
   engineering's AC-005 and AC-006 evidence for each row and the competent
   durable receipts. Canonical PENDING is not edited and remains blocking until
   those receipts exist; LB-07 school policy is separate.
3. Engineering/review: the existing-learner prerequisite and the status set
   (K14-F17) are decided as platform defaults (answer sheet questions 14 and
   15; CTO under the owner's delegation). Remaining: build the one versioned
   default (policy version 1) used by single enrolment, batch enrolment and
   promotion; resolve the admissions-only AC 0470-R04 conflict by keeping both
   routes; and independently reclassify BP-ENROLMENT-CREATE-001's REJECT.
   Register:790 and S:1038 retain that dependency. Row 55 cannot be enabled
   with its parent rejected. A question about receipt order does not waive this
   prerequisite.
4. Engineering, not owner signature: split and verify the row-50 learner-only
   implementation (S:1036 versus the service:172/write helper:95 cited in delta
   finding F2), check the sibling batch path against S:1037, and prove absent
   membership/file/guardian/payer/login/history effects. Owner first decides
   the single-entry duplicate rule and resolves the data-class wording. The
   code attempt stopped on three further items, now answer-sheet questions 25
   (the enrolment date of a learner with no enrolment), 26 (the durable replay
   record without a membership) and 27 (OWNER-ONLY: date of birth and sex under
   the LB-08 matrix, which is not supplied); the duplicate number is question 12.
5. Engineering, not Q1 confirmation: verify the actual row-9 staff-exit scope,
   reason and audit behavior, including surviving sibling-school grants and
   the globallyDisabled/tenantWide limit (delta F4:515-523). The row stays
   PARTIAL/scope_gap; unconditional session termination is not claimed.
6. Engineering/review: complete BP-RECON-001's added requirement/AC review,
   independently reviewed admission-contract tuples and exact-artifact
   response/key/mutation evidence for the new control. Catalogue acceptance_ids
   alone are not admission bindings (delta:399-412, F1/F6). Retain refusal until
   the control and dependent evidence are satisfied; decide G-3/G-4 evidence
   allocation without blanket inheritance or an agent-invented NONE effect.
7. Owner and competent authorities. Answer state of the 27 signing questions:
   1-4 answered by the owner (provenance); 14, 15 and 17 decided as platform
   defaults; 5-13, 16 and 18-26 carry recommended answers awaiting the owner's
   signature; 27 (date of birth and sex at learner-only onboarding) was
   answered by the owner on 2026-11-30 (provenance in the answer sheet):
   collected only once a supplied LB-08 matrix requires them, under the consent
   and lawful basis it names, and not collected until then. No question is
   unanswered. Recording it changed the answer sheet's bytes, so its section 10
   binding must be recomputed (item 7's rebind) before signature. Engineering
   then performs any authorized source edits, rebind, independent delta review
   and reconciliation refresh. A changed bound input requires new section 5
   digests and CHECK OK, not a signature over stale bytes.
8. Engineering/reviewer and owner: carry the exact reviewed packet through
   canonical integration, verify section 5 at signing, show the R1 erratum,
   record ratification/confirmation choices and obtain the owner's own signed
   commit. No merge, production approval or owner act was performed here.

Section 5's bound inputs are unchanged by this docs-only comparison/receipt
update; its 23 digest entries are checked in the companion evidence note
`docs/evidence/r2-compare-ab3-20261129.md`. No regeneration or rebind is required
for unchanged inputs. Historical reconciliation values remain historical;
this packet does not hand-edit canonical lifecycle state.

## For the owner, at signing

Questions follow; recommendations and signature limits are in section 10. References: P =
`docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md`; S =
`docs/product/PRODUCT_SPEC.md`; R = `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`;
A/B = `docs/audit/RECLASS_A3_20261129.md` / `RECLASS_B3_20261129.md`;
D = `docs/product/receipts/profile-r1/PROFILE_R2_AMENDMENT_DELTA_REVIEW_20261128.md`;
K = `docs/product/owner-decisions/OWNER_DECISIONS_2026-11-07-K14.md`;
OD = `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`;
M = `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.md`;
F96 = `features/feature-96-workflow-identity-enrolment.md`.
K14 JSON = `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT_K14.json`;
K14 review MD = the same path with `.md` instead of `.json`; feature 24 =
`features/feature-24-locale-policy.md`.
An alternative lacking a deciding sentence is explicitly an owner proposal,
not existing authority. Deferral keeps the affected cell/evidence blocked.

1. Row 16 BP-ACADEMIC-LEVEL-001 AC-005: APPLIES with online degraded/durability evidence (S:800; K14 JSON:1853-1857; item 11's two-record rationale), or keep PENDING (R:5; feature 24:350 owner-only rule)? No N/A without a reasoned receipt (S:758-762).
2. Row 16 BP-ACADEMIC-LEVEL-001 AC-006: APPLIES with school-calendar/effective-date evidence (S:801; K14 JSON:1859-1863; item 11's rationale), or keep PENDING (R:5; feature 24:350)? No present N/A receipt.
3. Row 17 BP-ACADEMIC-SUBJECT-001 AC-005: APPLIES with online degraded/durability evidence (S:800; K14 JSON:1945-1949; item 12), or keep PENDING (R:6; feature 24:350)? No present N/A receipt.
4. Row 17 BP-ACADEMIC-SUBJECT-001 AC-006: APPLIES with school-local effective-date evidence (S:801; K14 JSON:1951-1955; item 12), or keep PENDING (R:6; feature 24:350)? No present N/A receipt.
5. New control AC-006 (D1): APPLIES with vacuous date/money subcases (A:89; S:801), or N/A by a criterion-specific receipt with approver/reason/evidence (B:88; S:583-587,758-762)? The sources do not decide; interim PENDING_OWNER blocks, canonical PENDING unchanged.
6. New control AC-008 (D2): APPLIES with accessible response-consumption evidence (A:91; P:294; S:803), or a reasoned N/A receipt binding the changed-flow screens to dependents (B:90; S:768-769,758-762)? The sources do not decide allocation; APPLIES is retained restrictively, no exclusion issued.
7. New control AC-009 (D3): APPLIES with enabled-fixture response invariance/consumption evidence (A:92; P:287-290; S:804), or reasoned N/A with dependent locale bindings (B:91; S:583-587,758-762)? English-only is not itself an exclusion; APPLIES is retained restrictively pending the owner's answer.
8. New control AC-003 scope: require independent cross-account/scope attack proofs in addition to answer-content absence (A:86; S:798), or propose absence-only scope with an explicit approved allocation of remaining attack proofs (B:85; S:583-587)? The latter has no deciding source sentence; no reduction is made here.
9. New control AC-004 allocation: separate explicit control replay/concurrency evidence, possibly reusing source-bound dependent proofs (A:87; S:799,808), or dependent-route-carried evidence under explicit per-control bindings (B:86)? No blanket inheritance is valid (S:808); engineering must review actual effect cardinality, not treat B's proposed NONE as an owner fact.
10. Should the profile explicitly name BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 among referenced prerequisites (B:95; P:200-202), or retain the umbrella text with a separate exact per-ID/profile receipt (S:808; R:793)? P lists TCB but not this child. Neither choice permits parent acceptance alone (S:589-591).
11. May row 55's applicability receipt be recorded before parent REJECT is repaired, expressly withholding satisfaction/enablement, or must its receipt await that repair (B:52; R:790; S:1038; M:49,256)? No source decides receipt order; both candidates must retain the rejected-parent activation block.
12. Single-entry duplicate key and behavior: use the school learner number with reject/conflict or reuse/reconcile under a newly approved rule (batch precedent only: S:1037; F96:116; OD:713), or specify a different stable school-scoped key and rule through a governed amendment? S:1036 decides neither key nor repeated-number behavior (A:68-73; B:66; D:170-176,525-529). Name-only merging is not a candidate under the batch precedent. Deferral leaves single-entry duplicate acceptance unresolved.
13. P:255 learner data class: confirm it describes the learner plus a later membership, not onboarding payload (P:137; S:1036; B:67), or amend the data-class line to separate learner and membership fields? P:255 currently combines period/cohort/enrolment status. No source decides its intended meaning; neither candidate authorizes membership during onboarding.
14. Authorized prerequisite for existing learners: confirm that a same-school onboarded learner without membership qualifies under an explicit permitted-status policy (P:142; S:1036-1038; OD:713), or require a governed narrower prerequisite/amendment while keeping row 55 blocked (S:1035; P:321-331; B:68; M:49,256)? Resolve AC 0470-R04 with independent review, not by silently deleting admissions transitions (S:10316).
15. K14-F17 status set: which exact school learner statuses permit membership in which target-period states, including withdrawal/re-enrolment? Candidate is an enumerated, school-approved versioned allowlist (OD:713; F96:109; K14 review MD:57,71), or no existing-roster path until that policy is supplied (S:1035; M:256; LB-07-SCHOOL-POLICY.md:6,12-15,54-57). No literal status list is defined by these sources; none is invented here.
16. F96 FR-005 supersession outcomes: reuse the five ordinary item states for reasoned superseding entries (`committed`, `rejected`, `conflicted`, `indeterminate`, `skipped_duplicate`: F96:154; S:1037), or define a separate closed supersession outcome set by governed amendment? F96:57,432 requires append-only reasoned supersession and visible originals but enumerates no separate set. The candidates are policy proposals, not source-decided values; history is never rewritten and mistaken enrolment remains withdraw then re-enrol (F96:57).
17. Entitlement dates: carry forward agreement end 2027-04-30 / entitlement expiry 2027-06-30 with the stated S3-later-than-2027-02-05 shift (OD:331), or invoke the documented calendar/counsel/observation reversal and record recomputed dates (OD:335)? This is confirmation of an existing decision, not an arbitrary new expiry choice. Restrict/lift remains the chosen launch lever (K:15; OD:331-335). Do not let a 402 expiry become the exit mechanism. No first-school entitlement-key/end-date packet was found in this branch's docs/evidence search; no keys or school configuration are inferred. Any later concrete entitlement inputs require owner/operator confirmation in their own governed onboarding packet, not disclosure of credentials here.
18. Confirm the three rows' design amendment: ACCEPT, ACCEPT WITH CHANGES with exact changes, or REJECT (section 3; P:137-142; K:13; S:1036-1038)? These are design choices, not findings that the current implementation conforms (D:498-505).
19. Confirm the comparison's sixteen agreed classifications and restrictive unresolved D1-D3 as the current proposal, or return it for a scoped governed revision (comparison table and D1-D3; K:19; S:751-759,808)? No answer alone settles a canonical cell without its competent durable receipt and evidence.
20. Ratify the twenty digest entries as the historical bytes bound by 16d540a9ea, yes or no (section 2, entries 1-20; R1 ACKNOWLEDGEMENT.md section 2)? Entries 8 and 10 deliberately bind the same record twice. A no answer requires an amended packet, not silent substitution.
21. Confirm the delegated LB-06-ACCOUNT-STATUS NOT RATIFIED decision, yes or no (section 2; profile-r1/ERRATA-2026-11-25.md “Delegated decisions” decision 2)? A no answer is a request for new governed review, not automatic acceptance of the residual risk. The cell remains PENDING.
22. Confirm delegated Q1 (scoped administrator staff-exit actor), Q2 (own acceptance must exist) and Q3 (missing-clause block), separately yes or no (RECLASS_COMPARISON_20261128.md:258-308)? New clause existence meets only the necessary absence condition (S:1036-1038). Confirmation does not claim unconditional school-scope termination (D:128-133,515-523).
23. Re-affirm the TRUST-R2 timing fact and standing admission/narrowing condition, yes or no for each (section 4; R1 receipt section 4)? Changing scope/date authority requires signature-bound narrowing, never a weaker gate.
24. After the named engineering/review work and exact-byte checks, CONFIRM, CONFIRM WITH CHANGES, or REJECT the rebound design packet (sections 5/6 and owner block)? Confirming grants no activation, key, host, school policy, privacy addendum or production claim. The owner alone supplies name, date and signed commit; an agent never signs.
25. Row 50 BP-LEARNER-ONBOARD-001 enrolment date of a learner with no enrolment: forward migration letting the date be absent until enrolment sets it (invent no date), a sentinel value, or keep creation and enrolment joined (backend/prisma/schema.prisma:6672; S:1036; F96:297; backend/AGENTS.md:21)? A storage choice; it invents no date.
26. Row 50 durable replay record without a membership: a learner-keyed intent record unique by tenant and intent under the existing replay-window and retention configuration (invent no retention period), no replay protection, or the membership as receipt (backend/src/common/api-replay/api-replay-intent-transaction.helper.ts:16; features/feature-22-learner-membership.md:405; S:799; F96:297)? A storage choice; it changes nothing a school or learner may do.
27. Row 50 date of birth and sex at learner-only onboarding (OWNER-ONLY): not collected until the LB-08 matrix is supplied, collected once a supplied matrix requires them under its consent, or kept as the current request does (S:1036; features/feature-04-admissions.md:414; LB-08-LEGAL-PRIVACY.md:113)? The restrictive default stands: not collected; no matrix is supplied.

A later signature accepts only the answer sheet's recommended answers as written
at the section 10 digest, including their conditions, and nothing else. The exact
sets are: recommended answers 5-13, 16 and 18-26 (19); owner answers recorded as
provenance, not a signature: 1-4 (APPLIES); platform defaults decided under the
owner's delegation: 14, 15 and 17; and 27, where the restrictive default stands
(date of birth and sex are not collected at learner-only onboarding) until the
owner records a value in the durable record. Question 27 is the one OWNER-ONLY
question still open; K14 O-1..O-16 are not reopened. Privacy,
hosting, school-policy and key-custody acts retain their separate section 6 gates.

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
| Numbered signing-question answers / durable decision record (questions 1-27) | |
| Question 27 (date of birth and sex at learner-only onboarding; restrictive default stands until the LB-08 matrix) | |
| Platform defaults decided under delegation, questions 14 / 15 / 17 (answer sheet; confirmed or not) | |
| Comparison D1 / D2 / D3 decision receipt references (no inferred N/A) | |
| Decision (CONFIRM / CONFIRM WITH CHANGES / REJECT) | |
| Owner name | |
| Date | |
| Signature | the owner's own signed commit changing the Status line; no agent makes it |

## 10. Recommended answers bound for the owner's review

The numbered answer sheet is
`docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md`.
It preserves all 24 questions above and adds questions 25–27 for row 50: 27
questions in all: 19 recommendations (5–13, 16, 18–26), 4 owner answers recorded
as provenance (1–4), 3 platform defaults decided under delegation (14, 15, 17)
and 1 OWNER-ONLY question still open (27, the restrictive default stands). It is
DRAFT — NOT SIGNED, as is this receipt.

| Bound document | SHA-256 of working-tree bytes, recomputed 2026-11-29 |
| --- | --- |
| `docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md` | `eacd930faa4a3d60cdd508af88e9964d57a4407b20acecf1a982ee16808e2df2` |

Recompute with `shasum -a 256 docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md`.
At signing, this exact digest must match the reviewed committed answer sheet;
any change requires a refreshed digest and review, not acceptance of stale bytes.
Section 5's existing bound inputs have not changed in this answer-sheet update.

The owner's later signature accepts the recommended answers exactly as written
in that sheet, with their conditions and restrictive defaults, and nothing else.
It does not silently answer question 27, authorize any unlisted choice,
settle canonical cells, supply missing evidence, or establish implementation
acceptance or readiness. The owner records the reserved answer to question 27 separately
in the durable numbered record referenced by the owner block. All section 8 work
and exact-byte checks remain prerequisites before this draft is offered to sign.
No signature, activation, key, hosting choice, purchase or device run occurs here.
