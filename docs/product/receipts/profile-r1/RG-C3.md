# PROFILE-R1 N/A receipt RG-C3: FIRST_SCHOOL_PORTAL_V1

Status: SIGNED. Bound by `ACKNOWLEDGEMENT.md` in this directory, in the owner's GitHub-Verified commit made on the owner's chat instruction of 2026-11-25 18:50 CST ("Yes, sign for me"). Only the covered cells take effect, and only after TRUST-R2 (landed 2026-11-24); NOT COVERED cells keep their register value.

Source key: `E` = `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.K14-EXTRACT.md`; first record = `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT.json` (`receipt_groups[id=RG-C3]`); K14 record = `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT_K14.json`; reconciliation = `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json`.

## Reason

Decided, E:110:

> Approve the N/A receipt groups RG-A1, RG-A2, RG-C1, RG-C2, RG-C3, RG-C4, RG-C5 and RG-C6 as proposed (reason, approver Milton Adina, evidence, re-open condition).

> The two BP-PRIVACY-RIGHTS-001 screen cells (AC-008, AC-009) take the planning branch 'rights requests are handled manually through the school' under RG-C3, with re-open if counsel's matrix requires a BrightPath rights-intake screen.

Reason "as proposed" (first record `receipt_groups[id=RG-C3].reason`):

> the control is a contract, gate, runbook or operator console: it has no BrightPath screen, so WCAG and locale fixtures apply to the screens that render its output (named in each cell reason)

J-C21 governs the two BP-PRIVACY-RIGHTS-001 screen cells (E:117):

> **[J-C21](#j-c21)**, Privacy-rights screen cells carved out of PROFILE-R1. The two BP-PRIVACY-RIGHTS-001 screen cells (AC-008, AC-009) move out of PROFILE-R1 into an addendum receipt signed after counsel's draft matrix (2026-11-13) and before PROFILE-R2 (2026-11-20), or PROFILE-R1's latest date moves to 2026-11-16 if the owner prefers one signature. Until then the cells stay PENDING and block activation.

They are therefore not part of this receipt (carved out to the privacy-rights addendum).

## Approver

Milton Adina (accountable product owner). E:110: "reason, approver Milton Adina, evidence, re-open condition".

## Evidence

Membership rule. E:110: Membership is confirmed by the second record and extended to the two controls added under F02 only by the same reasons. A cell is listed as covered only when both independent records place it in this group: the reconciliation `cells[]` has `first_record` and `k14` both equal to `N/A:RG-C3`.

Proposed evidence (first record): "route inventory; the AC-008/AC-009 evidence of the rendering rows".

### Covered cells (0; both records agree)

None. No cell is placed in RG-C3 by both records, so this receipt covers no cell now. It is kept so the group named at E:110 has its receipt.

### NOT COVERED (records disagree): stays PENDING (18)

| Cell | Register now | First record | K14 record | Stays |
| --- | --- | --- | --- | --- |
| `BP-IDENTIFIER-CONTRACT-001/AC-008` | PENDING | N/A:RG-C3 | APPLIES | PENDING |
| `BP-IDENTIFIER-CONTRACT-001/AC-009` | PENDING | N/A:RG-C3 | APPLIES | PENDING |
| `BP-AUDIT-ATOMICITY-001/AC-008` | PENDING | N/A:RG-C3 | APPLIES | PENDING |
| `BP-AUDIT-ATOMICITY-001/AC-009` | PENDING | N/A:RG-C3 | APPLIES | PENDING |
| `BP-AUDIT-INTEGRITY-001/AC-008` | PENDING | N/A:RG-C3 | APPLIES | PENDING |
| `BP-AUDIT-INTEGRITY-001/AC-009` | PENDING | N/A:RG-C3 | APPLIES | PENDING |
| `BP-OPS-TELEMETRY-001/AC-008` | PENDING | N/A:RG-C3 | APPLIES | PENDING |
| `BP-OPS-TELEMETRY-001/AC-009` | PENDING | N/A:RG-C3 | APPLIES | PENDING |
| `BP-PRIVACY-INCIDENT-001/AC-008` | PENDING | N/A:RG-C3 | APPLIES | PENDING |
| `BP-PRIVACY-INCIDENT-001/AC-009` | PENDING | N/A:RG-C3 | APPLIES | PENDING |
| `BP-INT-PROVIDER-001/AC-008` | PENDING | N/A:RG-C3 | APPLIES | PENDING |
| `BP-INT-PROVIDER-001/AC-009` | PENDING | N/A:RG-C3 | APPLIES | PENDING |
| `BP-LEGAL-001/AC-008` | PENDING | N/A:RG-C3 | APPLIES | PENDING |
| `BP-LEGAL-001/AC-009` | PENDING | N/A:RG-C3 | APPLIES | PENDING |
| `BP-OPS-READINESS-001/AC-008` | PENDING | N/A:RG-C3 | APPLIES | PENDING |
| `BP-OPS-READINESS-001/AC-009` | PENDING | N/A:RG-C3 | APPLIES | PENDING |
| `BP-PRIVACY-RIGHTS-001/AC-008` | PENDING | PENDING | N/A:RG-C3-addendum | PENDING |
| `BP-PRIVACY-RIGHTS-001/AC-009` | PENDING | PENDING | N/A:RG-C3-addendum | PENDING |

`BP-PRIVACY-RIGHTS-001/AC-008` and `/AC-009` are also carved out by J-C21 and block activation until the addendum is signed.

## Re-open condition

Decided, E:112 (quoted clauses): "counsel's matrix requires a rights-intake screen"; "the second record disputes a group's membership".

Proposed re-open (first record `reopen_if`): "a BrightPath screen is added for the control; for BP-PRIVACY-RIGHTS-001 the cell is BLOCKED on LB-08, not part of this receipt".

## Effect

Takes effect only after TRUST-R2. E:116: N/A receipts signed in PROFILE-R1 take effect only once TRUST-R2 has landed. TRUST-R2 landed 2026-11-24 (`docs/product/owner-decisions/ADR007_TRUST_R2_RECEIPT.md`, "Signature date: 2026-11-24"). Every N/A stays PENDING until its receipt exists. (E:110)
