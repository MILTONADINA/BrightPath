# Independent verification: native session operations in the generated mobile client, and bind/logout wired through it (2026-11-28)

Verifier: independent worker, disposable clone. Commits under review:
`4162f4a4cc` (projection), `b2763c8c04` + `fd9fa8a127` (wiring), `87848e741a`
(tests), `311fe78382` (builder record,
`docs/evidence/native/native-session-projection-and-wiring-20261128.md`).
Read against ADR-012 sections 4 and 7, rows F8, F10, F16-F18 and Amendment A1.

Nothing here enables native sign-in. ADR-012 stays `Proposed`;
`approvedNativeCustodyProfiles` stays `<String>{}`
(`apps/flutter/lib/core/auth/native_custody_activation.dart:28`); no
custody-evidence marker was added. The reviewed range changes no ADR, no
activation file and no approval file. `node scripts/verify-session-custody-claims.mjs`
reports `custodyAccepted=false` and `nativeReleaseEnabled=false`.

## Verdict: ACCEPT_WITH_CHANGES

Every claim the builder made that I could test held. The test suite and the
analyzer are green with Drift output generated. Four of the five things that
need to change are gaps in the record or the wiring, not false claims. The
fifth (failed bind, item 1 below) is a state the ADR does not name, so the
owner has to decide it before activation.

Required changes (none is a regression while the kill switch is off):

1. **Failed bind state (owner decision, before activation).** When bind fails
   (5xx, timeout, dropped connection or a malformed reply) the device stays
   signed in and has no backend session id and no revocation capability. Then
   an online logout sends **nothing**: the port returns `indeterminate`
   because it has no binding (`generated_native_session_port.dart:97`). The
   deferred revoke has no capability to send, so the remote session stays
   live until the provider timebox or inactivity bound (O2). ADR-012 does not
   name this state. 7.1 says only "NestJS issues it at each successful bind",
   and section 8 has no row for a failed bind. The builder's "does not undo
   the sign-in" is a choice, not an ADR rule. Options: retry the bind before
   the first authenticated use, refuse to finish sign-in (sign out) when bind
   fails, or add a section 8 row naming the state and its residual risk.
   Pinned as current behaviour by the verification test cases "a bind answered
   serverError/timeout/dropped ...". A bind answered 401 ends signed out (one
   refresh, no usable credential, local purge).
2. **The builder's open question 1 is now closed.** The full suite and analyzer
   ran with Drift output (below). Its "Blocked" paragraph is superseded by
   this record.
3. **Doc slip in `auth_actions.dart`.** `fd9fa8a127` dropped the words
   "provider call," from the F4/D4 doc comment, so it now reads "refuses the
   same way, before the / with reason keyHardwareNotAdmitted". Restore the
   words. This is comment-only and was not changed here.
4. **The generator's numeric enums (item 5 below).** Fix the dart-dio
   built_value enum output for numeric enums so `protocolVersion` can be
   sent.
5. **Not proved by any test in either commit.** `runNativeSignOut` skips the
   provider sign-out while the kill switch is off. The provider *selection* is
   now proved (below). The skip is not, because exercising it needs the full
   `Ref` composition (sync queue, push, wipe).

## 1. The projection is generator output only

- `bash scripts/mobile-dart-sdk.sh --check` printed
  `PASS: mobile Dart SDK matches backend/openapi.json (OpenAPI Generator 7.20.0 + build_runner)`.
- `node --test scripts/mobile-dart-sdk/extract-mobile-openapi.test.mjs`: 18
  pass, 0 fail.
- Outside `packages/dart-sdk/mobile/**`, the only allowlist change in the range
  is `scripts/mobile-dart-sdk/extract-mobile-openapi.mjs`: the three entries
  `NativeSessionController_bind`, `_logout` and `_revoke` (with the validator
  `validateNativeSessionOperation`). `backend/` is unchanged in the range.
- In `backend/openapi.json`, `NativeBindDto` (both fields optional;
  `protocolVersion` `type: number, enum: [1]`) is backed by `@IsOptional()
  @Equals(1)`. `NativeLogoutDto` (`required: [sessionId]`) is backed by
  `@IsUUID()`. `NativeRevocationDto` (`required: [sessionId, capability]`) is
  backed by `@IsUUID()` and `@Matches(NATIVE_CAPABILITY_PATTERN)`. All are in
  `backend/src/auth/dto/native-session.dto.ts`.
- `// ignore` lines: `// ignore: unused_import` appears in all four generated
  API files (`auth_api.dart` and the existing `attendance_api`, `grades_api`,
  `events_api`). It comes from the project template
  `scripts/mobile-dart-sdk/templates/serialization/built_value/api/imports.mustache:4`.
  `// ignore_for_file: unused_element, unused_import` comes from
  `scripts/mobile-dart-sdk/templates/model.mustache:6`. Both templates predate
  the range (last changed in `fa097efd15`), and the same lines are in
  `grades_api.dart` and `create_grade_dto.dart` at the base `d9b9b0ac62`.
  These lines are not hand edits, and `--check` reproduces them.

