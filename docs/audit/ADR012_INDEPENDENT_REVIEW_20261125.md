# ADR-012 — independent blind review of native session custody (2026-11-25)

Reviewer: an independent worker agent, blind to the author's own review until
this file was written. Branch `feature/w-adr012-20261125` (base `origin/dev`,
HEAD `9a386a125e`). Read-only review: no source file was edited. One report
file was committed.

Scope reviewed:

- `docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md`
- `docs/security/threat-models/TM-NATIVE-SESSION-CUSTODY.md`
- `apps/flutter/lib/core/auth/**`, `apps/flutter/lib/core/api/**`,
  `apps/flutter/lib/core/offline/**`
- `backend/src/auth/native-session*.ts`, `backend/src/auth/native-*.ts`,
  `backend/src/common/session-custody/**`
- `scripts/session-custody-store-scan.mjs`,
  `scripts/verify-session-custody-claims.mjs`,
  `scripts/check-native-release-approval.sh`

`docs/security/NATIVE_SESSION_CUSTODY_REVIEW.md` (the implementation author's
review) was read only after the F/D verdicts below were fixed. See section 6.

Every verdict below cites `path:line` in this tree and the test that proves it.
Every command was run in this session on this tree. Section 8 lists the exact
commands and their verbatim result lines.

## 0. Verdict in one line

ADR-012's own activation gate is not met, and it was never meant to be: the ADR
is `Proposed`, the threat model is `Proposed`, ADR-011 is `Proposed`, the
release-approval record does not exist and the approved custody profile set is
empty. That is the correct fail-closed posture, and this review confirms it.

The quality of the *implementation* is high: F1, F2, F3, F4, F6, F8, F9, F10,
F13 and F14 are implemented and their falsifiers have teeth (mutation-proved
below). The gap is concentrated in F5, F7, F11, F12 and F15, where the ADR's
falsifier text names a condition the shipped code cannot satisfy — and where
the repository's own tests say so in their titles. Those are NOT_EVIDENCED,
not FAIL, because the ADR itself keeps the native profile disabled.

## 1. Summary table

| Clause | Verdict | One-line reason |
| --- | --- | --- |
| F1 one authority, one writer | PASS | Private constructor + one CAS writer; scan mutation fails. |
| F2 SDK never refreshes/deletes alone | PASS | Auto-refresh off, adapter answers no token, remove is a no-op; pinned SDK runtime test passes. |
| F3 single flight across isolates | PASS | Isolate mutex + OS file lock; non-exclusive-mutex mutation fails 4 tests. |
| F4 kill switch gates sign-in and persistence | PASS | `beginSignIn` refuses; ceremony and persist both blocked; mutation fails 3 tests. |
| F5 replay rules | NOT_EVIDENCED | No session generation reaches the replay binding; a same-principal re-login still approves a replay. |
| F6 outage never signs out | PASS | Indeterminate refresh keeps credential, fence and queue; mutation fails 4 tests. |
| F7 stale generation authorizes nothing | NOT_EVIDENCED | Fenced for the legacy queue; NOT for typed intents, push wake-up or deep link. |
| F8 logout safety | PASS | Count, confirm, tombstone, capability and identity-prefix purge all proved; 2 mutations fail. |
| F9 reinstall purge | PASS | Purge runs before Auth admission; mutation fails 4 tests. |
| F10 server-side revocation | PASS | Cutoff-before-provider-revoke, capability CAS, idempotent replay; mutation fails 2 tests. |
| F11 offline cold start without the session | NOT_EVIDENCED | The unreadable-entry auth outcome is undecided (locked vs invalidated cannot be told apart). |
| F12 72-hour offline run | NOT_EVIDENCED | No offline lease and no O10 re-bind exist, so two of the four named falsifiers cannot be exercised. |
| F13 Android backup exclusion | PASS | Manifest + `dataExtractionRules` + `fullBackupContent` exclude the secure-storage files; mutation fails 1 test. |
| F14 verifier stays honest | PASS | Proposed ADR / Accepted-without-marker are not evidence; 11 verifier tests pass. |
| F15 rejected sync is visible | PASS | A 403 rejection holds the row and lists it for attention; mutation fails 1 test. |
| D1 no token outside the one entry | NOT_EVIDENCED | Device-tier; no Keychain/Keystore dump exists. |
| D2 key events fail closed | NOT_EVIDENCED | Device-tier; no locked-device / screen-lock-change / kill-between-rotate-and-persist run exists. |
| D3 nothing travels | NOT_EVIDENCED | Device-tier; no restore or device-transfer run exists. |
| D4 hardware-backed key | NOT_EVIDENCED | Device-tier; no `AndroidOptions`, no Keystore security-level probe. |
| D5 residual-risk mitigation works | NOT_EVIDENCED | Device-tier; no rooted-device extract-and-revoke run exists. |
| D6 shared phone | NOT_EVIDENCED | Device-tier; no two-principal device run exists. |

Totals over the 21 named clauses (F1-F15 and D1-D6):

- PASS = 11 — F1, F2, F3, F4, F6, F8, F9, F10, F13, F14, F15
- FAIL = 0
- NOT_EVIDENCED = 10 — F5, F7, F11, F12 (CI tier) and D1, D2, D3, D4, D5, D6
  (device tier)

There is no clause I could mark FAIL: every falsifier I could run either
passed, or failed for a reason the repository itself records as NOT_PROVEN,
or belongs to a device tier with no record at all. The NOT_EVIDENCED set is
therefore exactly the set of things the ADR's own Activation section already
keeps the native profile disabled for.

## 2. CI falsifiers F1..F15 — detail

### F1 — One authority, one writer — PASS

Implementation:

- The production constructor is private: `NativeSessionAuthority._` at
  `apps/flutter/lib/core/auth/native_session_authority.dart:34`. The only
  public factory is the `@visibleForTesting` one at `:56-57`; production code
  goes through `forStorage` (`:78-79`) or `instance` (`:82`).
- The interceptor resolves the per-isolate authority instead of building one:
  `apps/flutter/lib/core/api/auth_interceptor.dart:35`
  (`_authority = authority ?? NativeSessionAuthority.forStorage(_storage)`).
- Every write of the session entry goes through the one
  `NativeSessionEntryWriter.compareAndSwap`
  (`apps/flutter/lib/core/auth/secure_supabase_local_storage.dart:57-75`), which
  verifies the write by read-back (`:43-48`).

Note: the ADR's "What the code does today" section (`ADR-012:102-103`,
`:111-112`) is **stale on this point**. It says the constructor is public and
that the interceptor builds a second instance; both were true when it was
drafted and both are false now. The stale statement does not affect the
verdict, but a reader of the ADR alone would draw the wrong conclusion.

Test that proves it:

- `scripts/session-custody-store-scan.test.mjs` — "F1 INV-SEC-077 a
  NativeSessionAuthority construction outside its factories fails the scan",
  "F1 INV-SEC-077 the public writer class built elsewhere is a second write
  path and fails", and "F1 INV-SEC-077 mutation: a second writer of the
  persist key fails the scan; the one writer passes".
- Repository scan on this tree: `Credential stores verified: native
  authorities=1, known non-conformances=1 (not a pass; release blockers).`

Mutation evidence (the falsifier has teeth): adding a second
`storage.write(key: persistSessionKey, ...)` outside the authority in
`refresh_only_session.dart` produced
`::error::CREDENTIAL_STORE_VIOLATION surface=native kind=platform_secure_adapter
location=apps/flutter/lib/core/auth/refresh_only_session.dart:138
reason=second_authority` and exit code 1. The file was restored byte-for-byte
and the scan returned to exit 0.

Caveat recorded, not a failure: the scan still reports one **known**
non-conformance for the native surface —
`KNOWN_AUTHORITY_NON_CONFORMANCES` at
`scripts/session-custody-store-scan.mjs:72-79` names
`apps/flutter/lib/core/auth/refresh_only_session.dart` as a `persist_key_writer`
that "rewrites the entry to the refresh-only form outside the one
compare-and-swap writer". The scan reports it as a warning and never as a
pass. The write in question is the one-time `migrateToSingleCustody` rewrite
(`apps/flutter/lib/core/auth/refresh_only_session.dart:121-137`), which now
delegates to `migrateRefreshOnlySession` →
`writer.compareAndSwap(...)`
(`apps/flutter/lib/core/auth/secure_supabase_local_storage.dart:100-115`). The
allowlist entry is therefore stale relative to the code, but it is reported as
a non-conformance, which is the fail-closed direction. It should be removed or
re-pointed in the same change that finalises F1.

### F2 — SDK does not refresh on its own or delete the entry — PASS

Implementation:

- SDK auto-refresh is off in both configurations:
  `apps/flutter/lib/core/auth/native_session_bootstrap.dart:33` (secure
  adapter) and `:39` (memory-only). `detectSessionInUri` is false at `:40`.
