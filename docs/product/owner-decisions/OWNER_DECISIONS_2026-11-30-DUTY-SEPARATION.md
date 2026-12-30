# Owner decision record: three duty-separation clauses in the release catalogue (2026-11-30)

**Status:** provenance record of a decision the owner gave in the working session. It is not a signature. The
owner's signature on the PROFILE-R2 packet, which binds the release catalogue (section 5, input 8), is what
confirms it.

## The question put to the owner (2026-11-30, 19:47 CST)

Three `duty_separation` clauses in `backend/src/release-catalogue/release-catalogue.entries.ts` described a
cross-entity prohibition that neither the feature specifications nor the code hold:

| Operation | Before, verbatim | After, verbatim |
|---|---|---|
| `finance.settlement.record_manual` | the recording preparer cannot approve the correction or reversal of the same settlement | the preparer of a correction or reversal cannot decide that same correction or reversal |
| `aid.policy.publish` | the publisher cannot approve a decision under the same policy version | publishing changes no recorded award; a decision is recorded by a reviewer who is not the applicant or a conflicted reviewer |
| `finance.fee_item.create` | the creator cannot approve a fee version that charges the fee item | the creator or last editor of a fee-policy draft cannot publish that draft |

The specifications and the code enforce the per-record rule: the person who prepared ONE record may not be the one
who decides THAT record.

Options offered: (a) reword the three clauses to the per-record rule the specifications and code hold
(recommended); (b) keep the wording and build the cross-entity prohibition; (c) leave the conflict open.

## The owner's answer

> Reword to match the spec (Recommended)

## What it changed

- The three clauses carry the wording in the "After" column. The code did not change: it already enforced the
  "After" relation.
- The stated restriction is NOT equivalent to the old one. It is narrower in who it excludes, and the owner's
  signature on the packet accepts exactly this (independent delta review, docs/evidence/profile-r2-delta-review-20261202.md
  section 3):
  - **Settlement:** the person who recorded a settlement may decide a later correction or reversal of it, provided
    someone else prepared that correction or reversal. Only the preparer of the adjustment is excluded from deciding it.
  - **Aid:** the person who published an aid policy may review an application under it, provided they are neither
    the applicant nor a declared conflicted reviewer. (Aid is disabled in the first-school profile.)
  - **Fees:** the person who created a fee item may publish a fee-policy draft that charges it, provided they neither
    created nor last edited that draft.
- `backend/src/common/separation-of-duty.census.spec.ts` no longer lists a FINDING for these three operations.
- The release catalogue is bound input 8 of PROFILE-R2, so its digest moved; the rebind proposal
  `docs/product/receipts/PROFILE-R2-REBIND-PROPOSAL-20261202.md` carries the new digest.

## What it did not change

- No operation was added to or removed from the profile by this decision.
- The duty-separation rule itself (preparer and decider of one record are different people) is unchanged and is
  still proven by the census and by each operation's own tests.
