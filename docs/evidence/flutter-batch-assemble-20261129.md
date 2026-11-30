# Flutter batch: native session packages assembled on the dev tip (2026-11-29)

Roadmap item #35. Branch `feature/batch-native-session-20261129`, from
`origin/dev` (303ffe12e9). Integration only: nothing was redesigned. ADR-012
stays Proposed; no `Custody-Evidence: INV-SEC-022` marker was added;
nothing was signed. `approvedNativeCustodyProfiles` is unchanged.

## Commits brought in (cherry-pick, in this order, 17 commits, no conflicts)

Source 1, `w-native-session-wiring-followups-1128` (13 commits, oldest first):

    d9b9b0ac62 docs(evidence): measure the unwired native logout port
    4162f4a4cc feat(mobile-sdk): project the native session operations into brightpath_mobile_api
    b2763c8c04 feat(flutter): wire native bind and logout through the generated client
    fd9fa8a127 feat(flutter): add the generated native session port and its wiring
    87848e741a test(flutter): prove native bind/logout/revoke wiring by behaviour
    311fe78382 docs(evidence): record the native session projection and wiring
    cba4455b8b test(flutter): independently verify the native session wiring
    712f0f228d fix(dart-sdk): serialise numeric enums as numbers in the mobile SDK
    14f586b9a3 fix(flutter): send protocolVersion 1 as a JSON number on native bind
    b8750f623f test(flutter): prove every branch of runNativeSignOut's provider sign-out skip
    ba9aeb519b docs(flutter): restore the words fd9fa8a127 dropped from the F4/D4 doc comment
    341e4ee54b style(backend): prettier layout for the native bind protocolVersion wire spec
    808e93fc4b docs(evidence): record the native session wiring follow-ups and the failed-bind owner question

(New hashes differ after cherry-pick; the list gives the source hashes.)

Source 2, `w-native-failed-bind-refuse-1128`: 4cb4d77f59, a6dda5a414,
d6f762272f, c2580bf63c.

Checks that the sources overlap as expected:

- `git log origin/dev..pkg/projection` (`w-native-session-projection-and-wiring-1128`)
  is the first six commits above (d9b9b0ac62 .. 311fe78382). pkg/wiring
  contains all of them.
- The verifier clone `w-verify-native-session-wiring-1128` adds exactly one
  commit beyond the projection, cba4455b8b, which is already in source 1.
  No extra test commits to bring.
- `pkg/bind` has pkg/wiring as an ancestor; its four own commits are the
  four named in the task.

## Skipped as already merged

Source 3, `w-native-logout-port-1128`: `git cherry origin/dev pkg/logout`
printed `+ d9b9b0ac62`, so its single commit is not on dev. It is the same
commit already picked as the first commit of source 1, so nothing further
was picked from it.

## Conflicts and resolutions

None. Every cherry-pick applied cleanly. The backend change in the packages
is one new spec only (`backend/src/common/validation/native-bind-protocol-version-wire.spec.ts`);
no `backend/src/auth/native-session*.ts` file was touched, so dev's two
reviewer fixes (replayed logout; capability after administrator ending must
not record a second ACCEPTED ending) are unchanged.

Scope note: the SDK projection commits also change
`scripts/mobile-dart-sdk/extract-mobile-openapi.mjs` and its `.test.mjs`
(outside apps/flutter, packages, backend, docs). They are part of the
finished packages and the generated SDK needs them, so they were kept as
picked. This needs a reviewer's eye.

## Test results

Gitignored generated files (`lib/**/*.g.dart`) were missing in the fresh
clone, so `flutter analyze` first reported 1433 issues. No picked commit
changed a Drift table; build_runner was run once only to materialise the
ignored output (`git status` stayed clean, nothing generated is committed).

- `flutter analyze`: `No issues found! (ran in 17.0s)`
- The ten test files the picks add or change: `All tests passed!` (104 tests)
- `flutter test -j 2 test/` (full): `13:31 +4664: All tests passed!`
- backend `npx jest src/auth --maxWorkers=2`: 325 suites, 3667 tests passed.
- backend `tsc --noEmit`: one error, in a file this branch does not touch
  (`src/tenancy-lifecycle/tenancy-lifecycle-shape.spec-helper.ts(25,14)`,
  TS2352). The first run ran out of heap; the second used a 10 GB heap. The
  gate says 0 errors, so this is NOT met. It is not caused by this branch
  (no diff in `backend/src/tenancy-lifecycle`); not verified against a bare
  dev tip.
- `node scripts/check-spec-traceability.mjs`: `PASS`
- `gitleaks git --redact --log-opts "origin/dev..HEAD"`: no leaks found.

## Roadmap #35 open code items

Closed by this branch:

- Native bind/logout/revoke are wired through the generated
  `brightpath_mobile_api` client (`generated_native_session_port.dart`,
  `native_session_sdk_bridge.dart`) and the hand-written HTTP logout port is
  removed.
- A failed bind no longer leaves a half-signed-in device; an unbound provider
  credential is purged at cold start (`auth_actions.dart`,
  `native_unbound_session.dart`). Amendment A2 is drafted, unsigned.

Remaining (none is built here):

1. O10 re-bind of never-sent intents after the same principal and scope sign
   in again. Would go in `apps/flutter/lib/core/offline/intent/intent_bind_lease.dart`
   (with `intent_generation_fence.dart`). Specified at
   `docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md:352-364` (decision
   row O10 at `:588`; activation prerequisite at `:615`). Needs an owner
   decision and a clause first.
2. Explicit `AndroidOptions` and StrongBox request. Would go in
   `apps/flutter/lib/core/auth/app_secure_storage.dart` (`appSecureStorage`
   passes only `iOptions`; `resolveCustodyAdapter` compares `aOptions`).
   Specified at `ADR-012-NATIVE-SESSION-CUSTODY.md:204-206`.
3. Foreground purge of an existing entry on a software-only phone. Would go in
   `apps/flutter/lib/core/auth/legacy_session_migrations.dart` /
   `native_session_restore.dart` (restore and rotation are not gated by the
   key-hardware level), using `NativeKeyHardware`
   (`native_key_hardware.dart`). Specified by ADR-012 decision O4 at
   `ADR-012-NATIVE-SESSION-CUSTODY.md:582` and `:204-209`; the gap is
   recorded at `docs/evidence/native/adr-012-d4-nokia61plus-20261127.md:130-140`.
   The ADR leaves the purge-versus-keep choice to the owner.