## 2. Transport

- Bind and logout go through the real `ApiClient` composition
  (`TransportTrustInterceptor` + `AuthInterceptor`). Both reach only the
  scheme, host and port of `configuredApiBaseUrl()`, with no userinfo, the
  interceptor's Bearer and `X-BrightPath-Surface: app-flutter`.
- A NestJS redirect over the **real dart:io client**: a 303 on bind and on
  logout to a look-alike suffix host, a subdomain of the API host, the parent
  domain, another port, or a userinfo URL does reach that target, but without
  the Bearer. The userinfo target receives dart:io's own `Basic` header built
  from the URL's userinfo, not the Bearer. Control: a same-origin 303 keeps the
  Bearer. A 302 or 307 on the POST is not followed at all. The `https -> http`
  downgrade cannot be expressed over a plain-HTTP loopback; it stays covered at
  the interceptor level by `test/core/api/adr012_bearer_host_rule_test.dart`
  (F16, "scheme downgrade to http").
- Revoke (`capabilityOnlyTransport`, real dart:io): a 302, 303 or 307 is
  never followed. The one request carries no `Authorization` and no `Cookie`,
  even while the authority holds a live credential and the server sets a
  cookie. A retried deferred revoke (`flushPendingRevocations`, first 500,
  then acknowledged) is bare on both attempts. After the ack, the capability
  and the tombstone are deleted.
- Method: the redirect cases route the production `IOHttpClientAdapter`
  through a loopback proxy (`HttpClient.findProxy`), so any host name can be
  answered. The capability transport is built by the production
  `capabilityOnlyTransport` and only its base is moved to plain HTTP. TLS is
  F19's concern and is not tested here.

## 3. Logout order and failure (ADR 7.1)

- Proved by the builder's tests, re-run here (`adr012_native_session_wiring_test.dart`,
  11 pass). Online: one logout carrying the still-valid Bearer, sent before
  the purge (`atSend == [true]`). For 200, 401, 500, timeout and a dropped
  connection: exactly one attempt, no refresh, full purge, and the capability
  kept for the deferred revoke. Offline: nothing sent, tombstone written,
  purge.
- Added here: a **logout during a real provider refresh in flight** (the real
  `NativeSessionRefresh` raw path, with the provider held until after the
  purge). One logout is sent with the original Bearer and the result is
  `revoked`. The late refresh throws `SessionRefreshUnavailable`, because the
  entry changed under it. Afterwards `accessTokenForTransport()` is null,
  there is no `sb-` key, the rotated refresh token is stored nowhere, and
  nothing is re-sent.
- Added here: a **second logout** after the purge sends nothing and holds
  nothing.
- Search for a "cleared first, then sent without it" ordering. `NativeLogout.run`
  calls the port before the `finally` purge (`native_logout.dart:89,106-108`),
  and the port returns early, sending nothing, when no provider session id is
  readable (`generated_native_session_port.dart:92-93`). One ordering remains,
  and it is now proved by a test: another path (for example an interceptor 401
  hard-out on a concurrent request) clears the credential *between* the port's
  read and the interceptor's `onRequest`. The logout then goes out with no
  Bearer. On the way, the interceptor asks the authority for one refresh
  (its rule for a missing in-memory token), and the purged entry yields
  nothing usable. The backend refuses a Bearer-less logout
  (`if (!token) throw nativeDenied()`), and the loop guard stops a refresh or
  re-send on the 401. The purge still completes, and the result is pending
  with the tombstone and capability kept. No credential leaks. I found no
  ordering that skips the purge.

## 4. Bind

- Bind runs only through `NativeSessionAuthority.bindAfterSignIn`, after the
  ceremony succeeds (`auth_actions.dart`). A failed ceremony binds nothing
  (builder test).
- Kill switch off (the real default) through the **production provider**:
  `nativeLogoutPortProvider` yields `UnbuiltNativeLogoutPort`. Sign-in throws
  `NativeSignInUnavailable` with no ceremony. Bind, logout and revoke send
  nothing, and neither the `ApiClient` adapter nor the rig adapter records a
  request. Control: with the switch forced on, the provider yields
  `GeneratedNativeSessionPort` on the same `ApiClient.dio`.
- Custody: the backend session id and capability go only to the secure
  adapter (`native_revocation_capability.<providerSessionId>`).
  SharedPreferences stays empty, and no `debugPrint` line during a bind
  contains the session id or the capability.
- Failed bind: see required change 1. The ADR names no state for it.

## 5. protocolVersion

- Backend behaviour, from running the real global `BrightPathValidationPipe` on
  `NativeBindDto`. Absent: accepted, returned as `{}`. `1`: accepted.
  `'1'` and `2`: refused with `VALIDATION.FIELD_INVALID`
  (`constraint: equals`).
