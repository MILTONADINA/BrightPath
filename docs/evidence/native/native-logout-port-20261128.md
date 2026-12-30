# Native logout port: measurement (2026-11-28)

Scope: ADR-012 section 7.1 item 1 ("Explicit logout"), section 4 (4.1 one
authority, 4.5 kill switch, 4.6 bearer only to the NestJS origin), CI-tier rows
F10 and F16 to F18. This record measures the gap; it changes no ADR text or
status, adds no custody-evidence marker and approves no native profile.

## 1. Where the unbuilt port is defined and injected

- Defined: `apps/flutter/lib/core/auth/native_logout_port.dart:30`
  (`class UnbuiltNativeLogoutPort`), whose `logoutCurrentSession` and
  `revokeWithCapability` answer `RevocationAck.indeterminate` and send nothing,
  and whose `bindCurrentSession` answers `false`.
- Injected: `apps/flutter/lib/core/auth/auth_sign_out.dart:30-31`
  (`nativeLogoutPortProvider = Provider<NativeLogoutPort>((_) => const
  UnbuiltNativeLogoutPort())`), read once at `auth_sign_out.dart:51` by
  `runNativeSignOut`, which builds `NativeLogout`
  (`lib/core/auth/native_logout.dart`).
- No production code overrides that provider; `HttpNativeLogoutPort(` is
  constructed only in tests and `integration_test`.
- A transport already exists in `lib/core/auth/http_native_logout_port.dart`:
  it builds its own `Dio` (`:149`) and posts to
  `'/auth/native/session/$action'` (`:165`) with a hand-assembled body and
  envelope parser. It is a hand-written API wrapper, not the generated
  projection, and it deliberately bypasses `AuthInterceptor`.

## 2. The backend route and what it requires

- Route: `POST /api/v1/auth/native/session/logout`, operationId
  `NativeSessionController_logout` (`backend/openapi.json`,
  `backend/src/auth/native-session.controller.ts`).
- Credential: `security: supabase-jwt` (Bearer). `assertNativeChannel(headers,
  false)` refuses any `cookie` header and requires `Authorization: Bearer
  <token>`; the controller then uses that request token to revoke at the
  provider.
- Body: `NativeLogoutDto { sessionId: uuid }`, required: the **backend session
  id returned by native bind**, not the provider JWT `session_id`.
- Response: envelope `{ success: true, data: NativeRevocationResponseDto }`;
  `503` is documented as "INDETERMINATE: keep tombstone and revocation
  capability"; `401` "Wrong credential channel or native session denied".
- Idempotency: the controller is `@SkipIdempotency()` ("Capability CAS is its
  own durable replay contract; no credential-bearing response cache"). No
  `Idempotency-Key` header is required.
- Consequence: a logout can only be meaningful for a session that was bound.
  Bind is also served by `UnbuiltNativeLogoutPort` today (`bindCurrentSession
  -> false`), so no backend session id or revocation capability ever exists on
  the device in this build.

## 3. The generated client

- The Flutter app depends only on `brightpath_mobile_api`
  (`apps/flutter/pubspec.yaml`: `path: ../../packages/dart-sdk/mobile`).
- That projection is filtered to four routes by
  `scripts/mobile-dart-sdk/extract-mobile-openapi.mjs:6-10,111`
  (`grades/bulk-upsert`, `events`, `attendance/configured-sessions/{id}/commits`,
  `attendance/configured-sessions/{id}/commit`). It contains **no** native
  session operation, model or DTO (grep of `packages/dart-sdk/mobile/lib` for
  `native/session|NativeSession|NativeLogout` finds nothing).
- The full generated SDK (`packages/dart-sdk/lib/src/api/auth_api.dart:2186`,
  `nativeSessionControllerLogout`) has the operation, but the Flutter app does
  not depend on it.

## 4. What the ADR says about order and offline

- Order (7.1): "stop dispatch and fence the generation"; count and confirm
  unsynced intents; then "online: call a new authenticated native backend
  logout that sets the session cutoff and revokes at the provider. ... Only an
  acknowledged success counts as revoked. A timeout, 5xx, dropped connection or
  malformed reply is indeterminate and is handled as pending, exactly like
  offline"; then "purge the session entry, retired keys and authority memory".
  The server call therefore uses the still-valid bearer, and the purge follows.
- Offline (7.1): "offline or indeterminate: complete the local purge and write
  the tombstone." The purge does not wait for the network.
- What is owed later, and how (7.1): the deferred revocation "is authenticated
  by a **revocation capability**: NestJS issues it at each successful bind ...
  At next connectivity the app sends it to a dedicated revocation endpoint with
  no Bearer token and no cookie". The mechanism is named. The client half
  exists today as `flushPendingRevocations` (`lib/core/auth/native_logout.dart`)
  over `NativeLogoutPort.revokeWithCapability`. The ADR also records "Open (CTO
  2026-11-20): The mechanism for deferred provider revocation is undecided"
  for the provider side.