- The SDK is handed a ceremony-only adapter whose `hasAccessToken()` returns
  false and `accessToken()` returns null:
  `apps/flutter/lib/core/auth/native_session_bootstrap.dart:53-55`. The SDK
  therefore has nothing to recover at launch.
- With the kill switch off the SDK gets `EmptyLocalStorage`
  (`native_session_bootstrap.dart:38`), so nothing can reach the Keychain even
  if a ceremony ran.
- The SDK's own remove request is a deliberate no-op:
  `apps/flutter/lib/core/auth/native_session_sdk_bridge.dart:95`
  (`Future<void> removeFromSdk() async {}`). Only the authority's `clear()`
  removes the entry, and it fences the generation first
  (`native_session_authority.dart:185-192`).
- An SDK persist for a stale generation is refused:
  `native_session_sdk_bridge.dart:84-91`.

Tests that prove it:

- `apps/flutter/test/core/auth/adr_012_f2_sdk_runtime_test.dart` runs the
  **real pinned** `GoTrueClient` (gotrue 2.27.3, supabase_flutter 2.18.3 —
  `apps/flutter/pubspec.lock:632`, `:1402`) against a loopback provider:
  "ADR-012 F2(a): the pinned SDK schedules no refresh ticker, so an expired
  session sends no refresh request", "ADR-012 F2(b): cold start with the stored
  refresh-only entry through the pinned SDK changes nothing and refreshes
  nothing", "ADR-012 F2(c): a real SDK signedOut event deletes nothing before
  the authority fences the generation".
- `apps/flutter/test/core/auth/adr_012_f2_f4_custody_gate_test.dart` covers
  F2(c) and F2(d) at the gate level.

Mutation evidence: making `CeremonyOnlyLocalStorage.hasAccessToken()` return
true and `accessToken()` delegate to the adapter failed
"F2 INV-SEC-025 … ADR-012 4.3 F2(b) bootstrap adapter never offers a
restorable session". Making `removeFromSdk()` call `_writer.delete()` failed
"F2(c) INV-SEC-025 an SDK signedOut remove deletes nothing before the
authority fences the generation; the authority clear does". Both mutations were
restored byte-for-byte.

### F3 — Single flight across isolates — PASS

Implementation:

- The process-wide isolate mutex (`named SendPort` actor) is acquired before
  the OS file lock: `apps/flutter/lib/core/auth/native_session_lock.dart:38-42`,
  the file lock at `:50` (`FileLock.blockingExclusive`).
- The mutex actor is FIFO and one owner at a time:
  `apps/flutter/lib/core/auth/native_session_isolate_coordinator.dart:122-136`.
- A waiter re-reads the entry under the lock and adopts the previous holder's
  hand-off instead of making a provider call:
  `apps/flutter/lib/core/auth/native_session_authority.dart:148-166`.
- A lock that cannot be taken is an indeterminate refresh, never a sign-out:
  `native_session_lock.dart:21-22`, `:41-42`, `:51-52`.

Tests that prove it:

- `apps/flutter/test/core/auth/adr_012_f3_cross_isolate_single_flight_test.dart`
  — real `Isolate.spawn` isolates, a provider fake with reuse interval 0:
  "two isolates refresh together: one rotation, no reuse revocation, the
  waiter re-reads under the lock and adopts the hand-off, and the generation is
  kept", "a background refresh during foreground startup, before the foreground
  registered any port", "a registered but unresponsive port", "a dead port".
- `apps/flutter/test/core/auth/adr_012_f3_engine_shutdown_retirement_test.dart`
  covers the engine-shutdown retire path.

Mutation evidence: making the coordinator grant every waiter at once (removing
exclusivity) failed four tests, including "F3 INV-SEC-025 two isolates refresh
together: one rotation, no reuse revocation, the waiter re-reads under the lock
and adopts the hand-off, and the generation is kept". Removing the mutex
acquisition entirely failed the file at compile time.

**Finding F3-a (LOW, evidence gap).** Removing the *exclusive OS file lock*
(`await handle.lock(FileLock.blockingExclusive)`) while keeping the isolate
mutex left the whole F3 suite green. The file lock is therefore not
independently falsified by any test in this repository. ADR-012 4.4 claims the
lock "is released by the OS if the process dies" and that it is held "across
the whole sequence"; the POSIX process-scoped property that motivates it
(cross-**process** serialisation) is exercised by no test here. The
cross-isolate property the mutex provides *is* proved. This does not make F3 a
FAIL — the control the falsifier names (one rotation per generation, no reuse
revocation) is genuinely enforced — but the file-lock half of 4.4 is
NOT_EVIDENCED by any test and should carry its own falsifier before
activation.

### F4 — Kill switch gates sign-in and persistence — PASS

Implementation:

- The approved profile set is empty:
  `apps/flutter/lib/core/auth/native_custody_activation.dart:28`
  (`const Set<String> approvedNativeCustodyProfiles = <String>{};`).
- The decision table denies by default and ignores any runtime input:
  `native_custody_activation.dart:55-77`, `:92-97`.
- The sign-in ceremony itself is refused: `beginSignIn()` throws
  `NativeSignInUnavailable` when the switch is off
  (`apps/flutter/lib/core/auth/native_session_sdk_bridge.dart:30`), and the
  gate is the only caller path
  (`apps/flutter/lib/core/auth/auth_actions.dart:57-68`).
- The SDK persist is refused while the switch is off:
  `native_session_sdk_bridge.dart:72` (`if (!_activation.enabled) return;`).
- Defence in depth: the SDK gets `EmptyLocalStorage` when the switch is off
  (`native_session_bootstrap.dart:37-41`), so a ceremony that ran could not
  reach the keystore.
- A build that claims no custody purges whatever a previous build left at
  rest: `apps/flutter/lib/core/auth/auth_service.dart:59-70`.

Tests that prove it:

- `apps/flutter/test/core/auth/adr_012_f2_f4_custody_gate_test.dart` — "F4
  INV-SEC-022 real beginSignIn guard refuses a disabled ceremony", "F4
  INV-SEC-022 release configuration with no approved profile: the provider
  ceremony never runs and no sb-*-auth-token value exists", "F4 INV-SEC-022
  release configuration with an unapproved profile value …", "F4 INV-SEC-022
  with the switch off an SDK persist is refused even for the generation already
  at rest (an entry left by an earlier build)", and the memory-only positive
  control.

Mutation evidence: deleting `if (!_activation.enabled) throw const
NativeSignInUnavailable();` from `beginSignIn` failed three tests, including
"F4 INV-SEC-022 real beginSignIn guard refuses a disabled ceremony" with
`Expected: <0> / Actual: <1>`. Restored byte-for-byte.

### F5 — Replay rules — NOT_EVIDENCED

ADR-012 F5 requires the `NATIVE-NET-AC-002` matrix: "Fail on any replay
outside the conditions", and section 5 requires that a replay happens only
when every condition in `NATIVE_APP_ARCHITECTURE.md:135-145` holds, including
"the same session generation".

What is proved:

- The matrix cases concurrency, cancellation, partial response, malformed
  error, timeout and a non-`AFTER_REFRESH` operation:
  `apps/flutter/test/core/offline/custody/f5_replay_rules_test.dart` — all
  pass.
- A non-`AFTER_REFRESH` effect is not replayed inside the interceptor
  ("F5 NATIVE-NET-AC-002 BP-OFFLINE-SEND-001 a non-AFTER_REFRESH effect
  (intent batch POST) is never re-sent after a successful refresh").
- The interceptor applies the guard: `apps/flutter/lib/core/api/auth_interceptor.dart:121-141`
  calls `decideClientReplay`, and
  `apps/flutter/lib/core/api/replay_policy_guard.dart:116-143` fails closed
  when any binding field is missing.

Why it is NOT_EVIDENCED:

- The session generation is **not** part of the sync replay binding.
  `SyncReplayBinding` has exactly four fields — operationId, idempotencyKey,
  principal, tenant
  (`apps/flutter/lib/core/api/replay_policy_guard.dart:85-96`) — and
  `sameAs` compares only those (`:98-108`). `SyncReplayScope`, which populates
  the binding, carries only operationId, userId and tenantId
  (`apps/flutter/lib/core/offline/sync_replay_scope.dart:8-21`).
- `AuthInterceptor._mayRefetch` builds the "current" binding from the operation
  id, idempotency key, principal and tenant only
  (`apps/flutter/lib/core/api/auth_interceptor.dart:132-138`). It never reads
  the current session generation, even though the authority holds one
  (`apps/flutter/lib/core/auth/native_session_generation.dart:16-25`).
- The repository's own test says so in its title:
  "F5 NOT_PROVEN (interceptor owned by core slice; session generation: the
  authority exposes none (TM G11), SyncReplayBinding has no generation field
  and AuthInterceptor _mayRefetch passes no current ReplayBinding) — today a
  sync-scope replay after a same-principal re-login is still approved"
  (`apps/flutter/test/core/offline/custody/f5_replay_rules_test.dart:188-191`).

