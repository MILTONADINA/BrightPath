# PROFILE-R1 N/A receipt RG-A2: FIRST_SCHOOL_PORTAL_V1

Status: SIGNED. Bound by `ACKNOWLEDGEMENT.md` in this directory, in the owner's GitHub-Verified commit made on the owner's chat instruction of 2026-11-25 18:50 CST ("Yes, sign for me"). Only the covered cells take effect, and only after TRUST-R2 (landed 2026-11-24); NOT COVERED cells keep their register value.

Source key: `E` = `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.K14-EXTRACT.md`; first record = `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT.json` (`receipt_groups[id=RG-A2]`); K14 record = `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT_K14.json`; reconciliation = `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json`.

## Reason

Decided, E:110:

> Approve the N/A receipt groups RG-A1, RG-A2, RG-C1, RG-C2, RG-C3, RG-C4, RG-C5 and RG-C6 as proposed (reason, approver Milton Adina, evidence, re-open condition).

Reason "as proposed" (first record `receipt_groups[id=RG-A2].reason`):

> the row has no user interface: BP-AUDIT-WRITE-001 is a server commit path whose output renders in BP-AUDIT-SEARCH-001; BP-OPS-SIGNAL-001 reaches the operator through provider consoles and alerts

## Approver

Milton Adina (accountable product owner). E:110: "reason, approver Milton Adina, evidence, re-open condition".

## Evidence

Membership rule. E:110: Membership is confirmed by the second record and extended to the two controls added under F02 only by the same reasons. A cell is listed as covered only when both independent records place it in this group: the reconciliation `cells[]` has `first_record` and `k14` both equal to `N/A:RG-A2`.

Proposed evidence (first record): "route inventory showing no portal screen for these operations; BP-AUDIT-SEARCH-001 AC-008/AC-009 evidence".

### Covered cells (0; both records agree)

None. No cell is placed in RG-A2 by both records, so this receipt covers no cell now. It is kept so the group named at E:110 has its receipt.

### NOT COVERED (records disagree): stays PENDING (4)

| Cell | Register now | First record | K14 record | Stays |
| --- | --- | --- | --- | --- |
| `BP-AUDIT-WRITE-001/AC-008` | PENDING | N/A:RG-A2 | APPLIES | PENDING |
| `BP-AUDIT-WRITE-001/AC-009` | PENDING | N/A:RG-A2 | APPLIES | PENDING |
| `BP-OPS-SIGNAL-001/AC-008` | PENDING | N/A:RG-A2 | APPLIES | PENDING |
| `BP-OPS-SIGNAL-001/AC-009` | PENDING | N/A:RG-A2 | APPLIES | PENDING |

## Re-open condition

Decided, E:112 (quoted clauses): "the second record disputes a group's membership".

Proposed re-open (first record `reopen_if`): "a BrightPath health or audit-write screen is added".

## Effect

Takes effect only after TRUST-R2. E:116: N/A receipts signed in PROFILE-R1 take effect only once TRUST-R2 has landed. TRUST-R2 landed 2026-11-24 (`docs/product/owner-decisions/ADR007_TRUST_R2_RECEIPT.md`, "Signature date: 2026-11-24"). Every N/A stays PENDING until its receipt exists. (E:110)
