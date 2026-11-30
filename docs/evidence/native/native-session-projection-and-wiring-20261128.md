# Native session projection and wiring (2026-11-28)

Follows `docs/evidence/native/native-logout-port-20261128.md` (commit
`d9b9b0ac62`). Scope: ADR-012 sections 4 (4.1, 4.5, 4.6) and 7.1, CI-tier
rows F8, F10 (client half), F16. This record does not change ADR-012 or its
status, adds no custody-evidence marker, enables no native release profile
and adds nothing to `approvedNativeCustodyProfiles`. The kill switch still
refuses native sign-in. `origin/dev` had not moved past this clone's base
(`git log HEAD..origin/dev` was empty), so nothing was merged.

## 1. The generated projection

Rule for adding an operation to `brightpath_mobile_api`:
`scripts/mobile-dart-sdk.sh` runs
`scripts/mobile-dart-sdk/extract-mobile-openapi.mjs`, which copies only the
routes it names out of `backend/openapi.json`. Each named route is looked up
by exact method, path and `operationId` (`operationAt`), checked by a
validator, added to `operations` (so the schemas it references are
collected), and published under `paths`. The extractor test
(`extract-mobile-openapi.test.mjs`) pins the route list. The generated tree
is then produced only by `bash scripts/mobile-dart-sdk.sh --write` and
checked by `--check`, which CI gate [27] of `scripts/ci-local-gates.sh` runs.
No pinned digest of the mobile projection exists, so none needed updating.

Added (all published by the backend with class-validator DTOs in
`backend/src/auth/dto/native-session.dto.ts`):

| operationId | route | request DTO | security |
| --- | --- | --- | --- |
| `NativeSessionController_bind` | `POST /api/v1/auth/native/session/bind` | `NativeBindDto` (`@Equals(1)`, `@Matches` generation, both optional) | `supabase-jwt` |
| `NativeSessionController_logout` | `POST /api/v1/auth/native/session/logout` | `NativeLogoutDto` (`@IsUUID sessionId`) | `supabase-jwt` |
| `NativeSessionController_revoke` | `POST /api/v1/auth/native/session/revoke` | `NativeRevocationDto` (`@IsUUID sessionId`, `@Matches capability`) | none |

The validator fails closed if bind or logout stop requiring `supabase-jwt`,
if revoke starts publishing any security requirement, if an `operationId`
changes, if a required DTO field is dropped, or if the response stops being
the expected envelope.

Generated files changed by `--write` (no hand edits):
`.openapi-generator/FILES`, `lib/brightpath_mobile_api.dart`, `lib/src/api.dart`,
`lib/src/serializers.dart`, `lib/src/serializers.g.dart`; new
`lib/src/api/auth_api.dart` and, each with its `.g.dart`,
`lib/src/model/native_bind_dto.dart`, `native_bind_response_dto.dart`,
`native_capture_lease_dto.dart`, `native_logout_dto.dart`,
`native_revocation_dto.dart`, `native_revocation_response_dto.dart`,
`native_session_controller_bind200_response.dart`,
`native_session_controller_logout200_response.dart` (all under
`packages/dart-sdk/mobile/`). Generated revoke carries `'secure': []`.

## 2. Wiring

Transport. ADR-012 4.6: "The access token goes only to requests where the
interceptor's NestJS transport check is true. A request never carries both a
cookie and a Bearer token (ADR-005)." `apps/flutter/AGENTS.md`: "One native
session authority owns provider credentials through one platform-backed
secure adapter, exposing them only to authenticated NestJS transport."

- `lib/core/auth/generated_native_session_port.dart`
  (`GeneratedNativeSessionPort`) calls the generated `AuthApi`. Bind and
  logout use the shared `ApiClient` Dio, so the real `AuthInterceptor` is the
  only thing that attaches the Bearer. The port never reads or holds the
  token. It reads only the provider session id, through
  `NativeSessionAuthority.currentProviderSessionId()`, to find the capability
  entry.
- Revoke uses `capabilityOnlyTransport()` (`native_session_binding.dart`): a
  new Dio with no interceptor, no redirects and a validated HTTPS base. It
  has no way to get a Bearer.
- `HttpNativeLogoutPort` and its private Dio are removed. Its tests were
  ported to `generated_native_session_port_test.dart`, keeping every claim.

Bind. ADR-012 7.1: "NestJS issues it at each successful bind". The ADR does
not name a call site. Bind now runs once, after a successful ceremony, inside
`gatedPrimaryAuthentication` (`auth_actions.dart`), through
`NativeSessionAuthority.bindAfterSignIn(port)`. That method refuses when the
kill switch is off. `AuthNotifier.signIn` passes `nativeLogoutPortProvider`.
A failed bind returns false and does not undo the sign-in, so deferred
revocation is then unavailable (the port contract already says this).

