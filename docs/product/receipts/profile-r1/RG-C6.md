# PROFILE-R1 N/A receipt RG-C6: FIRST_SCHOOL_PORTAL_V1

Status: SIGNED. Bound by `ACKNOWLEDGEMENT.md` in this directory, in the owner's GitHub-Verified commit made on the owner's chat instruction of 2026-11-25 18:50 CST ("Yes, sign for me"). Only the covered cells take effect, and only after TRUST-R2 (landed 2026-11-24); NOT COVERED cells keep their register value.

Source key: `E` = `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.K14-EXTRACT.md`; first record = `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT.json` (`receipt_groups[id=RG-C6]`); K14 record = `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT_K14.json`; reconciliation = `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json`.

## Reason

Decided, as amended by J-C02 (judge amendments govern where they differ, E:114), E:116:

> **[J-C02](#j-c02)**, ADR-007 amendments decided now; receipts named PROFILE-R1/R2 and TRUST-R1/R2. Read R1 as PROFILE-R1. N/A receipts signed in PROFILE-R1 take effect only once TRUST-R2 has landed. Word RG-C6 to ADR-007-A7(i): a Bearer-authenticated request is denied at stage two and tested in LB-34; the 'recorded limit' wording no longer applies.

J-C02 resolution, E:414:

> Word RG-C6 to A7(i) (Bearer denied at stage two, tested in LB-34).

Reason as recorded for this receipt: the native controls are N/A because, under ADR-007-A7(i), a Bearer-authenticated request is denied at stage two, and LB-34 tests a direct Bearer call to an enabled operation. E:110 also records: "'portal-only' is a property of the enabled operation set".

Not used: the E:110 "no Flutter artifact exists" reason, the first record's proposed reason (it rests on the absent Flutter artifact) and the "recorded limit" wording, which J-C02 says "no longer applies" (E:116). Ruling C-6 in `docs/product/receipts/PROFILE-R1-FIRST_SCHOOL_PORTAL_V1.md` section 9.

## Approver

Milton Adina (accountable product owner). E:110: "reason, approver Milton Adina, evidence, re-open condition".

## Evidence

Membership rule. E:110: Membership is confirmed by the second record and extended to the two controls added under F02 only by the same reasons. A cell is listed as covered only when both independent records place it in this group: the reconciliation `cells[]` has `first_record` and `k14` both equal to `N/A:RG-C6`.

Evidence: the LB-34 Bearer-denial test result on `dev` (not yet recorded here) and section 2 of `docs/product/receipts/PROFILE-R1-FIRST_SCHOOL_PORTAL_V1.md`, which admits no native-Bearer operation.

### Covered cells (24; both records agree)

| Cell | Register now | First record | K14 record |
| --- | --- | --- | --- |
| `BP-NATIVE-TRANSPORT-TRUST-001/AC-001` | PENDING | N/A:RG-C6 | N/A:RG-C6 |
| `BP-NATIVE-TRANSPORT-TRUST-001/AC-002` | PENDING | N/A:RG-C6 | N/A:RG-C6 |
| `BP-NATIVE-TRANSPORT-TRUST-001/AC-003` | PENDING | N/A:RG-C6 | N/A:RG-C6 |
| `BP-NATIVE-TRANSPORT-TRUST-001/AC-004` | PENDING | N/A:RG-C6 | N/A:RG-C6 |
| `BP-NATIVE-TRANSPORT-TRUST-001/AC-005` | PENDING | N/A:RG-C6 | N/A:RG-C6 |
| `BP-NATIVE-TRANSPORT-TRUST-001/AC-006` | PENDING | N/A:RG-C6 | N/A:RG-C6 |
| `BP-NATIVE-TRANSPORT-TRUST-001/AC-008` | PENDING | N/A:RG-C6 | N/A:RG-C6 |
| `BP-NATIVE-TRANSPORT-TRUST-001/AC-009` | PENDING | N/A:RG-C6 | N/A:RG-C6 |
| `BP-NATIVE-LOCAL-AUTH-001/AC-001` | PENDING | N/A:RG-C6 | N/A:RG-C6 |
| `BP-NATIVE-LOCAL-AUTH-001/AC-002` | PENDING | N/A:RG-C6 | N/A:RG-C6 |
| `BP-NATIVE-LOCAL-AUTH-001/AC-003` | PENDING | N/A:RG-C6 | N/A:RG-C6 |
| `BP-NATIVE-LOCAL-AUTH-001/AC-004` | PENDING | N/A:RG-C6 | N/A:RG-C6 |
| `BP-NATIVE-LOCAL-AUTH-001/AC-005` | PENDING | N/A:RG-C6 | N/A:RG-C6 |
| `BP-NATIVE-LOCAL-AUTH-001/AC-006` | PENDING | N/A:RG-C6 | N/A:RG-C6 |
| `BP-NATIVE-LOCAL-AUTH-001/AC-008` | PENDING | N/A:RG-C6 | N/A:RG-C6 |
| `BP-NATIVE-LOCAL-AUTH-001/AC-009` | PENDING | N/A:RG-C6 | N/A:RG-C6 |
| `BP-NATIVE-DISTRIBUTION-001/AC-001` | PENDING | N/A:RG-C6 | N/A:RG-C6 |
| `BP-NATIVE-DISTRIBUTION-001/AC-002` | PENDING | N/A:RG-C6 | N/A:RG-C6 |
| `BP-NATIVE-DISTRIBUTION-001/AC-003` | PENDING | N/A:RG-C6 | N/A:RG-C6 |
| `BP-NATIVE-DISTRIBUTION-001/AC-004` | PENDING | N/A:RG-C6 | N/A:RG-C6 |
| `BP-NATIVE-DISTRIBUTION-001/AC-005` | PENDING | N/A:RG-C6 | N/A:RG-C6 |
| `BP-NATIVE-DISTRIBUTION-001/AC-006` | PENDING | N/A:RG-C6 | N/A:RG-C6 |
| `BP-NATIVE-DISTRIBUTION-001/AC-008` | PENDING | N/A:RG-C6 | N/A:RG-C6 |
| `BP-NATIVE-DISTRIBUTION-001/AC-009` | PENDING | N/A:RG-C6 | N/A:RG-C6 |

### NOT COVERED (records disagree): stays PENDING (15)

| Cell | Register now | First record | K14 record | Stays |
| --- | --- | --- | --- | --- |
| `BP-NATIVE-TRANSPORT-TRUST-001/AC-007` | APPLIES | N/A:RG-C6 | APPLIES | APPLIES (register value unchanged; O-11 keeps the inherited cells APPLIES) |
| `BP-NATIVE-TRANSPORT-TRUST-001/AC-010` | APPLIES | N/A:RG-C6 | APPLIES | APPLIES (register value unchanged; O-11 keeps the inherited cells APPLIES) |
| `BP-NATIVE-TRANSPORT-TRUST-001/AC-011` | APPLIES | N/A:RG-C6 | APPLIES | APPLIES (register value unchanged; O-11 keeps the inherited cells APPLIES) |
| `BP-NATIVE-TRANSPORT-TRUST-001/AC-012` | APPLIES | N/A:RG-C6 | APPLIES | APPLIES (register value unchanged; O-11 keeps the inherited cells APPLIES) |
| `BP-NATIVE-TRANSPORT-TRUST-001/AC-013` | APPLIES | N/A:RG-C6 | APPLIES | APPLIES (register value unchanged; O-11 keeps the inherited cells APPLIES) |
| `BP-NATIVE-LOCAL-AUTH-001/AC-007` | APPLIES | N/A:RG-C6 | APPLIES | APPLIES (register value unchanged; O-11 keeps the inherited cells APPLIES) |
| `BP-NATIVE-LOCAL-AUTH-001/AC-010` | APPLIES | N/A:RG-C6 | APPLIES | APPLIES (register value unchanged; O-11 keeps the inherited cells APPLIES) |
| `BP-NATIVE-LOCAL-AUTH-001/AC-011` | APPLIES | N/A:RG-C6 | APPLIES | APPLIES (register value unchanged; O-11 keeps the inherited cells APPLIES) |
| `BP-NATIVE-LOCAL-AUTH-001/AC-012` | APPLIES | N/A:RG-C6 | APPLIES | APPLIES (register value unchanged; O-11 keeps the inherited cells APPLIES) |
| `BP-NATIVE-LOCAL-AUTH-001/AC-013` | APPLIES | N/A:RG-C6 | APPLIES | APPLIES (register value unchanged; O-11 keeps the inherited cells APPLIES) |
| `BP-NATIVE-DISTRIBUTION-001/AC-007` | APPLIES | N/A:RG-C6 | APPLIES | APPLIES (register value unchanged; O-11 keeps the inherited cells APPLIES) |
| `BP-NATIVE-DISTRIBUTION-001/AC-010` | APPLIES | N/A:RG-C6 | APPLIES | APPLIES (register value unchanged; O-11 keeps the inherited cells APPLIES) |
| `BP-NATIVE-DISTRIBUTION-001/AC-011` | APPLIES | N/A:RG-C6 | APPLIES | APPLIES (register value unchanged; O-11 keeps the inherited cells APPLIES) |
| `BP-NATIVE-DISTRIBUTION-001/AC-012` | APPLIES | N/A:RG-C6 | APPLIES | APPLIES (register value unchanged; O-11 keeps the inherited cells APPLIES) |
| `BP-NATIVE-DISTRIBUTION-001/AC-013` | APPLIES | N/A:RG-C6 | APPLIES | APPLIES (register value unchanged; O-11 keeps the inherited cells APPLIES) |

## Re-open condition

Decided, E:112 (quoted clause):

> A Flutter artifact or any native-Bearer operation is admitted

and: the second record disputes a group's membership (E:112). The E:112 clause on "the recorded Bearer limit" is superseded by J-C02 (E:116).

## Effect

Takes effect only after TRUST-R2. E:116: N/A receipts signed in PROFILE-R1 take effect only once TRUST-R2 has landed. TRUST-R2 landed 2026-11-24 (`docs/product/owner-decisions/ADR007_TRUST_R2_RECEIPT.md`, "Signature date: 2026-11-24"). Every N/A stays PENDING until its receipt exists. (E:110)

Additional condition (ruling C-6): this receipt takes effect only when the LB-34 Bearer-denial test passes on `dev` and section 2 of the PROFILE-R1 receipt admits no native-Bearer operation. Until both hold, the 24 covered cells stay PENDING.