Note that this test title is itself **stale**: it says "the authority exposes
none (TM G11)", but the authority does hold a generation since
`native_session_generation.dart` was added. The gap is in the replay binding,
not in the authority. The stale parenthetical should be corrected so a later
reader does not look for the wrong thing.

Mutation evidence (partial): making `decideClientReplay` always return
`ReplayVerdict.replay` failed the matrix, including "F5 NOT_PROVEN … today a
sync-scope replay after a same-principal re-login is still approved" — i.e. the
negative-control case is real, and the F5 guard is not a no-op. But no
mutation can demonstrate the *missing* generation condition, because the
condition is absent from the code.

### F6 — Outage never signs out — PASS

Implementation:

- Only an explicit provider rejection or a missing credential reaches
  `clearLocalAuthSession` (`apps/flutter/lib/core/api/auth_interceptor.dart:95-98`);
  a failed refresh propagates `SessionRefreshUnavailable` instead
  (`:64-69`).
- Terminal classification is narrow: only status 400/401/403 with one of
  `refresh_token_not_found`, `session_not_found`, `session_expired`,
  `user_banned`
  (`apps/flutter/lib/core/api/native_session_refresh.dart:191-198`).
- Every other failure raises `SessionRefreshUnavailable` and keeps everything
  (`native_session_refresh.dart:79-84`, `:154`, `:160`, `:168`, `:180`).

Tests that prove it:

- `apps/flutter/test/core/offline/custody/f6_outage_never_signs_out_test.dart` —
  "F6 INV-SEC-025 provider 503 during an intent drain keeps the credential,
  the fence and the queue, and charges no retry", the same for a provider
  timeout and a malformed provider 200, "F6 INV-SEC-025 the interceptor
  surfaces SessionRefreshUnavailable on the original 401 instead of clearing
  local auth", and "refresh succeeds but the retried read gets a bare 401: no
  revocation code, so the credential and fence survive".

Mutation evidence: making every provider `DioException` terminal failed four
F6 tests. Making an indeterminate refresh erase the credential in the
authority's catch block failed four F6 tests and one F12 test.

### F7 — Stale generation authorizes nothing — NOT_EVIDENCED

ADR-012 F7 requires: "After re-login, send a queued intent, a WorkManager job,
a push wake-up and a deep link from the old generation. Fail if any
dispatches."

What is proved:

- The generation is a first-class at-rest value in the one custody entry:
  `apps/flutter/lib/core/auth/native_session_generation.dart:12-25`,
  written in the same entry as the refresh token
  (`apps/flutter/lib/core/auth/native_session_sdk_bridge.dart:78-81`).
- The legacy `SyncQueue` records the capture generation at enqueue
  (`apps/flutter/lib/core/offline/sync_queue.dart:126-130`,
  `apps/flutter/lib/core/offline/sync_queue_drift_store.dart:157-160`) into
  the `capture_generation` column
  (`apps/flutter/lib/core/database/offline_operation_records_table.dart:34`).
- The drain compares it: `apps/flutter/lib/core/offline/session_generation_fence.dart:14-20`.
- All three production drains are fenced: the WorkManager drain
  (`apps/flutter/lib/core/offline/background_sync.dart:130`), the Riverpod drain
  (`apps/flutter/lib/core/offline/sync_service_providers.dart:40`) and the
  startup foreground drain
  (`apps/flutter/lib/app_bootstrap_replays.dart:84-85`).
- Tests: `apps/flutter/test/core/offline/custody/f7_dispatch_paths_test.dart`
  ("the WorkManager drain does not dispatch, and quarantines, an intent
  captured before a same-principal re-login"; "fail closed: a legacy row with
  no capture generation is quarantined, never dispatched"; "the foreground
  dispatcher (SyncService.processQueue) quarantines an intent captured under
  the earlier generation") and
  `apps/flutter/test/core/offline/custody/f7_entry_points_test.dart` (the four
  entry points named by the ADR: drain, WorkManager, push wake-up, deep link).

Why it is NOT_EVIDENCED:

- The **typed-intent** path has no generation dimension.
  `CapturedAuthority` — the authority a typed intent captures — carries
  schoolId, roles, profileVersion and rosterVersion only
  (`apps/flutter/lib/core/offline/intent/intent_record.dart:53-64`). There is
  no generation field in it and none in the typed intent row.
- The repository says so in the test title:
  "F7 NOT_PROVEN for typed intents (interceptor owned by core slice; no
  session generation reaches NativeSessionAuthority / native_session_refresh
  (TM G11), no generation column on OfflineIntents (schema owned by
  lib/core/database), no generation check in push wake-up or the deep-link
  router) — today a same-principal re-login dispatches typed intents captured
  under the earlier session"
  (`apps/flutter/test/core/offline/custody/f7_stale_generation_test.dart:58-64`).
  The demonstrated behaviour in that test is exactly the failure the ADR names:
  the intent captured before the re-login **is** dispatched under the new
  access token (`:69-73`).
- That test title is again **stale** about the authority ("no session
  generation reaches NativeSessionAuthority / native_session_refresh"): the
  authority and the refresher do carry a generation today
  (`apps/flutter/lib/core/auth/native_session_refresh.dart:88-89`,
  `:112-115`). The missing link is the typed intent schema and the push
  wake-up / deep-link check.

So: the ADR's F7 is *partly* satisfied (the shipped legacy queue and its three
drains) and *not* satisfied for typed intents. Because the ADR text names the
typed-intent behaviours ("a queued intent") and the shipped production queue
in `background_sync.dart` / `sync_service_providers.dart` is the legacy
`SyncQueue` (which *is* fenced), while the typed queue is behind a disabled
release gate, this is NOT_EVIDENCED rather than FAIL. The typed path is
reachable only from a disabled profile, and the ADR keeps every native profile
disabled.

Mutation evidence: disabling the generation fence in
`session_generation_fence.dart` failed three F7 dispatch-path tests,
including "ADR-012 F7 the WorkManager drain does not dispatch, and quarantines,
an intent captured before a same-principal re-login". Restored byte-for-byte.

### F8 — Logout safety — PASS

Implementation:

- Unsynced work is counted and classified before anything is touched:
  `apps/flutter/lib/core/auth/native_logout.dart:65-83` using
  `UnsyncedIntentCount` (`apps/flutter/lib/core/auth/unsynced_intent_count.dart:24-54`),
  which counts unsent, sent-unacknowledged and indeterminate, and counts a
  quarantined row because a purge would destroy it
  (`unsynced_intent_count.dart:37-39`).
- Work is discarded only on an explicit confirmation; with no confirmer the
  work stays fenced to its owner (`native_logout.dart:76-83`).
- `auth_service.dart:186`'s unconditional `purgeOwnerQueue: true` is gone:
  the flag is now computed from the count and the confirmation
  (`native_logout.dart:77-83`, `:105`), and the wiring honours it
  (`apps/flutter/lib/core/auth/auth_sign_out.dart:71-84`).
- Online revocation is attempted before the local purge
  (`native_logout.dart:86-105`); a timeout, 5xx, dropped connection or
  malformed reply is `indeterminate` and is handled exactly like offline
  (`apps/flutter/lib/core/auth/native_logout_port.dart:4-11`,
  `apps/flutter/lib/core/auth/http_native_logout_port.dart:57-74`).
- The tombstone is written when revocation is not acknowledged
  (`native_logout.dart:97-99`), holds only `{session_id, issued_at}` outside
  Drift and outside the Keychain
  (`apps/flutter/lib/core/auth/revocation_tombstone.dart:18-21`, `:47-54`),
  and never carries a credential.
- The capability and the tombstone are deleted only after an acknowledged
  revocation (`native_logout.dart:93-96`,
  `apps/flutter/lib/core/auth/native_logout.dart:157-158`).
- Every `auth_identity_*` blob is purged by prefix, not only the fenced user:
  `apps/flutter/lib/core/auth/auth_token_store.dart:51-59`, called in the
  logout `finally` (`native_logout.dart:106-109`).
- Remote revocation is never reported as finished while it is pending:
  `LogoutStatus.revocationPending` (`native_logout.dart:10-20`,
  `:110-117`).

Tests that prove it:

- `apps/flutter/test/core/auth/f8_logout_purge_test.dart` — 14 tests, including
  "offline logout writes a {session_id, issued_at} tombstone outside Drift,
  purges tokens, reports pending", the three indeterminate online cases
  (timeout, 5xx, dropped connection), "acknowledged logout writes no
  tombstone, deletes the capability and reports revoked", "every auth_identity_*
  entry is purged by prefix, not only the fenced user", "tombstone and
  capability survive until an acknowledged deferred revocation", "a throwing
  provider sign-out (offline) never leaves tokens behind, and the tombstone is
  written first", and "ADR-012 7.1 F8 disabled profile port never claims a
  revocation".
