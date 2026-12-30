# Amendment 5 — target-specific activation step

Status: ACCEPTED BY THE OWNER 2026-12-18 CST — SIGNED (document decision only; activates nothing).

Draft status before the decision: DRAFT — NOT ACCEPTED, NOT SIGNED. No ENABLED transition is approved.

The proposed procedure follows ADR-007 and signed Amendment 4. A5 and its
TRUST-R4 successor receipt activate nothing. Manifest admission records an
immutable DISABLED receipt, not permission to serve the operation.

Before any ENABLED transition, the owner must supply the written live-activation
receipt for that exact manifest and deployment target, binding its digest,
artifact, catalogue, profile, TCB, allowed set, validity window, source evidence
and recovery controls. An accepted template, an environment flag, an old
receipt, a practice receipt or a successful POST is not that target-specific
approval.

The authorized operator signs in through BFF + CSRF, proves fresh
operation-bound PLATFORM_RELEASE_CONTROL elevation and live release-owner and
platform grants, then uses the existing release-authority transitions. Keep the
Amendment 4 boot baseline at exactly three operations. Replace its PUBLICATION
selection only with the separately signed, non-boot manifest whose enabled set
retains those three and explicitly names the ready first-school operations.
Reconcile ambiguous outcomes with the same intent; do not mint a fresh intent or
retry an old generation as a new authority decision.

Read back the exact admitted receipt and transition state, current generation
and selected target/manifest before any journey call. Refuse on digest, target,
channel, expiry, signature, evidence, dependency or fence mismatch. No positive
authorization result is cached across the release fence.

Then observe invitation -> setup/complete -> fresh sign-in. There is no separate
invitation accept request. The initial in-app invitation response is the only
link source: no email sink, staging capture, database token lookup or SQL grant.
An address with a pre-existing account stays pending and receives the opaque
setup answer; only the invitation's own durably recorded subject may resume.
Verify one leaf-school administrator grant and no sibling-school authority.
Complete the real academic/class/learner/attendance smoke; health alone is not
first-school success.

On failed readback, unexpected admission, duplicate grant, leaked link, wrong
scope or failed journey, stop new onboarding and follow the existing signed
narrow/disable/recovery controls. Preserve receipts and audit history; never
rebootstrap or widen a profile to make the smoke pass.

ACCEPT signs only this procedure. The final batch must freeze the exact inputs
and the owner must separately sign each real live-activation receipt. REJECT
approves nothing. No agent performs a transition or signs any receipt here.
