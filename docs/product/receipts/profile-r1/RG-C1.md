# PROFILE-R1 N/A receipt RG-C1: FIRST_SCHOOL_PORTAL_V1

Status: SIGNED. Bound by `ACKNOWLEDGEMENT.md` in this directory, in the owner's GitHub-Verified commit made on the owner's chat instruction of 2026-11-25 18:50 CST ("Yes, sign for me"). Only the covered cells take effect, and only after TRUST-R2 (landed 2026-11-24); NOT COVERED cells keep their register value.

Source key: `E` = `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.K14-EXTRACT.md`; first record = `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT.json` (`receipt_groups[id=RG-C1]`); K14 record = `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT_K14.json`; reconciliation = `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json`.

## Reason

Decided, E:110:

> Approve the N/A receipt groups RG-A1, RG-A2, RG-C1, RG-C2, RG-C3, RG-C4, RG-C5 and RG-C6 as proposed (reason, approver Milton Adina, evidence, re-open condition).

Reason "as proposed" (first record `receipt_groups[id=RG-C1].reason`):

> the control defines identifiers, error envelopes, audit transactions, audit integrity or the provider matrix; it holds no school-local date or money, and exact-money and calendar proofs sit in the academic and finance rows' AC-006

## Approver

Milton Adina (accountable product owner). E:110: "reason, approver Milton Adina, evidence, re-open condition".

## Evidence

Membership rule. E:110: Membership is confirmed by the second record and extended to the two controls added under F02 only by the same reasons. A cell is listed as covered only when both independent records place it in this group: the reconciliation `cells[]` has `first_record` and `k14` both equal to `N/A:RG-C1`.

Proposed evidence (first record): "the control text (PRODUCT_SPEC.md) and the named finance/academic row cells".

### Covered cells (0; both records agree)

None. No cell is placed in RG-C1 by both records, so this receipt covers no cell now. It is kept so the group named at E:110 has its receipt.

### NOT COVERED (records disagree): stays PENDING (5)

| Cell | Register now | First record | K14 record | Stays |
| --- | --- | --- | --- | --- |
| `BP-IDENTIFIER-CONTRACT-001/AC-006` | PENDING | N/A:RG-C1 | APPLIES | PENDING |
| `BP-ERROR-CONTRACT-001/AC-006` | PENDING | N/A:RG-C1 | APPLIES | PENDING |
| `BP-AUDIT-ATOMICITY-001/AC-006` | PENDING | N/A:RG-C1 | APPLIES | PENDING |
| `BP-AUDIT-INTEGRITY-001/AC-006` | PENDING | N/A:RG-C1 | APPLIES | PENDING |
| `BP-INT-PROVIDER-001/AC-006` | PENDING | N/A:RG-C1 | APPLIES | PENDING |

## Re-open condition

Decided, E:112 (quoted clauses): "the second record disputes a group's membership".

Proposed re-open (first record `reopen_if`): "a payment provider or a calendar-bound behaviour is added to the control's scope".

## Effect

Takes effect only after TRUST-R2. E:116: N/A receipts signed in PROFILE-R1 take effect only once TRUST-R2 has landed. TRUST-R2 landed 2026-11-24 (`docs/product/owner-decisions/ADR007_TRUST_R2_RECEIPT.md`, "Signature date: 2026-11-24"). Every N/A stays PENDING until its receipt exists. (E:110)