- `apps/flutter/test/core/auth/f8_auth_notifier_sign_out_test.dart` — the
  same through the real `AuthNotifier`, and "bare AuthNotifier.signOut never
  discards unsynced work but still purges credentials".
- `apps/flutter/test/features/auth/f8_logout_discard_dialog_test.dart` — the
  dialog names the count and returns true only on "Log out".

Mutation evidence: deleting the capability before an acknowledged revocation
failed three F8 tests, including "ADR-012 7.1 F8 F10 HTTP deferred reply
deletes custody only on full ack". Making the logout purge the owner queue
unconditionally failed two F8 tests ("with no confirmer unsynced work is never
discarded" and "bare AuthNotifier.signOut never discards unsynced work").

Known gap recorded in the repository itself (not a FAIL, because the ADR's F8
text is about the logout *sequence*, not about which screen calls it):
"mfa_required, identity_unavailable and password_change_required screens … still
call bare signOut() and never offer confirmLogoutDiscard"
(`apps/flutter/test/core/auth/f8_auth_notifier_sign_out_test.dart:162-175`).
Those screens call `signOut()`, which is `signOutConfirmed(null)`
(`apps/flutter/lib/core/auth/auth_service.dart:93`) — no discard is offered and
no work is discarded, so the ADR's safety property holds; the count prompt is
simply not offered on those three screens.

### F9 — Reinstall purge — PASS

Implementation:

- The purge runs before Auth is admitted:
  `apps/flutter/lib/app_bootstrap.dart:57-88` wraps `Supabase.initialize` in
  `admitAuthAfterReinstallPurge`.
- A missing install marker deletes every entry under both the current and the
  pre-R95 Keychain accessibility, verifies that nothing remains, and only then
  writes the marker:
  `apps/flutter/lib/core/auth/install_marker.dart:53-66`. A remaining entry
  throws `ReinstallPurgeIncomplete` (`:42-47`, `:63`), so Auth is not admitted
  and the next launch retries.
- The marker lives in the app sandbox (removed by uninstall) and outside the
  Keychain: `install_marker.dart:21-39`.

Tests that prove it:

- `apps/flutter/test/core/auth/f9_reinstall_purge_test.dart` — "missing
  install marker deletes every leftover entry before Auth is admitted, then
  writes the marker", "a failing purge (locked keychain) writes no marker and
  never admits Auth", "the purge targets both the current and the legacy
  Keychain accessibility", "present marker leaves entries untouched", and the
  bootstrap-level case "a fake Keychain with leftovers and no install marker
  is emptied before Auth is admitted".

Mutation evidence: skipping the `deleteAll` calls failed four F9 tests,
including "F9 ADR-012-S3 OWNER-NATIVE-001-3 missing install marker deletes
every leftover entry before Auth is admitted, then writes the marker".

### F10 — Server-side revocation — PASS

Implementation:

- `NativeSessionService.logout` sets the durable cutoff **before** the
  provider call, and only then revokes at the provider:
  `backend/src/auth/native-session.service.ts:86-101` (the cutoff transaction
  at `:87-90` commits first; `await this.online.revoke(accessToken)` at `:92`;
  the cutoff UPDATE itself is at `:143`).
- The provider revoke uses only this request's access token, in flight, with
  `credentials: 'omit'`, `redirect: 'error'`, `cache: 'no-store'`:
  `backend/src/auth/native-provider-revocation-helper.ts:37-56`; the request
  itself is at `:44-53`).
- The capability is stored only as a SHA-256 digest and is rotated on every
  bind: `native-session.service.ts:74-82` (the INSERT at `:75`, the digest at
  `:22-23`), so a
  rotated-out capability is not authority.
- The public capability route takes no Cookie and no Authorization header:
  `backend/src/auth/native-session-channel-guard.ts:22-26`; a request carrying
  either is a typed 400, not an auth challenge
  (`native-session.service.ts:31-35`).
- A bare `session_id` revokes nothing: the DTO requires the capability
  (`backend/src/auth/dto/native-session.dto.ts`), and the lookup matches the
  capability hash (`native-session.service.ts:112-117`, the digest compared at
  `:117`).
- A replay of a valid capability whose revocation already completed answers
  the same acknowledgement and writes nothing:
  `native-session.service.ts:120-121` (`if (row.consumed_at) return
  ack(row.provider_pending);` — the terminal branch precedes the cutoff and
  the provider call).
- A provider failure stays `INDETERMINATE` while the cutoff commits:
  `native-provider-revocation-helper.ts:60-64`,
  `native-session.service.ts:92-100`.

Tests that prove it:

- `backend/src/auth/native-session.spec.ts` — 12 tests: "logout cuts the
  durable session off before revoking the request token at the provider", "a
  refresh minted after the cutoff stays revoked and effect-time intent replay
  is denied", "bind stores only the SHA-256 digest of the capability and
  rotates it", "unknown, forged, mismatched session/principal/tenant/provider
  and cross-tenant logout are refused", "a valid replay acknowledges the same
  cutoff without any further effect", "a provider failure remains INDETERMINATE
  while the cutoff commits", "cookie plus Bearer, and a capability channel
  under principal B, are rejected", "the validated DTO rejects a bare session
  id and extra authority fields", "public HTTP revocation validates channel,
  DTO, acknowledgement and throttle".

Mutation evidence: making the capability hash check a no-op failed two of the
twelve tests (`Tests: 2 failed, 10 passed, 12 total`). Restored
byte-for-byte.

Note the deferred path is explicitly undecided and labelled as such in the
code and the test: `DisabledNativeProviderSessionRevoker`
(`backend/src/auth/native-provider-revocation-helper.ts:13-17`) and the test
"NOT_PROVEN (deferred provider revocation mechanism undecided: ADR-012 7.1)"
(`native-session.spec.ts:709`). ADR-012 7.1 itself records this as open
(`ADR-012:384`). The deferred capability route still answers `REVOKED /
PENDING` and the client keeps the tombstone and the capability
(`native_logout.dart:147-158`), which is what the ADR requires of a
not-yet-implemented mechanism.

### F11 — Offline cold start without the session — NOT_EVIDENCED

What is proved:

- An unreadable or absent session entry does not stop the Drift store from
  opening, and a drain does not destroy the queue:
  `apps/flutter/test/core/offline/custody/f11_offline_cold_start_test.dart` —
  "cold start with an unreadable session entry opens Drift, reads retained
  work, captures offline and destroys nothing", "cold start after revocation
  (no session entry) still opens Drift, reads the partition and keeps the
  queue on a drain".
- The app path is covered too:
  `apps/flutter/test/core/offline/custody/f11_cold_start_app_path_test.dart` —
  "unreadable session entry: critical admission still succeeds, the ADR-011 key
  stays readable, and the Drift store opens and serves scoped reads", "a
  session entry that turns unreadable after admission restores no principal,
  deletes nothing and still opens the Drift store with its scoped reads".
- The authority never deletes an entry it could not read:
  `apps/flutter/lib/core/auth/native_session_restore.dart:19-27`.

Why it is NOT_EVIDENCED:

- ADR-012 section 8 requires that a **locked** entry defers while an
  **invalidated** entry is deleted, and says the two states "must be told apart
  first". This build cannot tell them apart, so neither branch exists.
  The repository states this in the test title: "F11 NOT_PROVEN (auth outcome
  of an unreadable entry is undecided: ADR-012 section 8 requires a locked entry
  to defer and an invalidated one to be deleted, and says the two states must be
  told apart first; this build cannot tell them apart) deny-by-default admits
  no principal and keeps the entry"
  (`f11_cold_start_app_path_test.dart:307-312`).
- The ADR's own F11 line only requires "Session entry unreadable or revoked.
  Fail if the database cannot open or scoped reads fail." — and that much
  **is** proved. The wider ADR section 8 requirement (locked vs invalidated)
  is not, and the repository says so. I record F11 as NOT_EVIDENCED because
  the F11 falsifier text names the unreadable-entry case and the wider
  section-8 behaviour is the thing the repository marks NOT_PROVEN; a reader
  must not read "F11 passed" as "the locked-vs-invalidated distinction is
  implemented". Under the narrow reading of the F11 row alone, the clause would
  pass; the surrounding ADR text is what makes it NOT_EVIDENCED.
- A second, smaller gap the repository records:
  "F11 NOT_PROVEN (partition resolution without the session:
  intentPartitionResolverProvider derives the partition from authProvider
  state, whose offline hydration from the cached identity when the session
  entry is unreadable is owned by lib/core/auth) — today the store reads
  whichever partition it is given, with no session input"
  (`f11_offline_cold_start_test.dart:135-141`).

Mutation evidence: deleting the unreadable entry in the authority's
`PlatformException` branch failed three F11 app-path tests, including "a
session entry that turns unreadable after admission restores no principal,
deletes nothing and still opens the Drift store with its scoped reads". The
narrow `f11_offline_cold_start_test.dart` file did not catch it — the app-path
file did.

### F12 — 72-hour offline run — NOT_EVIDENCED

What is proved:

