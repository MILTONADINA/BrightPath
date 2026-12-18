VERDICT: FIX — the flutter/deploy integration of batch 80 is sound (no lost or duplicated hunk, no generated file touched, no test weakened), but the deploy runbook and one staging-proof header still state the pre-batch generic refusal for a post-setup accept, contradicting the holder-only ALREADY_ACCEPTED contract this batch introduces.

Scope: `git diff origin/dev...b655076481 -- apps/flutter packages/dart-sdk deploy` (41 files, +5324/-322), BRANCH feature/b80-batch-20261218 @ b6550764815b, BASE origin/dev. Read and grep only for Dart; Flutter not run.

## Findings

1. should-fix — `deploy/selfhost/README.md:622` and `:644` (unchanged by the batch) still say a later/repeat accept answers
   `409 IDENTITY.INVITATION.REFUSED`. In this batch the server (`backend/src/identity/identity-invitation-accept.helper.ts:25,226-233`,
   new `IDENTITY_INVITATION_ALREADY_ACCEPTED`, absent on origin/dev: `git show origin/dev:backend/src/common/errors/error-codes.ts | grep -c INVITATION_ALREADY_ACCEPTED` -> `0`)
   answers the consuming grant holder `409 IDENTITY.INVITATION.ALREADY_ACCEPTED`, and the client
   `deploy/selfhost/staging-proofs/bff-invitation.test.mjs:466` now asserts that code. The operator runbook contradicts the proof it documents.
   setup-grant-contract.test.mjs scans only `.mjs/.cjs/.js/.ts` files, so it cannot catch a Markdown runbook.
2. should-fix — `deploy/selfhost/staging-proofs/bff-invitation.test.mjs:13` header comment still lists
   `-> 409 IDENTITY.INVITATION.REFUSED` for the same-subject accept; the assertion (line 466) was updated, the header was not.
3. note — the client code agrees with the server contract: setup then accept expects 409 + ALREADY_ACCEPTED for the holder
   (bff-invitation.test.mjs:463-467); the platform-administrator invitation step-up is operation-bound (bff-invitation.test.mjs:395-397,
   matching `backend/src/auth/web-credentials/invitation-elevation.helper.ts:40`); staff invitations use the ROLE_GRANT purpose step-up
   (lines 418, 496), which is what the backend requires (no binding for `identity.invitation.issue`).
4. note — fixed staging host: the ADR-012 runners (`apps/flutter/tool/adr012_device_tier.sh:33-40`, `adr012_ios_sim_tier.sh:37-44`,
   `adr012_network_driver.py`) now require `BP_STAGING_ORIGIN` with no default and admit only loopback/.localhost. Remaining default:
   `bff-invitation.test.mjs:24` `BP_STAGING_ORIGIN (default https://bp-staging.localhost:18443)` — pre-existing, not in the diff, local-only name.
5. note — test fixture `apps/flutter/test/sync/fixtures/feature57_native_rows_b_2_before.dart.txt` is NOT the origin/dev copy
   (differs at lines 146, 251): it already carries the sibling branches' FR-010/FR-011 NOT_PROVEN retitles and only lacks the FR-012
   retitle and header. That is the consistent pre-correction state for `fake_sealer_row_credit_guard_test.dart:69-74` (expects [339];
   line 339 is the FR-012 `test(`). `feature57_native_rows_a_before.dart.txt` == origin/dev copy (cmp clean). No lost hunk.
6. note — `apps/flutter/tool/test_adr012_network_driver.py` d7 test resolves `auth.localhost` through real DNS
   (`adr012_network_driver.py:139` getaddrinfo); in this container it errors (`socket.gaierror`, not ValueError). Non-hermetic; environmental here.
   origin/dev's copy is worse in the same container (failures=2, errors=2), so not a regression.
7. note — removed test titles (custodian-run, first-school-smoke, setup-grant-contract x3) are each re-homed under a stronger title;
   per-file `^test(` counts dev->branch: setup-grant-contract 3->6, publication-driver 17->17, custodian-run 12->15, first-school-smoke 7->16.
   Flutter test diffs only retitle FR-007/010/011/012 to NOT_PROVEN (honest downgrade) and add 7 new test files; no assertion removed.
8. note — no `packages/dart-sdk/**` change and no generated Dart (`*.g.dart`, `*.freezed.dart`, l10n generated) in the diff; nothing to regenerate.
   `apps/flutter/lib/core/offline/sync_principal.dart` is new hand-written code.
9. note — duplicate-definition scan over changed .mjs/.dart/.py/.sh (functions, top-level consts, test titles): only `do_*` HTTP handler
   methods in nested classes of test_adr012_network_driver.py; no duplicated hunk.

## Commands (last lines)
- `node --test` the 7 changed deploy/selfhost/tests files + staging-proofs/bff-invitation.test.mjs -> `# pass 72 # fail 1`; the 1 is
  bff-invitation (ENOENT deploy/selfhost/staging/certs/ca.pem: needs the live staging stack, environmental). The 7 deploy/selfhost/tests files: all pass.
- `python3 -m unittest test_adr012_network_driver` (apps/flutter/tool) -> `Ran 21 tests` `FAILED (errors=1)` (finding 6, DNS).
- `cmp` origin/dev rows_a test vs fixture -> clean; rows_b_2 -> differs line 146 (finding 5).

## Mutation proof
- bff-invitation.test.mjs:466 assert changed to `"IDENTITY.INVITATION.REFUSED"` -> `node --test deploy/selfhost/tests/setup-grant-contract.test.mjs`
  exit 1 (`# pass 5 # fail 1`); restored from saved copy (git diff clean) -> exit 0 (`# pass 6 # fail 0`).

## Not checked
- Flutter/Dart: nothing executed (no Flutter SDK); the 7 new Dart tests, the fixture line expectations and the HUD/strip widget
  behaviour were read, not run. ADR-012 shell runners not executed (need device/simulator).
- Generated output: no generated file in scope, so no generator comparison was needed; the Dart SDK was not regenerated against
  backend/openapi.json (out of scope — no SDK change, but backend DTOs changed in the batch: OpenAPI/Dart freshness not confirmed here).
- Backend, portal, scripts, specs, gates, clause-id collisions: outside this verifier's scope.
- deploy/selfhost/backup/restore-drill.sh and practice/*.mjs read only via their tests; no live docker run.
