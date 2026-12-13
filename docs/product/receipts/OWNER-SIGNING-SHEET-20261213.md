# Owner signing sheet — first-school onboarding, 2026-12-13

Status: remaining packet UNSIGNED. No agent signs, activates, deploys or reads an owner's key.

The merged integration head includes the owner's existing A5 acceptance,
commit `1a1a1f2b28`. This packet does not create or repeat that signature.

Run from the reviewed BrightPath checkout in your own interactive terminal.
`OWNER_ALLOWED_SIGNERS_FILE` is the absolute path to your existing
allowed-signers file; supply that path yourself. The tool checks your registered
identity and public-key configuration and verifies each signed local commit. It
neither pushes nor opens a PR. The tree must be entirely clean at each
signature. Read every `show` preview and its SHA-256 before choosing ACCEPT or
REJECT.

## Exact order

1. Amendment 5: inspect the existing owner acceptance of the four named pre-principal ids and setup-complete as
   row 11 acceptance. This does not admit separate invitation accept, mail,
   legacy setup/recovery, or change the three-operation boot baseline.

   ```sh
   python3 scripts/sign-owner-receipt.py A5 show
   # Already signed by the owner; do not run ACCEPT again.
   ```

2. TRUST-R5: the bounded TRUST-R4 successor for those four ids. It does not
   supply missing implementation, a credential channel or activation evidence.

   ```sh
   python3 scripts/sign-owner-receipt.py TRUST-R5 show
   python3 scripts/sign-owner-receipt.py TRUST-R5 ACCEPT --allowed-signers "$OWNER_ALLOWED_SIGNERS_FILE"
   ```

3. OWNER-INVITE-002: the exact platform administrator-invitation contract,
   including the first-response in-app link, fixed publication admission,
   server-validated tenant/leaf, no pre-existing-subject binding and durable
   retry/reissue lineage. Review its explicit in-app-only exception to A5's
   blanket mail prerequisite. It admits no mail and is not a boot bypass.

   ```sh
   python3 scripts/sign-owner-receipt.py OWNER-INVITE-002 show
   python3 scripts/sign-owner-receipt.py OWNER-INVITE-002 ACCEPT --allowed-signers "$OWNER_ALLOWED_SIGNERS_FILE"
   ```

4. Review and accept the manifest and activation PROCEDURES. These two commands
   sign document decisions only. They are NOT artifact/profile-key signatures
   and NOT a target-specific live-activation receipt.

   ```sh
   python3 scripts/sign-owner-receipt.py A5-MANIFEST show
   python3 scripts/sign-owner-receipt.py A5-MANIFEST ACCEPT --allowed-signers "$OWNER_ALLOWED_SIGNERS_FILE"
   python3 scripts/sign-owner-receipt.py A5-ACTIVATION show
   python3 scripts/sign-owner-receipt.py A5-ACTIVATION ACCEPT --allowed-signers "$OWNER_ALLOWED_SIGNERS_FILE"
   ```

5. Only AFTER the final batch freezes the catalogue, artifact, verifier/TCB,
   evidence and source bytes, engineering/review must rebind PROFILE-R2 and
   close its section 8 prerequisites. Never sign stale bytes or bypass a
   `Signable now: NO` refusal. Then, and only then:

   ```sh
   python3 scripts/sign-owner-receipt.py PROFILE-R2 show
   python3 scripts/sign-owner-receipt.py PROFILE-R2 ACCEPT --allowed-signers "$OWNER_ALLOWED_SIGNERS_FILE"
   ```

For rejection, use the same item and `REJECT` instead of `ACCEPT`, inspect its
preview and type only its displayed phrase. No agent executes either mode in
this checkout. Throwaway-key tests exercise both decisions only in isolated
fixture repositories.

## Runtime signatures still needed

The procedures enumerate, but do not manufacture, these separate artifacts:

- The built backend artifact manifest, with the final catalogue digest, response
  evidence and all eight TCB component digests; sign its canonical payload with
  the admitted artifact key using HOSTED_RUNBOOK section 7.
- The exact non-boot PUBLICATION manifest for the installed deployment target,
  retaining sign-in/refresh/logout and naming only the ready first-school setup
  and platform-invitation operations, their dependencies, BFF credential
  channel, approved evidence, target and validity interval. Sign with the
  admitted profile key, admit DISABLED and read back its immutable receipt.
- The owner's written live-activation receipt for THAT manifest, target and
  artifact, followed by the existing fresh-step-up, CAS/fence-protected
  release-control transitions and exact readback (HOSTED_RUNBOOK section 11).

No target id, window, digest, runtime payload, signature or receipt is invented
here. Those signatures cannot be prepared over unspecified final-batch bytes. A
signature on any procedure above cannot stand in for them. A5 alone enables
nothing; all named prerequisites remain binding.

## What remains disabled

Until accepted contracts plus those frozen runtime artifacts and activation:
platform invitation and setup completion remain refused. The original boot
baseline stays exactly three operations. Separate identity/invitations/accept,
legacy setup/recovery, recovery mail, principal bind's unimplemented handler,
system mail, unrelated MFA and native channels gain no authority from this pack.
PROFILE-R2's unresolved prerequisites are not waived. First-school proof still
requires a real post-admission invitation -> setup/complete -> fresh sign-in,
one leaf-school administrator grant, and the runbook's school-workflow
readbacks. Local tests or a driver's return are not production onboarding.