- The run itself exists and passes:
  `apps/flutter/test/core/offline/custody/f12_offline_72h_test.dart` — "72 h
  with no network: no sign-out, nothing cleared, no budget burned, every intent
  delivered on reconnect" and "72 h with the refresh endpoint down: no
  sign-out, nothing cleared, all delivered once refresh recovers". The fake
  clock steps 15 minutes for 72 hours and checks the credential entry and the
  fence after every step (`:33-51`).

Why it is NOT_EVIDENCED:

- ADR-012 F12 names four failure conditions. Two of them cannot be exercised
  at all, because the mechanisms do not exist:
  - the **offline lease** — "NestJS issues no offline lease and nothing
    charges one" (`f12_offline_72h_test.dart:9-12`), and the repository's own
    test title says "F12 NOT_PROVEN (offline capture lease: ADR-012 section 6
    says NestJS issues a lease at bind that is charged on read and fails closed
    on clock rollback; no lease is issued or stored, so neither boundary exists
    to falsify) — today capture is still accepted after 8 days offline and
    after a 30-day clock rollback" (`:117-121`);
  - the **O10 re-bind** — "F12 NOT_PROVEN (O10: a typed intent records no
    capture generation and no profile RPO count, so an intent captured before a
    re-authentication of the same principal and scope is re-bound on reconnect
    instead of being quarantined and counted, and the NestJS re-check the
    clause requires is not called) — today a new generation still delivers it"
    (`:143-147`).
- There is no per-journey RPO, loss window or lease length anywhere in the
  repository to count an undeliverable intent against, so F12's last sentence
  ("without O10, fail if any such intent exists and the profile does not count
  it in the RPO") cannot be evaluated either.

Verified independently: `grep -rni 'lease' backend/src/auth/native-session*.ts`
returns nothing and `grep -rni 'offline_lease' apps/flutter/lib/`
returns nothing.

Mutation evidence: making an indeterminate refresh erase the credential in the
authority failed "F12 ADR-012-S6 BP-OFFLINE-REPAIR-001 INV-SEC-025 72 h with
the refresh endpoint down: no sign-out, nothing cleared, all delivered once
refresh recovers". Restored byte-for-byte.

### F13 — Android backup exclusion — PASS

Implementation:

- `android:allowBackup="false"` stays in the manifest
  (`apps/flutter/android/app/src/main/AndroidManifest.xml:28`).
- `android:dataExtractionRules="@xml/data_extraction_rules"` and
  `android:fullBackupContent="@xml/backup_rules"` are declared
  (`AndroidManifest.xml:29-30`).
- Both rule files exclude the flutter_secure_storage pref files and the Drift
  database under `<cloud-backup>` and `<device-transfer>`
  (`apps/flutter/android/app/src/main/res/xml/data_extraction_rules.xml`,
  `apps/flutter/android/app/src/main/res/xml/backup_rules.xml`).

Tests that prove it:

- `apps/flutter/test/core/auth/android_backup_exclusion_test.dart` — "F13
  OWNER-NATIVE-001 manifest keeps allowBackup false", "F13 OWNER-NATIVE-001
  manifest declares dataExtractionRules and fullBackupContent resources that
  exist", "F13 OWNER-NATIVE-001 data extraction rules exclude secure storage
  and the Drift database from cloud backup and device transfer", "F13
  OWNER-NATIVE-001 full backup content excludes secure storage and the Drift
  database". The Drift file name is read from the source, so a rename the
  rules miss fails the test (`:32-39`).

Mutation evidence: removing the
`<exclude domain="sharedpref" path="FlutterSecureStorage.xml" />` line from
`data_extraction_rules.xml` failed "F13 OWNER-NATIVE-001 data extraction
rules exclude secure storage and the Drift database from cloud backup and
device transfer". Restored byte-for-byte.

**Finding F13-a (MEDIUM, does not affect the F13 verdict but blocks D4).**
The same test file contains a case that asserts the *absence* of the ADR's
Android requirement: "F13 NOT_PROVEN (explicit AndroidOptions with a Keystore
security-level check needs app_secure_storage.dart, a core-session file
outside this slice, plus a KeyInfo platform channel) — today the plugin
defaults apply" (`android_backup_exclusion_test.dart:109-118`). Independently
verified: `grep -rn 'AndroidOptions' apps/flutter/lib/` returns nothing, and
`grep -rni 'securitylevel|KeyInfo|StrongBox'` finds nothing in
`apps/flutter/lib/core/auth/`. ADR-012 section 3 requires "explicit
`AndroidOptions` instead of plugin defaults" and a startup security-level
read; neither exists. F13 is about backup exclusion only, so it passes; the
Android hardening the ADR asks for is unbuilt and is the reason D4 cannot pass.

### F14 — Verifier stays honest — PASS

Implementation:

- A custody claim counts only when `INV-SEC-022` has landed, an **Accepted**
  threat model is cited and an **Accepted** ADR is cited:
  `scripts/verify-session-custody-claims.mjs:62-83`.
- An Accepted ADR counts as custody evidence only when it carries the
  `Custody-Evidence: INV-SEC-022` marker:
  `scripts/verify-session-custody-claims.mjs:127`, applied at `:154-160`.
- A missing evidence directory fails closed rather than answering "no
  evidence" (`scripts/verify-session-custody-claims.mjs:134-137`).
- The release gate refuses to publish without an approved record:
  `scripts/check-native-release-approval.sh` — on this tree it prints "Native
  release profile is DISABLED: docs/architecture/native-release-profile-approval.json
  is missing."

Tests that prove it:

- `scripts/verify-session-custody-claims.test.mjs` — 11 tests, including "F14
  INV-SEC-022 Proposed ADR is not custody evidence, even when it carries the
  Custody-Evidence marker", "F14 INV-SEC-022 Accepted ADR without marker is
  not evidence, even under the custody ADR file name", "FR-001 a proposed ADR
  file does not count as accepted evidence", "INV-SEC-022 an accepted ADR on
  another topic (no Custody-Evidence line) is not custody evidence", and "US-
  34.1 an absent approval record is no claim; an unreadable or symlinked one
  fails closed".
- On this tree: `Custody claims verified: 0 claim(s),
  custodyAccepted=false.` and `Credential channels verified: 0 admitted
  operation(s), nativeReleaseEnabled=false, custodyAccepted=false.`

**Finding F14-a (LOW, governance).** ADR-012 owner decision O9 asks whether the
release gate should "resolve the ADR id to an existing file with Accepted
status and the custody marker". `scripts/check-native-release-approval.sh:12`
still says in its own header comment: "The ADR id is not resolved to a file
(owner decision)." O9 was decided on 2026-11-20 ("Yes. Extend the gate under
INV-VERIFY-082"), so the gate is behind the recorded decision. It is not a
security hole today — the file is missing, so the gate refuses to publish — but
it must be closed before any profile is enabled.

### F15 — Rejected sync is visible — PASS

Implementation:

- A rejected replay is held for a person, not dropped:
  `apps/flutter/lib/core/offline/sync_dio_failure_helper.dart` — a 403 that
  is not a replay-context mismatch is moved to attention (the `access_removed`
  envelope path), and a 403 that *is* a context mismatch only touches the
  attempt so a later session for the same owner can replay it
  (`apps/flutter/lib/core/offline/sync_dio_failure_helper.dart:32-38`).
- The attention list that feeds the UI reads those rows:
  `apps/flutter/lib/core/offline/intent_status/intent_attention_provider.dart`.

Tests that prove it:

- `apps/flutter/test/core/offline/custody/f15_rejected_sync_visible_test.dart` —
  "F15 BP-OFFLINE-REPAIR-001 …" covering both shapes (a whole-batch HTTP 403
  and a per-item `UNAUTHORIZED` / `SYNC.AUTHORITY.CHANGED` answer) and the
  shipped mounting through `SyncStatusBanner` and `intentAttentionProvider`.
- `apps/flutter/test/core/offline/custody/f15_legacy_queue_test.dart` — "an
  access_removed rejection keeps the operation and its work and lists it as
  needing attention", and the copy-level case "is listed as an access conflict
  with one administrator action, and the intent reads as held (quarantined),
  never as 'other / contact support'".

Mutation evidence: making a 403 mark the intent permanently failed instead of
holding it for attention failed "F15 BP-OFFLINE-REPAIR-001 legacy queue: an
access_removed rejection is listed as an access conflict with one
administrator action, and the intent reads as held (quarantined), never as
'other / contact support'". Restored byte-for-byte.

## 3. Device falsifiers D1..D6 — all NOT_EVIDENCED

ADR-012 defines D1..D6 as "Device tier (release-profile evidence on real OS
and package versions)". None of them can be satisfied by a host test, and no
device-tier record exists in this repository:

- `docs/architecture/native-release-profile-approval.json` does not exist (the
  release gate prints "Native release profile is DISABLED: … is missing").
- No device-evidence file, receipt or artefact for the native custody
  representation exists anywhere under `docs/`.