- When it is absent there is **no default and no refusal**. The DTO declares
  `@IsOptional() @Equals(1) protocolVersion?: number` with no default (the
  DTO comment explains why: "No `default` here: openapi-generator renders a
  numeric enum default as valueOf(1)"). The controller passes only
  `body.generation` to `sessions.bind`, and no backend source reads
  `protocolVersion`. The backend spec already pins
  `expect(bindBody.protocolVersion).toBeUndefined()` for `{}`.
- Safe under the ADR: ADR-012 does not mention a bind protocol version.
  Omitting it is the same, on the wire and in behaviour, as sending `1`
  today. The risk is future: a version 2 would have to decide whether
  "absent" means 1 or is refused.
- Proper fix (not done here). The generated
  `NativeBindDtoProtocolVersionEnum` uses `@BuiltValueEnumConst(wireName: r'1')`,
  which built_value serialises as a string. The dart-dio built_value enum
  template, or the project override of it, should emit a numeric wire value
  (built_value `wireNumber`) for `type: number|integer` enums. Alternatively,
  the backend could publish the field as an integer and keep that template
  path. Either fix needs `--write` and a re-run of `--check`.

## 6. The removed hand-written port

`grep -rn "Dio(" apps/flutter/lib` shows no private Dio for a session call.
`http_native_logout_port.dart` is deleted. The remaining `Dio(` constructors:

- `core/api/api_client.dart:34`: the one authenticated NestJS transport.
- `core/auth/native_session_binding.dart:35`: `capabilityOnlyTransport`, the
  bare revoke transport (no interceptor, `followRedirects: false`). Its
  behaviour is proved above.
- `core/api/native_session_refresh.dart:54`: the provider token-endpoint
  transport for the raw refresh. It is the provider Auth ceremony, not
  NestJS, and carries no Bearer.
- `core/services/file_upload_http.dart:14` and
  `features/files/data/file_reservation_dio_transport.dart:110`: bare
  storage-capability PUT transports. The session token must never reach
  storage.
- `core/offline/connectivity_monitor.dart:45`: an unauthenticated health HEAD.

The other matches are `SyncApiError.fromDio(...)`, which constructs no Dio.

## 7. Mutations and caps

Each mutation was restored with `git show HEAD:path > path`, and the diff was
empty afterwards.

- Builder 1: removing `extra: _singleShot` fails "logout answered unauthorized
  ... no refresh or retry".
- Builder 3: dropping `!isOnline()` from the logout gate fails "offline
  logout purges at once and sends nothing".
- Own A: `capabilityOnlyTransport` with `followRedirects: true` fails "a 303
  redirect is never followed and the one request carries no Bearer or
  cookie".
- Own B: removing the kill-switch branch of `nativeLogoutPortProvider` fails
  "with the real (off) kill switch nativeLogoutPortProvider yields the unbuilt
  port".
- File caps: 0 tracked `apps/flutter/lib` Dart files over 200 lines, outside
  the guard-exempt `lib/l10n/app_localizations*`. The largest is
  `conduct_report_screen.dart` at 200.

## Full Flutter checks (Drift output generated in this clone, not committed)

- `FLUTTER_SUPPRESS_ANALYTICS=true dart run build_runner build`: built with
  build_runner/aot, wrote 2734 outputs. All of them are gitignored, and
  `git status` shows none.
- `FLUTTER_SUPPRESS_ANALYTICS=true flutter test` (whole suite, before the
  verification test existed): `+4621: All tests passed!`, exit 0. It includes
  the 30 files the builder could not load, for example `f8_logout_purge_test`,
  `intent_bind_lease_test`, `adr012_bearer_host_rule_test` and the
  `test/session_custody/` F7, F11 and F12 files. No file failed, so no file
  needed the three-times-alone re-run. A second whole-suite run included the
  verification test at 20 tests: `+4641: All tests passed!`, exit 0. The 21st test (the concurrent-clear
  ordering) was added after that run and ran with the builder's two wiring
  files: 52 pass.
- `FLUTTER_SUPPRESS_ANALYTICS=true flutter analyze`: the only issues on the
  tree were 12 style infos in the new verification test. They were fixed with
  `dart fix` and `dart format`, and that file now reports "No issues found!".
- `node scripts/session-custody-store-scan.mjs`: native authorities=1, and the
  one known portal non-conformance is reported as a release blocker, exit 0.
  The custody proofs CI runs (`session-custody-store-scan`,
  `verify-session-custody-claims` and `session-custody-channel-policy`
  `.test.mjs`): 37 pass, 0 fail.
- `gitleaks git --redact --log-opts "origin/dev..HEAD"`: no leaks found.

New test: `apps/flutter/test/core/auth/adr012_native_session_wiring_verification_test.dart`
(21 tests).