- `NativeLogout.run` already implements the order: `beforeRevocation` (push
  unregister), `port.logoutCurrentSession()`, tombstone unless acknowledged,
  provider sign-out, local wipe, then credential purge in a `finally`.

## 5. Kill switch: when a session can exist in today's build

`approvedNativeCustodyProfiles` is empty
(`lib/core/auth/native_custody_activation.dart:28`). With no approved profile,
`NativeSessionAuthority.accessTokenForTransport()` returns null and sign-in is
refused. A session can exist only in a **debug** build compiled with
`--dart-define=BP_NATIVE_CUSTODY_UNPROVED_DEV=true`
(`NativeCustodyDecision.enabledUnprovedDevelopmentOnly`); profile and release
builds ignore that opt-in.

## Result

Status: **blocked** on the task's core requirement, before any code change.

- The task requires the logout to be sent "through `NativeSessionAuthority`
  and the generated client", and forbids a hand-written API wrapper. The only
  generated client the app can import, `brightpath_mobile_api`, has no
  `NativeSessionController_logout` operation (section 3).
- Adding it means changing the projection allowlist in
  `scripts/mobile-dart-sdk/extract-mobile-openapi.mjs` and regenerating
  `packages/dart-sdk/mobile` with `scripts/mobile-dart-sdk.sh --write`
  (OpenAPI Generator + build_runner). Both paths are outside this job's lanes
  (`apps/flutter/lib/**`, `apps/flutter/test/**`, `docs/**`), and running a
  generator is forbidden in this job.
- Wiring the existing `HttpNativeLogoutPort` into `nativeLogoutPortProvider`
  would put a hand-written wrapper into production, which the task forbids, and
  it does not pass through `AuthInterceptor`.
- Independently, a wired logout would still send nothing useful today: the
  route needs the bind-issued backend `sessionId`, and bind is not wired
  either (section 2).

Nothing was built and no tests were written. The deferred-revocation point is
not a stop: the ADR names the capability mechanism and its client half exists.

## Open questions for the owner/orchestrator

1. Authorize a job (with `scripts/**` and `packages/dart-sdk/mobile/**` in its
   lanes and the generator allowed) to add `NativeSessionController_bind`,
   `_logout` and `_revoke` with their DTOs to the mobile projection allowlist
   and regenerate it through `scripts/mobile-dart-sdk.sh --write`.
2. Once generated: should the bearer-carrying logout go through the shared
   `ApiClient` Dio and its real `AuthInterceptor` (as this task's proof asks),
   while the capability-only revoke keeps an isolated no-bearer, no-cookie
   transport (as F8 and 7.1 require)? These are different transports for one
   port.
3. Bind wiring (when bind runs after the sign-in ceremony, and who owns it) is
   a prerequisite for any meaningful logout call and is not in this task.
