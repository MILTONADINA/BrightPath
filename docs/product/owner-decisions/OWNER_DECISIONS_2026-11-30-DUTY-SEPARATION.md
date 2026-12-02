# Owner decision record: three duty-separation clauses in the release catalogue (2026-11-30)

**Status:** provenance record of a decision the owner gave in the working session. It is not a signature. The
owner's signature on the PROFILE-R2 packet, which binds the release catalogue (section 5, input 8), is what
confirms it.

## The question put to the owner (2026-11-30, 19:47 CST)

Three `duty_separation` clauses in `backend/src/release-catalogue/release-catalogue.entries.ts` described a
cross-entity prohibition that neither the feature specifications nor the code hold:

| Operation | Old wording (cross-entity) |
|---|---|
| `finance.settlement.record_manual` | the recording preparer may not approve any correction or reversal |
| `aid.policy.publish` | the publisher may not take any award decision |
| `finance.fee_item.create` | the fee-item creator may not publish |

The specifications and the code enforce the per-record rule: the person who prepared ONE record may not be the one
who decides THAT record.

Options offered: (a) reword the three clauses to the per-record rule the specifications and code hold
(recommended); (b) keep the wording and build the cross-entity prohibition; (c) leave the conflict open.

## The owner's answer

> Reword to match the spec (Recommended)

## What it changed

- The three clauses carry the per-record preparer-is-not-decider wording. No behaviour changed.
- `backend/src/common/separation-of-duty.census.spec.ts` no longer lists a FINDING for these three operations.
- The release catalogue is bound input 8 of PROFILE-R2, so its digest moved; the rebind proposal
  `docs/product/receipts/PROFILE-R2-REBIND-PROPOSAL-20261202.md` carries the new digest.

## What it did not change

- No operation was added to or removed from the profile by this decision.
- The duty-separation rule itself (preparer and decider of one record are different people) is unchanged and is
  still proven by the census and by each operation's own tests.
