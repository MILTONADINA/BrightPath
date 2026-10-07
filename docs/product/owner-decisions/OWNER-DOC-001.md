# OWNER-DOC-001 — Accountable owner, approval receipts and the controlled-release ladder

| Field | Value |
| --- | --- |
| Decision IDs | `PRODUCT_SPEC.md` row `OWNER-DOC-001`; open question from LB-03 ([record](../DELIVERY_PLAN.md#recorded-owner-direction-d3-and-d6)); the LB-06 subset scope |
| Accountable | Product owner |
| Status | OPEN. Parts 1, 2 and 4 are needed before the subset approval; part 3 belongs at the 2026-11-15 checkpoint |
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
4. **What does the D6 subset contain?** D6 asks for an owner-approved
   disposition of "every requirement row its release profile enables", with
   every `PENDING` cell "in that subset" settled. The profile enables 46 atomic
   rows (72 `PENDING` cells). It also references 31 control prerequisites that
   it never enables (239 `PENDING` cells), and the specification says a control
   prerequisite "must be satisfied by dependent rows". The counts and groups
   are in the
   [subset review brief](../release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW.md#what-the-review-decides).

## Options for question 3

| Option | Consequence | Date effect |
| --- | --- | --- |
| **A. Profile-qualified readiness** | `RELEASE-READY (controlled profile FIRST_SCHOOL_PORTAL_V1)` is defined as: every enabled row `VERIFIED` on the exact tree, plus the profile's own artifact, migration, configuration, security, recovery and operational evidence, the approved subset disposition and the owner's activation. Amend `PRODUCT_SPEC.md` sections 2 and 5 in the next governed batched edit; the `INV-VERIFY-056` Applies-to line already excludes this profile-qualified claim | No added engineering |
| B. Profile-scoped convergence | A zero anchor plus two qualifying repeats over the enabled operation set and artifact before `ENABLED` | New anchor and repeat machinery scoped to a subset; weeks, and close to re-adding C1 for a subset |
| C. A new canonical state | Add a distinct state to `MASTERPIECE_WORKFLOW.md` and the lifecycle checks | Changes the cross-tool contract for one cohort |

## Options for question 4

| Option | Consequence | Effort |
| --- | --- | --- |
| **W. Wide: list A plus the referenced controls** | The LB-06 review settles 288 cells (311 if list B enables files or exports). The governed register edit adds `FIRST_SCHOOL_PORTAL_V1` rows for the 27 referenced controls outside the file and export rows. Consistent with `PRODUCT_SPEC.md` lines 721 and 1768 and with `BP-DONE-AC-001` | 216 more cells to review. Most are the same eight global criteria applied to cross-cutting obligations (identifiers, errors, revocation, audit, telemetry, legal, release controls) that the release must prove anyway |
| N. Narrow: list A only | The review settles 72 cells, and the controls' cells stay `PENDING` while the rows that depend on them are released. `BP-DONE-AC-001` keeps any requirement with a `PENDING` link out of the release claim, so the conflict returns at activation unless the specification is amended | Less review now, more rework at activation |

## Recommendation

1. Milton Adina. 2. Owner-signed commit or PR approval with exact digests.
3. **Option A.** D3.1 names the evidence the controlled release needs
(journeys, security, recovery, observation) and deliberately places it before
C1. Option B re-creates C1 for a subset; Option C rewrites the shared workflow
contract. Option A keeps every existing state, lets the claim say exactly what
was proved, and leaves C1 and global Blueprint admission as the gate for
general availability.
4. **Option W.** It is the reading the specification's text already requires,
and D6 says it matches `BP-DONE-AC-001`. The review brief asks the reviewer to
cover the wide subject, so the review serves either answer.

## Until decided

`PRODUCT_SPEC.md` stays `CONTROLLED_DRAFT`, the profile cannot be approved or
`ENABLED`, and no document may call the controlled release `CODE-CONVERGED`,
unqualified `RELEASE-READY`, `PRODUCTION-COMPLETE` or generally available.

## How to answer

"Accountable owner: Milton Adina; receipts: signed commit (or PR approval);
ladder: Option A; subset: Option W."