Logout. ADR-012 7.1: "online: call a new authenticated native backend
logout ... A timeout, 5xx, dropped connection or malformed reply is
indeterminate and is handled as pending, exactly like offline". The
existing `NativeLogout.run` order is unchanged: the server call goes first,
then the purge, which runs in a `finally`. The logout request sets the
interceptor's existing loop guard (`extra: {'retried': true}`), so a 401
causes no refresh and nothing is sent again.

Offline. ADR-012 7.1: "offline or indeterminate: complete the local purge and
write the tombstone ... At next connectivity the app sends it to a dedicated
revocation endpoint with no Bearer token and no cookie". The ADR names the
mechanism: the revocation capability and `flushPendingRevocations`. No queue
was invented. When `isOnlineProvider` is false, the port sends nothing.

Kill switch. `nativeLogoutPortProvider` returns `UnbuiltNativeLogoutPort`
while `NativeSessionAuthority.instance.activationEnabled` is false.
`runNativeSignOut` also skips the provider sign-out then.

## 3. Finding: generated `protocolVersion` is a string

The generated `NativeBindDtoProtocolVersionEnum.n1` is built with
`@BuiltValueEnumConst(wireName: r'1')`, so it serializes as `"1"`. The
backend validates `@Equals(1)`. The bind therefore omits the optional
`protocolVersion`. A first test run caught this
(`Actual: {'protocolVersion': '1'}`). Fixing the generated enum is a backend
OpenAPI or generator-template question and was not done here.

## 4. Proof and what could not run

The proofs use the real authority, the real interceptor, the real port and
the real `NativeLogout`, with a recording HTTP adapter.
`test/core/auth/adr012_native_session_wiring_test.dart` (11 tests) covers
bind after sign-in, online logout, 401, 500, timeout, dropped connection,
offline, revoke with no bearer, an isolated-transport control, and the kill
switch off. It passes together with `generated_native_session_port_test.dart`
(31 tests in total) and `fr_015_018_transport_trust_all_connections_test.dart`.

Mutation proofs, each restored with `git show HEAD:path > path`:

1. Remove `extra: _singleShot`: the 401 case fails, "no provider refresh at
   logout".
2. Send revoke on the authenticated Dio: the revoke-without-bearer case fails.
3. Drop the `!isOnline()` gate: the offline case fails.
4. Drop the bind after sign-in: the bind case fails.

Blocked. This clone has no Drift `build_runner` output:
`apps/flutter/lib/**/*.g.dart` is gitignored and absent, and the job forbids
running `build_runner`. As a result:

- `flutter test test/core/auth test/core/api` gave 287 passed and 30 failed
  to load. All 30 failures cite `Error when reading
  'lib/core/database/...g.dart'`. The F-series files among them did not run
  here: F2/F4, F3, F8 via AuthNotifier, `f8_logout_purge_test`, F9, FR-022,
  FR-023, F16 `adr012_bearer_host_rule_test`, and `intent_bind_lease_test`.
- `flutter analyze` reports 1432 issues. The changed files contribute none,
  except the pre-existing Drift-caused errors in `f8_logout_purge_test.dart`.
- The `nativeLogoutPortProvider` selection and the provider-sign-out skip in
  `runNativeSignOut` are not exercised by a test here: `auth_sign_out.dart`
  imports the Drift-backed feature screens.
- `bash scripts/semgrep-invariants-ratchet.sh` did not finish within the
  tool time limit, so it was not run to completion. Its rules are TypeScript.

Other checks that ran: `node scripts/verify-session-custody-claims.mjs`
reports `custodyAccepted=false` and `nativeReleaseEnabled=false`.
`scripts/check-flutter-transport-trust.mjs`,
`scripts/test-flutter-workflow-guards.sh` and the god-files sub-gate pass.

Commits: `4162f4a4cc` is the projection (extractor plus generator output).
`b2763c8c04` and `fd9fa8a127` are the wiring: a failed `git add` left the
first of the two with only the removal and the rename, so it does not build
alone. `87848e741a` is the proof tests. This record is a separate commit.

## Open questions

1. Run `flutter test test/core/auth test/core/api` and `flutter analyze` in
   a clone with Drift output generated (the canonical CI), to cover the
   F-series files listed above.
2. Should the generated `protocolVersion` enum be made numeric (backend
   OpenAPI or generator template) so the client can send it?
3. ADR-012 7.1 records "Open (CTO 2026-11-20): The mechanism for deferred
   provider revocation is undecided". The backend revoke answers
   `providerRevocation: PENDING` today, so a deferred revoke is never fully
   acknowledged, and the tombstone and capability stay pending.
