# Release-restricted rehearsal after hosted-bootstrap integration

Status: BLOCKED before provisioning. This is a source-bound runbook finding, not
a successful deployment, activation receipt or asymmetric-token proof. The
2026-12-08 CTO ruling permits the existing marked practice mechanism only. The
hosted-bootstrap commit `9a597b835c` was integrated before reassessment. See
`docs/evidence/release-restricted-stack-20261208.md` for this session's
commands, results and the separate historical attempts.

## What the integration fixes, and where the runbook still stops

The protected production-mode CLI now exists at
`backend/scripts/bootstrap-hosted-operator.mjs`. It can atomically bind an
already-confirmed provider subject to an unscoped profile, the closed PLATFORM
operator grant and the permanently spent bootstrap audit. This replaces the
previous finding that no production-mode first-operator ceremony existed. It
does not authenticate a release-authority control session or admit a profile.

The exact remaining boundaries are:

1. `backend/src/release-authority/release-authority-control.providers.ts:37-51`
   returns the uninstalled authority when either source is absent; `:59-70`
   injects both sources optionally. Neither token is registered elsewhere in
   `backend/src`. `release-authority.module.ts:80` installs that same factory.
   The protected bootstrap CLI writes grant/profile/audit rows, not providers.
   Calling the actual post-merge control service with that factory refuses
   artifact admission, profile admission and transition with
   `OPERATOR_SESSION_REQUIRED`, before accessing a store. Boot-policy inputs do
   not supply either missing source.
2. `backend/src/release-authority/release-authority-control.controller.ts:64`,
   `:83` and `:102` mount `/release-authority/manifests/admit-artifact`,
   `/admit-profile` and `/transitions`. The typed catalogue instead binds
   `/release-control/admissions` and `/release-control/activations`
   (`backend/src/release-catalogue/release-catalogue.entries.ts:693`, `:722`).
   Exact-binding inspection finds zero entries for those three controller
   routes. A signed artifact does not repair that mismatch.
3. The first-school operation is implemented at
   `backend/src/domain-persistence/tenant-platform-lifecycle.controller.ts:75`,
   but `POST /api/v1/platform/tenants/provision` has zero typed runtime
   catalogue entries. Its product requirement and PLATFORM grant cannot invent a
   binding.
4. `backend/src/identity/invitation-setup-link-delivery.adapter.ts:138-139`
   selects the unconfigured delivery port for every release-restricted runtime,
   including `NODE_ENV=production` with the exact practice marker. The
   post-merge probe returns `failed` without invoking mail or the database. This
   prevents the provisioned school's first-administrator invitation/setup
   ceremony; setting a portal origin or mail transport cannot bypass that
   branch.
5. The shipped practice CLI discards its signers on exit
   (`deploy/selfhost/practice/gen-practice-release-root.mjs:102-109`). It does
   not drive activation. `practice-path-to-enabled.repo-contract.test.ts:65-89`
   supplies test-owned session and context sources; its positive transitions are
   not a deployed driver. `practice-production-signin.repo-contract.test.ts`
   uses stub handlers for the BFF routes. Those tests can prove store/guard
   behavior, not a real provider sign-in, first school or portal session.

Therefore the requested unattended sequence cannot proceed from installed boot
inputs to an ENABLED baseline, admitted provisioning and one signed-in school
administrator through shipped runtime paths. This is missing integration code,
not a request to choose an owner parameter. No nonworking
`release-restricted-up.sh` or `-down.sh` placeholder is supplied. No compose
project was created.

Do not use direct SQL activation, enable development captures, install a test
session authority into production, weaken the practice namespace checks, or
substitute `AUTH_JWKS_VALIDATION=dual`. Real-target refusal of practice material
must stay intact. The existing HS256 staging files are unchanged by these
runbook corrections.

## What the OWNER does on a real target instead

These are OWNER-ONLY instructions, not commands executed by this worker. The
canonical production procedure is `docs/deployment/HOSTED_BOOTSTRAP.md`. A real
target never trusts the practice root or its receipts.

1. Root creation and custody: use an offline owner-controlled signing device.
   For a file-backed ceremony, with `OWNER_OFFLINE_DIR` an existing private
   directory outside every checkout and deployment runner:

       umask 077
       openssl genpkey -algorithm ED25519 -out "$OWNER_OFFLINE_DIR/release-root.pem"
       openssl pkey -in "$OWNER_OFFLINE_DIR/release-root.pem" -pubout -outform DER -out "$OWNER_OFFLINE_DIR/release-root.spki.der"
       openssl base64 -A -in "$OWNER_OFFLINE_DIR/release-root.spki.der" -out "$OWNER_OFFLINE_DIR/release-root.spki.base64"

   Back up the private key under the owner's offline custody/recovery procedure.
   Generate separate profile/artifact signing keys under that same ceremony;
   give each only its reviewed policy roles. Ship public keys only. Never copy
   any private key into the repository, a container, CI or hosting settings.

