# PROFILE-R1 N/A receipt RG-C7: FIRST_SCHOOL_PORTAL_V1

Status: SIGNED. Bound by `ACKNOWLEDGEMENT.md` in this directory, in the owner's GitHub-Verified commit made on the owner's chat instruction of 2026-11-25 18:50 CST ("Yes, sign for me"). Only the covered cells take effect, and only after TRUST-R2 (landed 2026-11-24); NOT COVERED cells keep their register value.

Source key: `E` = `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.K14-EXTRACT.md`; first record = `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT.json` (`receipt_groups[id=RG-C7]`); K14 record = `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT_K14.json`; reconciliation = `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json`.

## Reason

Decided, E:110:

> RG-C7 (7 cells under LB-26 A and the LB-08 interim form pause) and RG-B1 (1 cell) are issued for those branches; RG-C8 is not issued because files and exports stay disabled.

Reason "as proposed" (first record `receipt_groups[id=RG-C7].reason`):

> issued only for the branch the owner chooses under LB-26 and the LB-08 interim question; each cell reason states the branch

## Approver

Milton Adina (accountable product owner). E:110: "reason, approver Milton Adina, evidence, re-open condition".

## Evidence

Membership rule. E:110: Membership is confirmed by the second record and extended to the two controls added under F02 only by the same reasons. A cell is listed as covered only when both independent records place it in this group: the reconciliation `cells[]` has `first_record` and `k14` both equal to `N/A:RG-C7`.

Proposed evidence (first record): "the LB-26 and LB-08 interim answers".

### Covered cells (0; both records agree)

None. No cell is placed in RG-C7 by both records, so this receipt covers no cell now. It is kept so the group named at E:110 has its receipt.

### NOT COVERED (records disagree): stays PENDING (7)

| Cell | Register now | First record | K14 record | Stays |
| --- | --- | --- | --- | --- |
| `BP-CRASH-DIAGNOSTICS-001/AC-006` | PENDING | PENDING | APPLIES | PENDING |
| `BP-CRASH-DIAGNOSTICS-001/AC-008` | PENDING | PENDING | APPLIES | PENDING |
| `BP-CRASH-DIAGNOSTICS-001/AC-009` | PENDING | PENDING | APPLIES | PENDING |
| `BP-LEAD-001/AC-005` | PENDING | PENDING | APPLIES | PENDING |
| `BP-LEAD-001/AC-006` | PENDING | PENDING | APPLIES | PENDING |
| `BP-LEAD-001/AC-008` | PENDING | PENDING | APPLIES | PENDING |
| `BP-LEAD-001/AC-009` | PENDING | PENDING | APPLIES | PENDING |

These are the seven LB-26 option A and LB-08 interim option A cells the first record lists under `conditional_branch_cells`; the first record leaves them PENDING (BLOCKED) and the K14 record proposes APPLIES.

## Re-open condition

Decided, E:112 (quoted clauses): "LB-26 chooses B or C"; "the contact form is kept"; "the second record disputes a group's membership".

Proposed re-open (first record `reopen_if`): "the branch changes".

## Effect

Takes effect only after TRUST-R2. E:116: N/A receipts signed in PROFILE-R1 take effect only once TRUST-R2 has landed. TRUST-R2 landed 2026-11-24 (`docs/product/owner-decisions/ADR007_TRUST_R2_RECEIPT.md`, "Signature date: 2026-11-24"). Every N/A stays PENDING until its receipt exists. (E:110)
