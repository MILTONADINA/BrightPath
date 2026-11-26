# PROFILE-R1 acknowledgement: FIRST_SCHOOL_PORTAL_V1 (receipt form OWNER-DOC-001-Q2)

Status: SIGNED. Signer: Milton Adina (accountable product owner). Signature: the SSH-signed (GitHub Verified) commit that sets this line, made by the CTO agent on the owner's chat instruction of 2026-11-25 18:50 CST ("Yes, sign for me", answering a request that quoted the receipt digests). The section-9 rulings and the other delegated entries are delegated advisor decisions (2026-11-20 and 2026-11-25 delegations), not an owner review of the text.

Form (`docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, OWNER-DOC-001-Q2): "an owner-authored commit that GitHub shows as Verified ... adding one receipt file per receipt group plus an acknowledgement file that states the SHA-256 of the profile, PRODUCT_SPEC.md, the register, each independent review record and the reconciliation table." Receipt names per J-C02: R1 = PROFILE-R1, R2 = PROFILE-R2.

Digests computed with `shasum -a 256` on the current tree (parent commit `0bacb7119ad9f78d0663aef37c6feb0cd61af35d`, branch `docs/profile-r1-receipt-20261120`).

## 1. What R1 binds: PRE-rebind digests

PROFILE-R1 binds the pre-rebind profile, spec and register, the two independent review records, the reconciliation table and the amendment patch. The governed rebind executes after R1 and applies the amendment patch. OWNER-DOC-001-Q2: "R1 binds the pre-rebind spec and register digests and the review records".

| File | Role | SHA-256 |
| --- | --- | --- |
| `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md` | Profile (pre-rebind base; the amendment patch below is not yet applied) | `44ff67b6052f056ad9b160efc992383554912b79c7911347ba78057ef88cb2b2` |
| `docs/product/PRODUCT_SPEC.md` | PRODUCT_SPEC.md (pre-rebind) | `04193ec098f1e8f5c3773596fa8ed0f18870873adf18d07e7d00dbce00b2a5c9` |
| `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` | Requirement register (pre-rebind) | `5d5cc38b321122a88fe48114a43cd90746714522386263fa872e7c3e145185d3` |
| `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT.json` | Independent review record 1 (first record) | `af5dec61dff0bc9e6607c0db0b6543d149787d367e095c46d86d855d8613ea1d` |
| `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT_K14.json` | Independent review record 2 (K14 blind record) | `35f7a939f48217e68a2187b5659636a13e2eab70c68707aae92e3fea6723ec45` |
| `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json` | Reconciliation table | `bce8c6d57b746b00a2f6818539e609c8cbb576774957ec28e39b4e724793d104` |
| `docs/product/pending-bound-edits/FIRST_SCHOOL_PORTAL_V1_AMENDMENT_2026-11-25.patch` | Amendment patch (applied by the governed rebind after R1) | `9324b4650bc6e2d81e13df0cbe5076ba38b7fda86223436869c35d3fac1e9e2e` |
| `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md` | Owner decision record (binds the LB-06-ACCOUNT-STATUS acceptance) | `3b2d97ff89d3b38acb46936ad92ddf0fdeb22eb6e7317b5c285c2ca6faaf9b95` |
| `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.K14-EXTRACT.md` | Decision extract quoted by the RG files (E) | `9e2b0a75345ba516d0f2fda6485ceebc72b207c862d2e044edf6e260c12851bb` |

## 2. LB-06-ACCOUNT-STATUS acceptance

BP-ACCOUNT-STATUS-001 stays disabled in release 1 and the residual risk (a still-valid provider credential for a person who has left) is accepted, per LB-06-ACCOUNT-STATUS in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md` (SHA-256 `3b2d97ff89d3b38acb46936ad92ddf0fdeb22eb6e7317b5c285c2ca6faaf9b95`), with that record's conditions (1)-(3) and its reversal conditions.

## 3. What R2 will bind

PROFILE-R2, after the governed rebind, binds the post-rebind digests of the profile, PRODUCT_SPEC.md and the register, and states that they implement R1 exactly (OWNER-DOC-001-Q2: "R2, after the governed rebind, binds the post-rebind spec and register digests and states that they implement R1 exactly"). No post-rebind digest is entered here.

## 4. Receipt group files (one per group)

| Receipt group | File | Covered cells (both records agree) | NOT COVERED (records disagree) | SHA-256 |
| --- | --- | --- | --- | --- |
| RG-A1 | `docs/product/receipts/profile-r1/RG-A1.md` | 2 | 2 | `40326c7312f0085aa6fb29427f8116f4623264842e694fa0ec7fcf6c59529ea8` |
| RG-A2 | `docs/product/receipts/profile-r1/RG-A2.md` | 0 | 4 | `43dfff7586359ee1ad7f669d1ca541c78880bff732d9319d92971efc9707a987` |
| RG-C1 | `docs/product/receipts/profile-r1/RG-C1.md` | 0 | 5 | `9d913928a2909e5e10268c773a535c821ad08b3f695577f9a0c15353d5987da8` |
| RG-C2 | `docs/product/receipts/profile-r1/RG-C2.md` | 0 | 8 | `ddb16d9198750fe5991abf24bb4e80fa83afea539a167eefda00da876ef4761b` |
| RG-C3 | `docs/product/receipts/profile-r1/RG-C3.md` | 0 | 18 | `cbc4f2df35f92e92492c2d71ecdff8b5002e9359e71d0af678b19f15696d0d67` |
| RG-C4 | `docs/product/receipts/profile-r1/RG-C4.md` | 0 | 16 | `9fd334dc1c8aed824df1e8058803afa605cc04774107b7be05e50397d7ce0fbc` |
| RG-C5 | `docs/product/receipts/profile-r1/RG-C5.md` | 0 | 8 | `676f2696931bbff14b9fc597fa82f78b67a94a97a891221f80cb40349cf23a81` |
| RG-C6 | `docs/product/receipts/profile-r1/RG-C6.md` | 24 | 15 | `367e4ab1a3182cad3a2a362c7e7a29e1885a985477463185df744eb1fd45bc02` |
| RG-C7 | `docs/product/receipts/profile-r1/RG-C7.md` | 0 | 7 | `26b61e2a447617d7e0525b65170aeb2c3cef125bef8d2f47e31a80eac07b38ec` |
| RG-B1 | `docs/product/receipts/profile-r1/RG-B1.md` | 0 | 1 | `0d35ad90bf13aa740a3be676511e01e166ee2babc8255ab233d9cedfc943b06c` |

Every group takes effect only after TRUST-R2 (landed 2026-11-24, `docs/product/owner-decisions/ADR007_TRUST_R2_RECEIPT.md`). RG-C6 also takes effect only when the LB-34 Bearer-denial test passes on `dev` and section 2 of the PROFILE-R1 receipt admits no native-Bearer operation. RG-C8 is not issued (files and exports stay disabled). The privacy-rights cells AC-008 and AC-009 are outside R1 (J-C21).

## 5. Limits

This acknowledgement records digests and the receipt form. It does not enable an operation, settle a register cell before the owner's Verified commit, or replace an ADR-007 manifest or key signature; it is re-issued under the ADR-007 key registry once that exists (OWNER-DOC-001-Q2).