2. Prepare unsigned boot/artifact bytes from the exact build and reviewed public
   request (the request supplies real target, public keys, quorum and owner
   inputs; the generator must not choose them):

       node backend/scripts/hosted-release-root.mjs prepare "$PUBLIC" "$OWNER_PUBLIC_REQUEST"

   Inspect each emitted body and its canonical domain-separated payload. The
   owner signs, separately, with the root and artifact keys:

       node backend/scripts/hosted-release-root.mjs show "$PUBLIC/boot-receipt.payload"
       openssl pkeyutl -sign -rawin -inkey "$OWNER_ROOT_KEY_FILE" -in "$PUBLIC/boot-receipt.payload" -out "$PUBLIC/boot-receipt.signature"
       node backend/scripts/hosted-release-root.mjs envelope "$PUBLIC/boot-receipt.body.json" "$PUBLIC/boot-receipt.signature" "$ROOT_KEY_ID"
       node backend/scripts/hosted-release-root.mjs show "$PUBLIC/artifact-manifest.payload"
       openssl pkeyutl -sign -rawin -inkey "$OWNER_ARTIFACT_KEY_FILE" -in "$PUBLIC/artifact-manifest.payload" -out "$PUBLIC/artifact-manifest.signature"
       node backend/scripts/hosted-release-root.mjs envelope "$PUBLIC/artifact-manifest.body.json" "$PUBLIC/artifact-manifest.signature" "$ARTIFACT_KEY_ID"

   Install independently reviewed public pins and public files as described in
   HOSTED_BOOTSTRAP sections 2 and 3; do not derive approval from bundle claims.
   `node backend/scripts/hosted-release-root.mjs verify backend/release-root`
   verifies those inputs but explicitly does not activate a profile.

3. Profile and widening receipts are separate owner acts, not boot signatures.
   `hosted-release-root.mjs prepare` emits only boot/artifact payloads, not the
   reviewed profile contract or transition receipt payloads. There is currently
   no shipped end-to-end preparation/submission command for those missing steps.
   Once independently reviewed canonical payloads exist, the signing commands
   themselves are:

       openssl pkeyutl -sign -rawin -inkey "$OWNER_PROFILE_KEY_FILE" -in "$REVIEWED_PROFILE_PAYLOAD" -out "$PROFILE_SIGNATURE_FILE"
       openssl pkeyutl -sign -rawin -inkey "$OWNER_ROOT_KEY_FILE" -in "$REVIEWED_WIDEN_RECEIPT_PAYLOAD" -out "$WIDEN_RECEIPT_SIGNATURE_FILE"

   These environment variables name owner-supplied files, not generated outputs
   that this runbook claims already exist. The profile uses PROFILE_SIGNER;
   widening requires the root-class OWNER_APPROVER under ADR-007 D-CP-4. Its
   receipt binds the exact target, manifest, edge, intent and validity window
   (`backend/src/release-authority/owner-receipt.helper.ts:19-30`). Never sign
   pretty JSON or an arbitrary digest instead of `signingPayload` bytes. No
   signature, including a real owner's signature, installs the missing runtime
   session/context sources or fixes the catalogue bindings above.

## Explicit NOT RUN inventory

- Asymmetric compose overlay, key generation and gateway/Storage JWT settings:
  NOT IMPLEMENTED in this blocked continuation.
- First empty-stack migration replay, buckets, protected operator bootstrap,
  profile activation, tenant/school provisioning and administrator BFF sign-in:
  NOT RUN against a Docker stack.
- Backend AND Storage rejection status codes for HS256, `alg: none`, same-kid
  wrong key, expiry and audience: NOT RUN. No network token evidence recorded.
- Signing-key rotation and a verified rotation runbook: NOT RUN / NOT WRITTEN.
- Each-role BFF sign-in/read/write, upload/download and stack health: NOT RUN.
- Release-restricted Playwright groups: NOT RUN, stack prerequisite gap, not an
  observed product/test failure. No test was changed to force a pass.
- Two unattended from-zero runs, teardown of the first and running second
  project: NOT RUN. No project name, origin URL or tester sessions exist.

The owner-command list is not a substitute for a working stack. Reassess the
exact boundaries above after their implementation; then implement and exercise
the asymmetric/token/rotation and two-project requirements without weakening any
authority rule.
