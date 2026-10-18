# Native session custody review — 2026-09-05

Status: implementation-author review; independent review remains open. This
document supplies evidence for the pending native-custody decision. It neither
accepts `INV-SEC-022` nor enables a native release profile.

## Evidence that changes the proposed specification

The lockfile pins `supabase_flutter` 2.16.0, `supabase` 2.14.0 and `gotrue`
2.26.0. Inspection of those installed package sources found:

- `gotrue/lib/src/types/session.dart`, `Session.fromJson`, returns no session
  without `access_token`; it also requires a user object and token type.
- `GoTrueClient.setInitialSession` restores that serialized session without an
  HTTP exchange. A missing access token instead triggers local sign-out and a
  missing-session error. `recoverSession` separately evaluates expiry and
  refreshes when its configuration permits it.
- `supabase_flutter/lib/src/supabase_auth.dart` persists `session.toJson()`
  through `LocalStorage`. Its Auth listener starts that write without awaiting
  it, and catches persistence failures. An Auth success event therefore does
  not prove that the rotated session is durable.
- `GoTrueClient._doRefresh` checks a session version before applying an HTTP
  result. If another sign-in/sign-out changed that version, it discards the
  result internally but still returns the response to its caller. BrightPath
  must not independently persist that returned old session over the new one.
- The SDK deduplicates refreshes inside one client. That is not coordination
  across BrightPath's foreground and WorkManager engines.

Supabase documents a refresh-token reuse window and an exception for the parent
of the active refresh token. Those provider behaviors help with lost responses;
they are not a substitute for application serialization or account fencing.
The exact hosted configuration still requires provider evidence.
See [Supabase session behavior](https://supabase.com/docs/guides/auth/sessions)
and [Dart setSession](https://supabase.com/docs/reference/dart/auth-setsession).

Consequently, merely stripping access tokens from the current storage adapter
would break SDK recovery. Refresh-only custody remains possible with a
different session authority, but requires an explicit offline identity model,
network recovery path and integration design. It is not proved superior by
storing fewer JSON fields. The preserved refresh credential can itself obtain
new access tokens; the threat model must identify the actual protection gained.

## Alternatives requiring a decision

| Candidate | Benefit | Evidence/design still needed |
| --- | --- | --- |
| One encrypted, allowlisted SDK-compatible session envelope | Restores local identity through the pinned SDK; can replace the separate access/refresh keys with one durable value | Durable-write acknowledgement, account epoch, cross-engine refresh serialization, exclusion of delegated provider tokens, backup/key-invalidation behavior and authenticated transport confinement |
| Refresh-only secure custody with a custom session authority | Keeps reusable access tokens out of persisted state | Offline identity recovery without pretending expired claims are current authority, SDK integration, crash-safe rotation, and the same cross-engine/account fencing |
| Backend-issued opaque native session | Moves provider credentials behind NestJS | New native session protocol, secure-device storage, backend lifecycle/revocation/refresh, migration and offline recovery; this is a larger architecture change |

Engineering recommendation for further proof: evaluate the first candidate as
the smallest coherent way to retain SDK-supported offline recovery while
eliminating duplicate custody. It is not accepted until the listed boundaries
are proved and independently reviewed. No candidate permits direct Supabase
business-data calls.

## Current implementation defects and open acceptance work

1. `secure_supabase_local_storage.dart` persists the SDK session while
   `auth_token_store.dart` and `native_session_refresh.dart` separately write access
   and refresh keys. Those writes can disagree after a crash, background
   refresh, or account change. One provider authority must replace both paths.
2. The request-triggered worker now distinguishes unavailable results from
   missing credentials/explicit rejection and never starts raw refresh after
   an SDK failure (`INV-SEC-025`). Its instance-local mutex still cannot
   coordinate other clients or engines. SDK-owned automatic refresh can emit
   sign-out independently; preserving the interceptor's own state is not proof
   that all SDK event consumers preserve state on every unknown provider error.
3. The new worker refuses an SDK result whose token or user differs from the
   SDK's installed session, and raw refresh refuses observed credential drift.
   The interval between that check, awaited writes, request replay and terminal
   cleanup still needs one atomic authority with a matching account epoch.
   These point-in-time checks do not resolve cross-engine races or crash safety.
4. Generic replay of every 401 lacks the operation-specific retry contract.
   Session refresh and permission to replay an effect are separate decisions.
5. Secure storage's platform options do not prove device backup, restore,
   migration, locked-key, invalidation or compromised-device guarantees.
   Keep these release criteria open until tested on the target platforms.

## Implemented migration repair

`INV-SEC-024` and `SEC-STORE-AC-002` cover a separately reproducible defect:
startup previously retained the legacy plaintext preference whenever a secure
session already existed, and swallowed migration failures. The repair preserves
the current secure value, verifies a transfer before deleting its source,
checks cleanup, and blocks Auth startup behind a localized retry surface on
failure. It does not select an at-rest session representation or resolve the
duplicate stores above.

The regression first failed with `Expected: null; Actual: 'stale-plaintext'`.
Ten migration tests and four startup-recovery tests then passed; full Flutter
analysis reported no issues. A preservation mutation that overwrote an existing
secure session failed with expected `secure-rt` versus actual `stale-plaintext`;
after restoring the guard, all 14 tests and analysis passed again.
These are local implementation-author results,
not device certification, independent sign-off, or complete native custody
conformance.

## Next implementation order

Request-refresh evidence uses actual Dio response/exception handling with an
injected provider adapter. It covers unavailable network/HTTP/storage results,
malformed success, no SDK-to-raw fallback, discarded SDK responses, successful
refresh/retry, explicit terminal rejection and the real queue failure handler.
An outage-to-null mutation erased the stored token and failed the regression;
removing the terminal `session_not_found` classification left unusable
credentials behind and failed preservation. Provider-code interpretation is
based on [Supabase's error-code contract](https://supabase.com/docs/guides/auth/debugging/error-codes),
not human-readable error-message matching.

Before release, outcome-class observability must also be bound to the approved
telemetry/privacy policy: count unavailable, terminal and successful refreshes
without token values, provider bodies or account identifiers, and document the
operator threshold/recovery action. The current typed local outcome and queue
pause do not by themselves provide that production telemetry evidence.

Prove SDK session restoration and refresh outcomes with a controlled provider
transport; define and review the single-authority state machine; migrate both
foreground and background consumers together; test account changes, concurrent
refresh, response loss, process death, locked keys, logout and recovery; then
replace the pending Blueprint wording with the accepted contract. Keep queued
business intent and non-authoritative cached views governed separately from
credential validity throughout that transition.
