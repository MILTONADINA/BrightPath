# OWNER-DOC-001 — Accountable owner, approval receipts and the controlled-release ladder

| Field | Value |
| --- | --- |
| Decision IDs | `PRODUCT_SPEC.md` row `OWNER-DOC-001`; open question from LB-03 ([record](../DELIVERY_PLAN.md#recorded-owner-direction-d3-and-d6)) |
| Accountable | Product owner |
| Status | OPEN. Parts 1 and 2 are needed before the subset approval; part 3 belongs at the 2026-11-15 checkpoint |
| Unblocks | Approval of the draft profile after the LB-06 review; activation of the controlled release |

## Questions

1. **Who is the accountable product owner?** The specification asks for a named
   human. Recommended: Milton Adina.
2. **What counts as a durable approval receipt** until the ADR-007 key registry
   exists (LB-10)? Recommended: an owner-signed commit, or the owner's pull-request
   approval, recording the exact SHA-256 of the profile, `PRODUCT_SPEC.md`, the
   register and the independent review record. Re-issue it under the ADR-007
   registry once that exists.
3. **How does the canonical completion ladder name a release that precedes
   code convergence?** `PRODUCT_SPEC.md` section 2 reads `RELEASE-READY` as
   building on `CODE-CONVERGED`, and `BP-RELEASE-ACTIVATION-001` makes
   `RELEASE-READY` a precondition of `ENABLED`. D3.1 ships the controlled
   release before C1, so without an answer the profile can never be `ENABLED`.

## Options for question 3

| Option | Consequence | Date effect |
| --- | --- | --- |
| **A. Profile-qualified readiness** | `RELEASE-READY (controlled profile FIRST_SCHOOL_PORTAL_V1)` is defined as: every enabled row `VERIFIED` on the exact tree, plus the profile's own artifact, migration, configuration, security, recovery and operational evidence, the approved subset disposition and the owner's activation. Amend `PRODUCT_SPEC.md` sections 2 and 5 and the `INV-VERIFY-056` scope in the next governed batched edit | No added engineering |
| B. Profile-scoped convergence | A zero anchor plus two qualifying repeats over the enabled operation set and artifact before `ENABLED` | New anchor and repeat machinery scoped to a subset; weeks, and close to re-adding C1 for a subset |
| C. A new canonical state | Add a distinct state to `MASTERPIECE_WORKFLOW.md` and the lifecycle checks | Changes the cross-tool contract for one cohort |

## Recommendation

1. Milton Adina. 2. Owner-signed commit or PR approval with exact digests.
3. **Option A.** D3.1 names the evidence the controlled release needs
(journeys, security, recovery, observation) and deliberately places it before
C1. Option B re-creates C1 for a subset; Option C rewrites the shared workflow
contract. Option A keeps every existing state, lets the claim say exactly what
was proved, and leaves C1 and global Blueprint admission as the gate for
general availability.

## Until decided

`PRODUCT_SPEC.md` stays `CONTROLLED_DRAFT`, the profile cannot be approved or
`ENABLED`, and no document may call the controlled release `CODE-CONVERGED`,
unqualified `RELEASE-READY`, `PRODUCTION-COMPLETE` or generally available.

## How to answer

"Accountable owner: Milton Adina; receipts: signed commit (or PR approval);
ladder: Option A."