- The repository's own tests say so:
  "FR-022 and US-26.1 are titled NOT_PROVEN: their real guarantee is an
  inspection of PLATFORM storage on a real device against an at-rest
  representation that is still a pending threat-model/ADR decision. These host
  tests inspect an in-memory stand-in only and earn no credit."
  (`apps/flutter/test/core/auth/bp_native_provider_custody_rows_test.dart:2-5`).

| Clause | What it needs | Why it is NOT_EVIDENCED |
| --- | --- | --- |
| D1 | Keychain/Keystore, preferences, Drift, logcat/oslog and a crash-report dump after login, refresh, restart, background sync, process kill and logout. | No device dump exists. The host-side equivalent (`fr_023_no_access_token_at_rest_test.dart`) inspects an in-memory fake and is explicitly credited with nothing. |
| D2 | Locked-device background sync, screen-lock removal and re-add, OS upgrade, app upgrade, kill between rotate and persist. | No device run exists. The crash window is explicitly open in ADR-012 section 5 (`ADR-012:308-314`) and in the threat model's R2. |
| D3 | iOS encrypted backup restored to a new device, Android device transfer, uninstall and reinstall. | No device run exists. The host-side backup rules test proves the *manifest*, not a transfer. |
| D4 | A low-end Android with and without secure hardware, reporting StrongBox or TEE. | No device run exists, and the code it would test is absent: no `AndroidOptions` and no `KeyInfo` probe in `apps/flutter/lib/` (see F13-a). |
| D5 | A rooted device: show the refresh token is extractable, then revoke server-side, and show the token no longer works. | No device run exists. The server-side revocation is built and tested (F10), but the device half is not. |
| D6 | User A offline with queued work; user B signs in; A's work is neither seen, sent nor deleted by B. | No device run exists. The code-level primitives (generation fence, identity-prefix purge, owner-scoped purge) are proved for the legacy queue, but the two-principal device run is not. |

This is consistent with the ADR's own position: activation step 5 requires
"the CI falsifiers F1-F15 passing and the device evidence D1-D6 recorded
against real OS and package versions" (`ADR-012:601-602`), and the ADR
explicitly does not carry the `Custody-Evidence: INV-SEC-022` marker
(`ADR-012:589-591`).

## 4. Threats from the threat model not mitigated in code

The threat model (`TM-NATIVE-SESSION-CUSTODY.md`) has 38 threats. Reading it
against this tree, the following are **not mitigated in code**. Each is either
"not built" or "built only for the legacy path". None of them is a new defect
introduced by this branch; they are the open items the ADR and the threat model
already declare.

| ID | Threat | State in this tree | Evidence |
| --- | --- | --- | --- |
| N2 | Same-UID malware or root reads the entry. | **Not mitigated.** The threat model itself says "Revocation path not built (G8)". The provider revocation exists only for the online path; the deferred path is the disabled adapter. | `backend/src/auth/native-provider-revocation-helper.ts:13-17`; `TM-NATIVE-SESSION-CUSTODY.md:122` |
| N6 | Android keystore is software-only. | **Not mitigated.** No security-level check exists at all; the plugin defaults apply. | `grep -rn 'AndroidOptions' apps/flutter/lib/` → NONE; `android_backup_exclusion_test.dart:109-118` |
| N9 | SDK signs out locally on cold start and deletes the stored token. | **Mitigated in code** (`removeFromSdk` is a no-op) — but only because the SDK is also never handed a restorable session. The defence is structural, not defensive. | `native_session_sdk_bridge.dart:95`; `native_session_bootstrap.dart:53-55` |
| N12 | Bearer goes to a non-NestJS host. | **Partly mitigated.** The origin check exists (`auth_interceptor.dart:162-171`) and a host-side test proves a storage host receives no bearer, but the threat model records "No dedicated F or D. … Falsifier missing." | `apps/flutter/test/core/auth/bp_native_provider_custody_rows_test.dart:57-60`; `TM-NATIVE-SESSION-CUSTODY.md:137` |
| N13 | Network attacker reads or alters Auth or NestJS traffic. | **Not mitigated and not modelled in ADR-012.** HTTPS only, system trust anchors, no pinning. The threat model states "Not modelled in ADR-012" and "None" for the falsifier. | `TM-NATIVE-SESSION-CUSTODY.md:143`; `apps/flutter/android/app/src/main/res/xml/network_security_config.xml` |
| N17 | A user or admin disputes that a session was revoked; nothing records custody events. | **Not mitigated.** ADR-012 requires no custody audit trail, and none exists. | `TM-NATIVE-SESSION-CUSTODY.md:147`; no custody-event store in `apps/flutter/lib/core/auth/` |
| N23 | Cached business data in plain Drift is copied by backup or forensics. | **Partly mitigated.** ADR-011's SQLCipher path exists in code (`apps/flutter/lib/core/database/local_store_errors.dart:34-38` refuses when
  `PRAGMA cipher_version` is empty) but ADR-011 is `Proposed` and the activation step 3 requires it built. | `apps/flutter/lib/core/database/local_store_errors.dart:34-38`; `docs/architecture/ADR/ADR-011-NATIVE-OFFLINE-STORE-ENCRYPTION.md:3` |
| N27 | App-switcher or screenshot capture of cached data. | **Not mitigated and out of scope.** No `FLAG_SECURE` or equivalent. | `grep -rn 'FLAG_SECURE' apps/flutter/` → none |
| N29 | B's session sends A's queued intent. | **Mitigated for the legacy queue** (generation + principal + tenant fence) and **not for typed intents** — see F7. | `session_generation_fence.dart:14-20`; `f7_stale_generation_test.dart:58-64` |
| N31 | A's push notifications reach B. | **Mitigated in code** (the push token is unregistered first, while still authenticated) but **no falsifier names it** — the threat model says so. | `apps/flutter/lib/core/auth/auth_sign_out.dart:65-68`; `TM-NATIVE-SESSION-CUSTODY.md:181` |
| N32 | A lost device keeps a live remote session. | **Partly mitigated.** The native logout sets the cutoff and revokes at the provider (F10); the native session list / revoke routes are still proposals, so "revoke this device" from another session is unbuilt. | `native-session.service.ts:86-101`; `ADR-012:408-413` |
| N33 | The revocation capability is forged, replayed or used under another principal. | **Mitigated** (single-use digest, per-session scope, no Cookie/Bearer channel) — F10 proves it. | `native-session.service.ts:112-124`; `native-session-channel-guard.ts:22-26` |
| N34 | An attacker who reads the capability can force-sign-out the user. | **Not mitigated and accepted as a design trade-off.** The threat model records it as R6; ADR-012 7.1 records the capability as revoke-only and does not weigh the denial. | `TM-NATIVE-SESSION-CUSTODY.md:189`, `:215-216` |
| N35 | The deferred revocation is lost on uninstall. | **Not mitigated; an honest limit.** ADR-012 7.1 states it and the threat model records R3. | `ADR-012:385-391`; `TM-NATIVE-SESSION-CUSTODY.md:190` |
| N36 | An insider mints sessions, reads tokens from logs, or abuses the revoke routes. | **Not mitigated and not modelled in ADR-012.** | `TM-NATIVE-SESSION-CUSTODY.md:191` |
| N37 | The client-side kill switch is bypassed on a rooted device. | **Not mitigated by design.** The threat model says the switch "is a release-governance control, not a security boundary". | `TM-NATIVE-SESSION-CUSTODY.md:192` |

Threats the threat model marks as already handled and that this review
independently confirmed: N1 (iOS class, `app_secure_storage.dart:12-14`),
N3/N10 (compare-and-swap, `secure_supabase_local_storage.dart:57-75`),
N11 (private constructor, `native_session_authority.dart:34`), N14/N15 (backend
cutoff and the replay guard), N16 (the outage path), N18 (the isolate mutex),
N19/N20 for the legacy queue, N21 (deferred work), N22 (the backup rules),
N26 (the tombstone holds no credential), N28/N30 (the owner fence, the count and
the confirmation), N38 (deep links carry no credential).

Two further observations the threat model does not name as threats:

- **The crash window (ADR-012 section 5, R2) is real and unclosed.** If the
  process dies between the provider's rotation and the persist, the stored
  token is already spent. The implementation narrows but does not close it:
  `_sdkRefresh` persists inside the caller's lock and reads back
  (`apps/flutter/lib/core/api/native_session_refresh.dart:109-123`). ADR-012
  states this itself and leaves crash-atomic custody open.
- **The deferred provider revocation has no mechanism.** The capability route
  sets the cutoff and answers `REVOKED / PENDING`
  (`native-session.service.ts:120-124`, the deferred adapter call at `:123`), but nothing revokes at the provider
  on that path; `DisabledNativeProviderSessionRevoker` returns
  `PROVIDER_REVOCATION_UNAVAILABLE`
  (`native-provider-revocation-helper.ts:13-17`). ADR-012 7.1 records this as
  open (`ADR-012:384`).

