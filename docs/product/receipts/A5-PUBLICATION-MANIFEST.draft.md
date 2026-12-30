# Amendment 5 — publication manifest signing packet

Status: ACCEPTED BY THE OWNER 2026-12-18 CST — SIGNED (document decision only; activates nothing).

Draft status before the decision: DRAFT — NOT ACCEPTED, NOT SIGNED. No runtime manifest is issued.

## Exact artifact sequence

1. Accept Amendment 5, TRUST-R5 and the exact OWNER-INVITE-002 contract.
2. Freeze and verify the final batch. Recompute the operation catalogue,
   catalogue digest, backend artifact digest, response evidence and all eight
   measured TCB component digests, including MANIFEST_VERIFIER. Do not reuse the
   old verifier pin after changing its pre-principal leaf or execution adapter.
3. Rebind PROFILE-R2 to those exact reviewed bytes and close its signature
   prerequisites through the governed review process. The current unsigned
   receipt, stale pins or an open section 8 cannot be signed as launch approval.
4. The owner signs the actual artifact manifest for the exact built backend,
   using the artifact key admitted by the installed boot policy. An SSH-signed
   document receipt from sign-owner-receipt.py is NOT an artifact signature.
5. Construct a non-boot PUBLICATION profile manifest for the exact deployment
   target. It replaces the enabled three-only baseline through Amendment 4's
   existing release-control operations; never alter the boot-installed baseline
   to include setup. Retain sign-in, refresh and logout. Include setup_complete
   only with its reviewed execution binding and BFF channel. Include the exact
   platform invitation operation only under OWNER-INVITE-002's reviewed scope
   contract. No wildcard, family, role label or neighbouring binding suffices.
6. Bind the manifest's exact enabled operation set, requirement/evidence tuples,
   dependencies, credential channels, target, validity interval, artifact,
   catalogue and TCB digests, and the approved profile receipt. The owner signs
   its canonical payload with the admitted profile key. Admit it DISABLED,
   verify the returned immutable receipt and reconcile the same intent.
7. Obtain the separate target-specific live-activation receipt described by
   A5-ACTIVATION-STEP.draft.md. Perform only the authorized state transitions; a
   document acceptance never performs them.

## No invented signing inputs

No target id, school id, environment, validity window, artifact digest, manifest
digest, signature or live receipt is fabricated in this draft. They must come
from the frozen final batch and the owner's installed deployment root. Until
they exist, no runtime payload is signature-ready. The hosted runbook section 7
owns the existing artifact payload/envelope commands; section 11 owns
authenticated release-control admission, step-up and transitions.

The owner may ACCEPT this procedure now, not an unspecified runtime manifest.
The signing tool must say so in its exact receipt preview. Every actual runtime
payload needs its own reviewed bytes and key ceremony; this design acceptance
cannot be passed to a runtime verifier as if it were a manifest signature.

Recovery start/complete, principal bind, system mail, separate invitation
accept, legacy setup/recovery, and native channels remain disabled unless
separately implemented, evidenced and explicitly admitted. A5 names ids; it does
not require enabling all four at once or waive their separate readiness
conditions.
