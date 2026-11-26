# PROFILE-R1 N/A receipt RG-C5: FIRST_SCHOOL_PORTAL_V1

Status: SIGNED. Bound by `ACKNOWLEDGEMENT.md` in this directory, in the owner's GitHub-Verified commit made on the owner's chat instruction of 2026-11-25 18:50 CST ("Yes, sign for me"). Only the covered cells take effect, and only after TRUST-R2 (landed 2026-11-24); NOT COVERED cells keep their register value.

Source key: `E` = `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.K14-EXTRACT.md`; first record = `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT.json` (`receipt_groups[id=RG-C5]`); K14 record = `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT_K14.json`; reconciliation = `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json`.

## Reason

Decided, E:110:

> Approve the N/A receipt groups RG-A1, RG-A2, RG-C1, RG-C2, RG-C3, RG-C4, RG-C5 and RG-C6 as proposed (reason, approver Milton Adina, evidence, re-open condition).

Reason "as proposed" (first record `receipt_groups[id=RG-C5].reason`):

> the control governs an off state: nothing is captured, queued or shown, so there is no degraded state, school-local value, screen or locale content; the off state itself is proven under AC-001 to AC-004

## Approver

Milton Adina (accountable product owner). E:110: "reason, approver Milton Adina, evidence, re-open condition".

## Evidence

Membership rule. E:110: Membership is confirmed by the second record and extended to the two controls added under F02 only by the same reasons. A cell is listed as covered only when both independent records place it in this group: the reconciliation `cells[]` has `first_record` and `k14` both equal to `N/A:RG-C5`.

Proposed evidence (first record): "LB-26 option A decision; production artifact egress/CSP evidence".

### Covered cells (0; both records agree)

None. No cell is placed in RG-C5 by both records, so this receipt covers no cell now. It is kept so the group named at E:110 has its receipt.

### NOT COVERED (records disagree): stays PENDING (8)

| Cell | Register now | First record | K14 record | Stays |
| --- | --- | --- | --- | --- |
| `BP-PRODUCT-ANALYTICS-001/AC-005` | PENDING | N/A:RG-C5 | APPLIES | PENDING |
| `BP-PRODUCT-ANALYTICS-001/AC-006` | PENDING | N/A:RG-C5 | APPLIES | PENDING |
| `BP-PRODUCT-ANALYTICS-001/AC-008` | PENDING | N/A:RG-C5 | APPLIES | PENDING |
| `BP-PRODUCT-ANALYTICS-001/AC-009` | PENDING | N/A:RG-C5 | APPLIES | PENDING |
| `BP-SESSION-REPLAY-001/AC-005` | PENDING | N/A:RG-C5 | APPLIES | PENDING |
| `BP-SESSION-REPLAY-001/AC-006` | PENDING | N/A:RG-C5 | APPLIES | PENDING |
| `BP-SESSION-REPLAY-001/AC-008` | PENDING | N/A:RG-C5 | APPLIES | PENDING |
| `BP-SESSION-REPLAY-001/AC-009` | PENDING | N/A:RG-C5 | APPLIES | PENDING |

## Re-open condition

Decided, E:112 (quoted clauses): "LB-26 chooses B or C"; "the second record disputes a group's membership".

Proposed re-open (first record `reopen_if`): "LB-26 chooses option C (analytics or replay enabled)".

## Effect

Takes effect only after TRUST-R2. E:116: N/A receipts signed in PROFILE-R1 take effect only once TRUST-R2 has landed. TRUST-R2 landed 2026-11-24 (`docs/product/owner-decisions/ADR007_TRUST_R2_RECEIPT.md`, "Signature date: 2026-11-24"). Every N/A stays PENDING until its receipt exists. (E:110)