## 5. Findings this review raises against the ADR and the threat model

These are review findings, not code defects. Each cites the place to change.

1. **The ADR's "What the code does today" section is stale in a way that
   inverts its own conclusion.** `ADR-012:102-103` says the authority
   constructor is public and the interceptor builds a second instance;
   `ADR-012:111-112` says there are two writers of the session key and that
   `native_session_refresh.dart:143` writes directly. All of that is now
   false: `native_session_authority.dart:34` is private,
   `auth_interceptor.dart:35` resolves the per-isolate authority, and the
   refresher writes only through `NativeSessionEntryWriter.compareAndSwap`
   (`native_session_refresh.dart:116-122`, `:174-178`). A reader of the ADR
   alone would conclude the opposite of the truth about the strongest control
   in the design. The section should be re-baselined against this tree.

2. **Three test titles carry stale "the authority exposes none" claims.**
   `f5_replay_rules_test.dart:188-190`, `f7_stale_generation_test.dart:59-61`
   and `f12_offline_72h_test.dart:143-147` all say the authority or the
   refresher has no session generation. It has had one since
   `native_session_generation.dart` was added. The real gaps are the replay
   binding, the typed-intent schema and the lease — not the authority. Stale
   gap statements send a later fixer to the wrong file.

3. **The OS file-lock half of ADR-012 4.4 is unproved (F3-a).** Removing
   `handle.lock(FileLock.blockingExclusive)` leaves the whole F3 suite green.
   The lock is the only cross-**process** guard in the design, and it needs
   its own falsifier (two processes, one provider fake, reuse interval 0).

4. **The `KNOWN_AUTHORITY_NON_CONFORMANCES` allowlist entry is stale
   (F1).** `scripts/session-custody-store-scan.mjs:72-79` still names
   `refresh_only_session.dart` as a persist-key writer outside the CAS, but
   that write now goes through `migrateRefreshOnlySession` →
   `compareAndSwap` (`secure_supabase_local_storage.dart:100-115`). It is
   reported as a non-conformance, so the direction is safe, but the entry
   should be removed or re-pointed so the scan stops naming a fixed defect.

5. **The release gate is behind owner decision O9 (F14-a).**
   `scripts/check-native-release-approval.sh:12` still says "The ADR id is
   not resolved to a file (owner decision)", but O9 was decided Yes on
   2026-11-20. The gate must resolve the ADR id to a file with Accepted
   status and the `Custody-Evidence: INV-SEC-022` marker before any profile is
   enabled.

6. **The Android storage hardening the ADR requires is absent (F13-a).**
   ADR-012 section 3 requires explicit `AndroidOptions` and a startup
   `KeyInfo` security-level read. Neither exists, and the repository's own
   test asserts their absence. This is the direct blocker for D4.

7. **The `INV-SEC-070` native key list was not extended for the new keys.**
   ADR-012 4.7 requires: "Each new entry in `appSecureStorage` extends the
   `INV-SEC-070` closed list of native-owned keys in the same change."
   The revocation-capability key
   (`apps/flutter/lib/core/auth/native_logout_port.dart:48-49`) and the
   tombstone are new. The Semgrep rule
   `brightpath-no-native-storage-key-in-portal`
   (`.claude/semgrep/brightpath-invariants.yml:901-913`) does not name
   `revocation_capability`, `auth_identity_` or the Drift database key
   (`grep -c 'revocation_capability' .claude/semgrep/brightpath-invariants.yml`
   → 0). The list is in the same file the rule reads, so extending it is a
   one-line change; today the portal could address a native-owned key without
   the gate firing.

8. **The threat model's actor list is incomplete, and it says so.** X4
   (malicious app), X5 (network attacker), X7 (compromised backend session)
   and X8 (insider) have no ADR-012 control, and N13 and N36 have no
   falsifier at all (`TM-NATIVE-SESSION-CUSTODY.md:72-76`, `:143`, `:191`).
   R8 names this. The threat model should either add the falsifiers or make
   the exclusion explicit in ADR-012, because "not modelled" and "modelled and
   accepted" look identical to a reader of the ADR alone.

9. **ADR-012 7.1's Open item is now implemented as an open item with no
   owner-visible state.** `ADR-012:384` says "the mechanism for deferred
   provider revocation is undecided; the disabled NativeProviderSessionRevoker
   adapter is the placeholder". The adapter exists
   (`native-provider-revocation-helper.ts:13-17`) and the client keeps the
   tombstone and the capability while pending
   (`native_logout.dart:156-161`), so the *behaviour* is right. The remaining
   gap is only the provider call, and no decision record names who owns it.

## 6. Comparison with the author's own review

