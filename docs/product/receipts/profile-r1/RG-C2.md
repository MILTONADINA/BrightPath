# PROFILE-R1 N/A receipt RG-C2: FIRST_SCHOOL_PORTAL_V1

Status: SIGNED. Bound by `ACKNOWLEDGEMENT.md` in this directory, in the owner's GitHub-Verified commit made on the owner's chat instruction of 2026-11-25 18:50 CST ("Yes, sign for me"). Only the covered cells take effect, and only after TRUST-R2 (landed 2026-11-24); NOT COVERED cells keep their register value.

Source key: `E` = `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.K14-EXTRACT.md`; first record = `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT.json` (`receipt_groups[id=RG-C2]`); K14 record = `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT_K14.json`; reconciliation = `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json`.

## Reason

Decided, E:110:

> Approve the N/A receipt groups RG-A1, RG-A2, RG-C1, RG-C2, RG-C3, RG-C4, RG-C5 and RG-C6 as proposed (reason, approver Milton Adina, evidence, re-open condition).

Reason "as proposed" (first record `receipt_groups[id=RG-C2].reason`):

> effective and expiry windows of manifests and keys are UTC instants decided by the TCB clock source; clock skew, rollback and sequence replay are proven under AC-001 to AC-005 and BP-RELEASE-AC-003/-006/-007, not as school-calendar semantics

## Approver

Milton Adina (accountable product owner). E:110: "reason, approver Milton Adina, evidence, re-open condition".

## Evidence

Membership rule. E:110: Membership is confirmed by the second record and extended to the two controls added under F02 only by the same reasons. A cell is listed as covered only when both independent records place it in this group: the reconciliation `cells[]` has `first_record` and `k14` both equal to `N/A:RG-C2`.

Proposed evidence (first record): "ADR-007 section 2 (authoritative clock/effective-window reader) and RELEASE-AUTH-AC-005/-010 results".

### Covered cells (0; both records agree)

None. No cell is placed in RG-C2 by both records, so this receipt covers no cell now. It is kept so the group named at E:110 has its receipt.

### NOT COVERED (records disagree): stays PENDING (8)

| Cell | Register now | First record | K14 record | Stays |
| --- | --- | --- | --- | --- |
| `BP-RELEASE-ACTIVATION-001/AC-006` | PENDING | N/A:RG-C2 | APPLIES | PENDING |
| `BP-RELEASE-MANIFEST-001/AC-006` | PENDING | N/A:RG-C2 | APPLIES | PENDING |
| `BP-RELEASE-ARTIFACT-001/AC-006` | PENDING | N/A:RG-C2 | APPLIES | PENDING |
| `BP-RELEASE-OPERATIONS-001/AC-006` | PENDING | N/A:RG-C2 | APPLIES | PENDING |
| `BP-RELEASE-TRUST-001/AC-006` | PENDING | N/A:RG-C2 | APPLIES | PENDING |
| `BP-RELEASE-TCB-001/AC-006` | PENDING | N/A:RG-C2 | APPLIES | PENDING |
| `BP-RELEASE-COEXISTENCE-001/AC-006` | PENDING | N/A:RG-C2 | APPLIES | PENDING |
| `BP-RELEASE-RECOVERY-001/AC-006` | PENDING | N/A:RG-C2 | APPLIES | PENDING |

## Re-open condition

Decided, E:112 (quoted clauses): "the second record disputes a group's membership".

Proposed re-open (first record `reopen_if`): "ADR-007 is amended to evaluate windows in a school calendar".

## Effect

Takes effect only after TRUST-R2. E:116: N/A receipts signed in PROFILE-R1 take effect only once TRUST-R2 has landed. TRUST-R2 landed 2026-11-24 (`docs/product/owner-decisions/ADR007_TRUST_R2_RECEIPT.md`, "Signature date: 2026-11-24"). Every N/A stays PENDING until its receipt exists. (E:110)
