# PROFILE-R1 N/A receipt RG-A1: FIRST_SCHOOL_PORTAL_V1

Status: SIGNED. Bound by `ACKNOWLEDGEMENT.md` in this directory, in the owner's GitHub-Verified commit made on the owner's chat instruction of 2026-11-25 18:50 CST ("Yes, sign for me"). Only the covered cells take effect, and only after TRUST-R2 (landed 2026-11-24); NOT COVERED cells keep their register value.

Source key: `E` = `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.K14-EXTRACT.md`; first record = `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT.json` (`receipt_groups[id=RG-A1]`); K14 record = `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT_K14.json`; reconciliation = `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json`.

## Reason

Decided, E:110:

> Approve the N/A receipt groups RG-A1, RG-A2, RG-C1, RG-C2, RG-C3, RG-C4, RG-C5 and RG-C6 as proposed (reason, approver Milton Adina, evidence, re-open condition).

> RG-A1's reason must state the clock (UTC instants; session lifetimes are server-clock durations).

Reason "as proposed" (first record `receipt_groups[id=RG-A1].reason`):

> the row carries no school-local date, period, effective window or money; its only time value is a server UTC instant stored as an audit or bind fact, and the abuse-budget windows are server-clock durations

## Approver

Milton Adina (accountable product owner). E:110: "reason, approver Milton Adina, evidence, re-open condition".

## Evidence

Membership rule. E:110: Membership is confirmed by the second record and extended to the two controls added under F02 only by the same reasons. A cell is listed as covered only when both independent records place it in this group: the reconciliation `cells[]` has `first_record` and `k14` both equal to `N/A:RG-A1`.

Proposed evidence (first record): "the row's own acceptance text; the school-local rendering is proven in the rows named in each cell reason".

### Covered cells (2; both records agree)

| Cell | Register now | First record | K14 record |
| --- | --- | --- | --- |
| `BP-IDENTITY-PASSWORD-001/AC-006` | PENDING | N/A:RG-A1 | N/A:RG-A1 |
| `BP-AUDIT-WRITE-001/AC-006` | PENDING | N/A:RG-A1 | N/A:RG-A1 |

### NOT COVERED (records disagree): stays PENDING (2)

| Cell | Register now | First record | K14 record | Stays |
| --- | --- | --- | --- | --- |
| `BP-PRINCIPAL-BIND-001/AC-006` | PENDING | N/A:RG-A1 | APPLIES | PENDING |
| `BP-IDENTITY-RECOVERY-001/AC-006` | PENDING | APPLIES | N/A:RG-A1 | PENDING |

## Re-open condition

Decided, E:112 (quoted clauses): "the second record disputes a group's membership".

Proposed re-open (first record `reopen_if`): "the row gains an effective-dated, scheduled or school-local-date behaviour".

## Effect

Takes effect only after TRUST-R2. E:116: N/A receipts signed in PROFILE-R1 take effect only once TRUST-R2 has landed. TRUST-R2 landed 2026-11-24 (`docs/product/owner-decisions/ADR007_TRUST_R2_RECEIPT.md`, "Signature date: 2026-11-24"). Every N/A stays PENDING until its receipt exists. (E:110)