`docs/security/NATIVE_SESSION_CUSTODY_REVIEW.md` is dated 2026-09-05 and
describes the implementation as it was before this branch. It is an
implementation-author review and states that itself ("Status:
implementation-author review; independent review remains open").

Where it is right and still holds:

- Its defect 1 ("`secure_supabase_local_storage.dart` persists the SDK session
  while `auth_token_store.dart` and `native_session_refresh.dart` separately
  write access and refresh keys") is now **fixed**: the private constructor,
  the single `NativeSessionEntryWriter` and the compare-and-swap path close
  it, and the mutation proves the scan catches a regression.
- Its defect 2 ("Its instance-local mutex still cannot coordinate other
  clients or engines") is now **fixed** for isolates and processes: the
  isolate mutex plus the OS file lock are in place, and the non-exclusive
  mutation fails four F3 tests.
- Its defect 3 ("The interval between that check, awaited writes, request
  replay and terminal cleanup still needs one atomic authority with a matching
  account epoch") is now **largely fixed**: the CAS writer, the read-back
  verification and the session generation are the account epoch. The crash
  window that remains is explicitly declared open in ADR-012 section 5 and
  in R2.
- Its defect 4 ("Generic replay of every 401 lacks the operation-specific
  retry contract") is **fixed** by `replay_policy_guard.dart`, but only for
  the conditions it can see. The generation condition is still missing — see
  F5.
- Its defect 5 ("Secure storage's platform options do not prove device backup,
  restore, migration, locked-key, invalidation or compromised-device
  guarantees. Keep these release criteria open until tested on the target
  platforms.") is **still true**. The backup *rules* exist (F13), but the
  device guarantees it names — locked-key, invalidation, restore, compromised
  device — are exactly D1-D6, and none of them has a record.

Where it is now **stale** and must not be relied on:

- It names the pinned versions as "supabase_flutter 2.16.0, supabase 2.14.0
  and gotrue 2.26.0" (`:9-11`). The lockfile pins supabase_flutter 2.18.3 and
  gotrue 2.27.3 (`apps/flutter/pubspec.lock:1402`, `:632`) — the same drift
  the threat model flags as R10.
- Its "Next implementation order" section describes work that is now done:
  "Prove SDK session restoration and refresh outcomes with a controlled
  provider transport" — done (`adr_012_f2_sdk_runtime_test.dart` runs the real
  pinned client against a loopback provider); "define and review the
  single-authority state machine" — done (`native_session_authority.dart`);
  "migrate both foreground and background consumers together" — done
  (`native_session_refresh.dart` serves both); "test account changes,
  concurrent refresh, response loss, process death, locked keys, logout and
  recovery" — done except process death and locked keys, which remain the
  declared crash window and the D2 device tier.
- Its "Alternatives requiring a decision" table presents three candidates.
  ADR-012 chose the second ("Refresh-only secure custody with a custom
  session authority") and built it. The table is now a historical record, not
  an open decision.
- Its recommendation "evaluate the first candidate as the smallest coherent
  way to retain SDK-supported offline recovery" was **not** followed, and the
  ADR explains why in its section 4.3 (`ADR-012:224-243`): with the refresh-only
  format, turning auto-refresh off alone is unsafe in gotrue 2.27.3, because
  `recoverSession` on an expired session signs out locally and the SDK's
  `signedOut` handler answers with `removePersistedSession`. The ADR's
  solution — the adapter answers `hasAccessToken()` false and
  `accessToken()` null, so the SDK has nothing to recover — is verified by the
  pinned-SDK runtime test. The author review's concern was correct and was
  answered, not dismissed.

Net: the author's review identified the five defects this branch set out to
fix, and four of them are now closed with mutation-proved falsifiers. Its
fifth — the device guarantees — is still open and is the reason D1-D6 cannot
be marked. Its version information and its "next implementation order" are
stale and should be marked as superseded by ADR-012 rather than left in the
tree to be read as current.

## 7. What this review did not do

- No source file was edited. Every mutation described above was applied to a
  working copy, the named test was run, and the file was restored
  byte-for-byte; `git status --short` is empty at the end of the session.
- The full backend suite was not run (the canonical runner owns that); only
  `backend/src/auth/native-session.spec.ts` was run, with `--maxWorkers=3`.
- The full Flutter suite was not run; only the custody-relevant files and
  directories were run, with `--concurrency=3`.
- No live Supabase, Vercel or Stripe surface was touched; no deployment, no
  migration apply, no GitHub write.
- `docs/architecture/native-release-profile-approval.json` was not created:
  O11 requires the owner's acceptance, and this review is not the owner.
- The generated Drift sources (`*.g.dart`) are gitignored build artefacts that
  were absent from this clone; `dart run build_runner build
  --delete-conflicting-outputs` was run to regenerate them so the Flutter
  tests could compile. `git status --short` stayed empty afterwards.

## 8. Commands run in this session, with their result lines

Every line quoted in this report is one of these.

| # | Command | Result line(s) |
| --- | --- | --- |
| 1 | `node --test scripts/session-custody-store-scan.test.mjs` | `ℹ pass 17` / `ℹ fail 0` |
| 2 | `node scripts/session-custody-store-scan.mjs` | `Credential stores verified: native authorities=1, known non-conformances=1 (not a pass; release blockers).` |
| 3 | `node --test scripts/verify-session-custody-claims.test.mjs` | `ℹ pass 11` / `ℹ fail 0` |
| 4 | `node scripts/verify-session-custody-claims.mjs` | `Custody claims verified: 0 claim(s), custodyAccepted=false.` and `Credential channels verified: 0 admitted operation(s), nativeReleaseEnabled=false, custodyAccepted=false.` |
| 5 | `bash scripts/check-native-release-approval.sh` | `::error::Native release profile is DISABLED: docs/architecture/native-release-profile-approval.json is missing. Publishing requires the accepted session-custody ADR and an approved release profile.` |
| 6 | `cd apps/flutter && flutter test --concurrency=3 --reporter=compact test/core/auth test/core/offline/custody test/core/api/auth_interceptor_coverage_test.dart test/core/api/auth_interceptor_revoked_identity_test.dart test/core/api/native_session_refresh_test.dart` | `00:22 +354: All tests passed!` |
| 6b | The same plus `test/features/auth/f8_logout_discard_dialog_test.dart` (final re-run after all mutations were restored) | `00:15 +357: All tests passed!` |
| 7 | `cd apps/flutter && flutter test --concurrency=3 --reporter=compact test/core/offline/custody` | `00:08 +45: All tests passed!` |
| 8 | `cd apps/flutter && flutter test --concurrency=3 --reporter=compact test/core/auth test/core/api/auth_interceptor_coverage_test.dart test/core/api/auth_interceptor_revoked_identity_test.dart test/core/api/native_session_refresh_test.dart` | `00:17 +309: All tests passed!` |
| 9 | `cd backend && npx jest src/auth/native-session.spec.ts --maxWorkers=3` | `Test Suites: 1 passed, 1 total` / `Tests: 12 passed, 12 total` |
| 10 | Per-file Flutter runs (F2_F4 13, F2_sdk 4, F3 6, F9 6, F13 5, F8 14, F8notifier 3, F12 4, F11 3, F5 8, F6 5, F7 3, F15 6, rotfence 2) | each `All tests passed!` |
| 11 | Mutation: `beginSignIn` activation guard removed | `00:00 +10 -3: Some tests failed.` with `00:00 +0 -1: F4 INV-SEC-022 kill switch gates sign-in and persistence F4 INV-SEC-022 real beginSignIn guard refuses a disabled ceremony [E]` and `Expected: <0>` / `Actual: <1>` |
| 12 | Mutation: `CeremonyOnlyLocalStorage` offers the stored session | `00:00 +12 -1: Some tests failed.` with `00:00 +12 -1: F2 INV-SEC-025 the SDK neither deletes nor overwrites the entry ADR-012 4.3 F2(b) bootstrap adapter never offers a restorable session [E]` |
| 13 | Mutation: `removeFromSdk()` deletes the entry | `00:00 +12 -1: Some tests failed.` with `00:00 +7 -1: F2 INV-SEC-025 the SDK neither deletes nor overwrites the entry F2(c) INV-SEC-025 an SDK signedOut remove deletes nothing before the authority fences the generation; the authority clear does [E]` |
| 14 | Mutation: the isolate mutex grants every waiter at once | `00:26 +2 -4: Some tests failed.` with `00:06 +0 -1: F3 INV-SEC-025 two isolates refresh together: one rotation, no reuse revocation, the waiter re-reads under the lock and adopts the hand-off, and the generation is kept [E]` |
| 15 | Mutation: the OS file lock removed | `00:03 +6: All tests passed!` (the F3-a finding) |
| 16 | Mutation: the capability deleted before an acknowledged revocation | `00:11 -3: Some tests failed.` with `00:00 +0 -1: ADR-012 7.1 F8 F10 HTTP deferred reply deletes custody only on full ack [E]` |
| 17 | Mutation: logout purges the owner queue unconditionally | `00:13 -1: Some tests failed.` with `00:00 +4 -1: F8 NATIVE-SESSION-AC-002 with no confirmer unsynced work is never discarded: it stays fenced to its owner while credentials go [E]`, and `00:01 -1: F8 NATIVE-SESSION-AC-002 bare AuthNotifier.signOut never discards unsynced work but still purges credentials [E]` |
| 18 | Mutation: the reinstall purge skipped | `00:02 -4: Some tests failed.` with `00:00 +0 -1: F9 ADR-012-S3 OWNER-NATIVE-001-3 missing install marker deletes every leftover entry before Auth is admitted, then writes the marker [E]` |
| 19 | Mutation: the secure-storage file removed from `dataExtractionRules` | `00:04 -1: Some tests failed.` with `00:00 +2 -1: F13 Android backup exclusion (ADR-012 section 3, OWNER-NATIVE-001) F13 OWNER-NATIVE-001 data extraction rules exclude secure storage and the Drift database from cloud backup and device transfer [E]` |
| 20 | Mutation: every provider failure treated as revocation | `00:02 -3: Some tests failed.` with `00:00 +0 -1: F6 INV-SEC-025 provider 503 during an intent drain keeps the credential, the fence and the queue, and charges no retry [E]` |
| 21 | Mutation: the generation fence disabled | `00:01 -3: Some tests failed.` with `00:00 +0 -1: ADR-012 F7 the WorkManager drain does not dispatch, and quarantines, an intent captured before a same-principal re-login [E]` |
| 22 | Mutation: `decideClientReplay` always replays | `00:05 -3: Some tests failed.` with `00:00 +1 -3: F5 NOT_PROVEN (interceptor owned by core slice; session generation: the authority exposes none (TM G11), SyncReplayBinding has no generation field and AuthInterceptor _mayRefetch passes no current ReplayBinding) — today a sync-scope replay after a same-principal re-login is still approved [E]` |
| 23 | Mutation: the unreadable session entry is deleted | `00:01 -3: Some tests failed.` with `00:00 +1 -2: F11 ADR-012-S6 a session entry that turns unreadable after admission restores no principal, deletes nothing and still opens the Drift store with its scoped reads [E]`; the narrow `f11_offline_cold_start_test.dart` still reported `00:00 +3: All tests passed!` |
| 24 | Mutation: an indeterminate refresh erases the credential | `00:00 +3 -1: Some tests failed.` with `00:00 +1 -1: F12 ADR-012-S6 BP-OFFLINE-REPAIR-001 INV-SEC-025 72 h with the refresh endpoint down: no sign-out, nothing cleared, all delivered once refresh recovers [E]`, and `00:01 -4: Some tests failed.` with `F6 INV-SEC-025 provider malformed 200 during an intent drain keeps the credential, the fence and the queue, and charges no retry [E]` |
| 25 | Mutation: a 403 rejection marks the intent permanently failed | `00:01 -1: Some tests failed.` with `00:00 +1 -1: F15 BP-OFFLINE-REPAIR-001 legacy queue: an access_removed rejection is listed as an access conflict with one administrator action, and the intent reads as held (quarantined), never as "other / contact support" [E]` |
| 26 | Mutation: a second writer of the persist key | `::error::CREDENTIAL_STORE_VIOLATION surface=native kind=platform_secure_adapter location=apps/flutter/lib/core/auth/refresh_only_session.dart:138 reason=second_authority` (scan exit 1) |
| 27 | Mutation: the capability hash is not checked | `Test Suites: 1 failed, 1 total` / `Tests: 2 failed, 10 passed, 12 total` |
| 28 | `grep -rn 'AndroidOptions' apps/flutter/lib/` | (no output) |
| 29 | `grep -c 'revocation_capability' .claude/semgrep/brightpath-invariants.yml` | `0` |
| 30 | `grep -rni 'offlineLease\|offline_lease' apps/flutter/lib/` | (no output) |
| 31 | `grep -rni 'lease' backend/src/auth/native-session*.ts` | (no output) |
| 32 | `git status --short` (after all mutations) | (no output) |

## 9. Final line

ADR012: PASS=11 FAIL=0 NOT_EVIDENCED=F5,F7,F11,F12,D1,D2,D3,D4,D5,D6
