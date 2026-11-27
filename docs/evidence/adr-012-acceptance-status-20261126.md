# ADR-012 acceptance status: measurement (2026-11-26)

- Subject: `docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md` (Status: Proposed)
- Tree: branch `docs/adr012-status-20261126`, base `e81b6b8d3f` (origin/dev)
- Kind: measurement only. No production code, test, ADR status or profile was
  changed. `approvedNativeCustodyProfiles` is still empty
  (`apps/flutter/lib/core/auth/native_custody_activation.dart:28`).
- Inputs read: ADR-012 (Decision 1-9, F1-F15, D1-D6, O1-O11), ADR-011, and
  `docs/audit/ADR012_INDEPENDENT_REVIEW_20261125.md` (HEAD `9a386a125e`). That
  review is older than the three commits that changed F7, F11 and F12
  (`a5a741e537`, `ac4916c9b9`, `642f6e3edb`, all 2026-11-25), so every verdict
  below comes from this tree and a run made in this session.
- Missing inputs: `docs/evidence/` did not exist before this file was added.
  `native-emulator-20261126.md`, `android-release-build-20261126.md` and
  `ios-release-build-20261126.md` are not in this clone (a `find` over the
  repository returned nothing). This document cites nothing from them.

## How the runs were made

Generated sources: `cd apps/flutter && FLUTTER_SUPPRESS_ANALYTICS=true flutter pub get && dart run build_runner build --delete-conflicting-outputs`
ended `Built with build_runner/aot in 1064s; wrote 2692 outputs.` and `EXIT=0`.

Flutter groups ran one after another from `apps/flutter` with
`flutter test --concurrency=3 --reporter=compact <paths>`, one log per group.
The host load average was about 100 during the runs (`uptime`:
`load averages: 62.12 104.79 107.82`).

| Group | Paths |
| --- | --- |
| F2_F4 | `test/core/auth/adr_012_f2_f4_custody_gate_test.dart`, `adr_012_f2_sdk_runtime_test.dart`, `adr_012_restore_stamp_fence_test.dart`, `adr_012_rotation_fence_test.dart` |
| F3 | `test/core/auth/adr_012_f3_cross_isolate_single_flight_test.dart`, `adr_012_f3_engine_shutdown_retirement_test.dart` |
| F5 | `test/session_custody/adr012_f5_replay_rules_test.dart`, `test/core/offline/custody/f5_replay_rules_test.dart` |
| F6 | `test/core/offline/custody/f6_outage_never_signs_out_test.dart`, `test/core/api/native_session_refresh_test.dart`, `auth_interceptor_coverage_test.dart`, `auth_interceptor_revoked_identity_test.dart` |
| F7 | `test/session_custody/adr012_f7_stale_generation_test.dart`, `test/core/offline/custody/f7_stale_generation_test.dart`, `f7_dispatch_paths_test.dart`, `f7_entry_points_test.dart` |
| F8 | `test/core/auth/f8_logout_purge_test.dart`, `f8_auth_notifier_sign_out_test.dart`, `http_native_logout_port_test.dart`, `test/features/auth/f8_logout_discard_dialog_test.dart` |
| F9 | `test/core/auth/f9_reinstall_purge_test.dart` |
| F11 | `test/session_custody/adr012_f11_offline_cold_start_test.dart`, `test/core/offline/custody/f11_offline_cold_start_test.dart`, `f11_cold_start_app_path_test.dart` |
| F12 | `test/session_custody/adr012_f12_offline_72h_test.dart`, `test/core/offline/custody/f12_offline_72h_test.dart` |
| F13 | `test/core/auth/android_backup_exclusion_test.dart` |
| F15 | `test/core/offline/custody/f15_rejected_sync_visible_test.dart`, `f15_legacy_queue_test.dart` |

Node: `node --test scripts/<file>` for each script test named below.
Backend: `cd backend && NODE_PATH=$(ls -d ../node_modules/.pnpm/tslib@2.8.1/node_modules) npx jest src/auth/native-session.spec.ts --maxWorkers=3`.

No mutation was applied in this session: only `docs/evidence/**` could be
changed. Where a verdict depends on a mutation result, it is taken from the
2026-11-25 independent review and labelled as such.

## 1. CI falsifiers F1-F15

| # | Status | Evidence run here (command -> result line) | Missing cases, or what must exist first |
| --- | --- | --- | --- |
| F1 one authority, one writer | PASSING | `node --test scripts/session-custody-store-scan.test.mjs` -> `ℹ pass 17` / `ℹ fail 0` (see "F1 run") | None for the falsifier. Housekeeping: `KNOWN_AUTHORITY_NON_CONFORMANCES` (`scripts/session-custody-store-scan.mjs:72-74`) still names `refresh_only_session.dart` although that write now goes through `NativeSessionEntryWriter.compareAndSwap` (`apps/flutter/lib/core/auth/secure_supabase_local_storage.dart:57`, `:108`). Private constructor: `native_session_authority.dart:35`, factories `:79-83`. |
| F2 SDK does not refresh or delete on its own | PASSING | F2_F4 group -> `01:00 +22: All tests passed!` | None. Auto-refresh off (`native_session_bootstrap.dart:33`, `:39`); ceremony-only adapter answers no token (`:53`, `:55`); SDK remove is a no-op (`native_session_sdk_bridge.dart:95`); stale-generation persist refused (`:85-86`). |
| F3 single flight across isolates | PARTIAL | F3 group -> `00:56 +10: All tests passed!` | The four isolate cases are covered. Not covered: the cross-process half of 4.4. The 2026-11-25 review (its command 15) removed `handle.lock(FileLock.blockingExclusive)` (`apps/flutter/lib/core/auth/native_session_lock.dart:50`) and the F3 suite stayed green (`00:03 +6: All tests passed!`). No test in `test/core/auth/adr_012_f3_*.dart` starts a second process (`grep` for `Process.` and `FileLock` in those files finds nothing). Needed: a two-process test with a provider fake at reuse interval 0 that fails when the file lock is removed. |
| F4 kill switch gates sign-in and persistence | PASSING | F2_F4 group -> `01:00 +22: All tests passed!` | None. `beginSignIn` refuses when disabled (`native_session_sdk_bridge.dart:30`); persist refused (`:72`); `EmptyLocalStorage` when disabled (`native_session_bootstrap.dart:38`). |
| F5 replay rules | PARTIAL | F5 group -> `00:20 +10 ~1: All other tests passed!` (1 skipped) | The skipped test is the generation case (`test/session_custody/adr012_f5_replay_rules_test.dart:163-185`, `skip: 'ADR-012 F5 generation condition is absent from lib/ ...'`). Missing production code: `SyncReplayBinding` has no generation field (`apps/flutter/lib/core/api/replay_policy_guard.dart:85-108`, while the generic `ReplayBinding` already has `sessionGeneration` at `:50`), and `AuthInterceptor._mayRefetch` builds the current sync binding without reading the current generation (`apps/flutter/lib/core/api/auth_interceptor.dart:121-139`). Also stale: the title at `test/core/offline/custody/f5_replay_rules_test.dart:188` says the authority exposes no generation. |
| F6 outage never signs out | PASSING | F6 group -> `00:47 +42: All tests passed!` | None. |
| F7 stale generation authorizes nothing | PARTIAL | F7 group -> `01:05 +22: All tests passed!` | Covered: legacy `SyncQueue` at all four entry points (drain, WorkManager, push wake-up, deep link: `f7_entry_points_test.dart:9-19`), and typed intents through `IntentDispatcher`, including a re-login between planning and sending (`adr012_f7_stale_generation_test.dart:132-194`). Not covered: a typed intent at the startup drain, WorkManager, push wake-up or deep link. Today those entry points do not drain typed intents at all: `bootstrapStartupSyncService` (`apps/flutter/lib/app_bootstrap_replays.dart:69`) passes no `intentDispatcher`, and `apps/flutter/lib/core/offline/background_sync.dart` has no reference to it. Only the Riverpod `SyncService` drains them (`sync_service_providers.dart:51`, `sync_service.dart:191`). No test pins this, so wiring a typed drain into one of these paths later would not fail any test. |
| F8 logout safety | PASSING | F8 group -> `00:25 +44: All tests passed!` | None for the logout sequence. Known wiring gap (does not drop work): three screens still call bare `signOut()` and never offer the count prompt (`test/core/auth/f8_auth_notifier_sign_out_test.dart:162-175`). |
| F9 reinstall purge | PASSING | F9 group -> `00:15 +6: All tests passed!` | None. |
| F10 server-side revocation | PASSING | backend jest -> `Test Suites: 1 passed, 1 total` and `Tests:       12 passed, 12 total` | None for the F10 cases. Not part of F10, still open under 7.1: deferred provider revocation is the placeholder `DisabledNativeProviderSessionRevoker` (`backend/src/auth/native-provider-revocation-helper.ts:13-15`), pinned by the test at `backend/src/auth/native-session.spec.ts:709`. |
| F11 offline cold start without the session | PARTIAL | F11 group -> `00:26 +21: All tests passed!` | Locked versus invalidated is now implemented (`apps/flutter/lib/core/storage/secure_entry_read_failure.dart:21`, `apps/flutter/lib/core/auth/native_session_restore.dart:48-54`) and tested per platform code. Missing case: scoped reads in the app path when the entry is locked. `intentPartitionResolverProvider` (`apps/flutter/lib/core/offline/intent/intent_providers.dart:32`) derives the partition from `authProvider`, and with a locked entry `authProvider` is `unauthenticated` (`f11_cold_start_app_path_test.dart:295-299`). The remaining test only reads a partition it is handed (`f11_offline_cold_start_test.dart:135-152`, titled NOT_PROVEN). Needed: offline hydration of the cached identity into a read-only partition when the entry is locked. Stale: the title at `f11_cold_start_app_path_test.dart:307-311` still says the two states cannot be told apart. |
| F12 72-hour offline run | PARTIAL | First F12 group run -> `05:32 +12 -1: Some tests failed.`: `TimeoutException after 0:00:30.000000` in "ADR-012 F12: 72 h on a fake clock ...", followed by `Bad state: Can't re-open a database after closing it`. Re-run alone with `--concurrency=1` -> `02:00 +13: All tests passed!` | All four falsifier conditions run against `IntentCaptureLease` (`apps/flutter/lib/core/offline/intent/intent_capture_lease.dart:46-104`), and both O10 branches run. Missing: (a) production never wires the lease: `intentCaptureLeaseProvider` returns `null` (`intent_providers.dart:52-60`: "Not wired yet: NestJS issues no capture lease at bind"); (b) NestJS issues no lease: `bind` in `backend/src/auth/native-session.service.ts:49` returns none; (c) no release profile names an RPO, so "counted in the RPO" is a count in a dispatcher report, not a profile figure; (d) the 30 s default timeout is too short for the 72-hour loop on a loaded host, so the run is flaky. |
| F13 Android backup exclusion | PASSING | F13 group -> `00:23 +5: All tests passed!` | None for backup exclusion (`apps/flutter/android/app/src/main/AndroidManifest.xml:28-30`). One test in this file pins the absence of explicit `AndroidOptions` (`android_backup_exclusion_test.dart:109-118`). That gap belongs to section 3 and D4, not to F13. |
| F14 verifier stays honest | PASSING | `node --test scripts/verify-session-custody-claims.test.mjs` -> `ℹ pass 11` and `ℹ fail 0` | None. On this tree: `Custody claims verified: 0 claim(s), custodyAccepted=false.` |
| F15 rejected sync is visible | PASSING | F15 group -> `01:43 +8: All tests passed!` | None. |

Also run: `node --test scripts/session-custody-channel-policy.test.mjs` ->
`ℹ pass 9`, `ℹ fail 0`; `bash scripts/check-native-release-approval.sh` ->
`::error::Native release profile is DISABLED: docs/architecture/native-release-profile-approval.json is missing. ...`

### F1 run

`node --test scripts/session-custody-store-scan.test.mjs` -> `ℹ tests 17`,
`ℹ pass 17`, `ℹ fail 0`, `ℹ skipped 0`. The mutation case passed in the
suite: `✔ F1 INV-SEC-077 mutation: a second writer of the persist key fails the scan; the one writer passes`.
The real-repository case took about 19 minutes of wall time on the loaded
host (`1133161.038792ms`), but it passed.

### Totals

- PASSING: F1, F2, F4, F6, F8, F9, F10, F13, F14, F15 (10)
- PARTIAL: F3, F5, F7, F11, F12 (5)
- MISSING: none. Every falsifier has at least one test. The PARTIAL rows list
  the production code that has to exist first.

The ADR's acceptance condition "F1-F15 pass" is not met.

## 2. Decision sections 2-8: implemented today, behind the kill switch, or not

"Implemented" means the code exists and runs only behind the disabled kill
switch, unless the row says otherwise. Nothing here is enabled for release.

| Section | Part | State | Where |
| --- | --- | --- | --- |
| 2 | Refresh-only entry, placeholder access token, no upstream token | IMPLEMENTED | `apps/flutter/lib/core/auth/refresh_only_session.dart` |
| 2 | Generation id in the same entry | IMPLEMENTED | `native_session_generation.dart`, written by `native_session_sdk_bridge.dart:85-89` |
| 2 | Push token bound server-side to principal and generation | NOT VERIFIED | The client unregisters the push token first at logout (`auth_sign_out.dart:66-67`). No server-side generation binding was found in this measurement. |
| 3 | iOS `first_unlock_this_device` | IMPLEMENTED | `apps/flutter/lib/core/auth/app_secure_storage.dart:11-15` |
| 3 | Explicit `AndroidOptions`, StrongBox/TEE, `KeyInfo` security-level check | NOT IMPLEMENTED | `app_secure_storage.dart:11-15` sets only `iOptions`. A `grep` for `KeyInfo\|StrongBox\|securityLevel` in `apps/flutter/lib` and `apps/flutter/android/app/src` finds only certificate-pinning code (`core/security/spki_der.dart`). |
| 3 | `allowBackup=false`, `dataExtractionRules`, `fullBackupContent` | IMPLEMENTED | `AndroidManifest.xml:28-30` |
| 3 | Install marker and reinstall purge before Auth | IMPLEMENTED | `apps/flutter/lib/core/auth/install_marker.dart:26`, `:42-66`; `app_bootstrap.dart:57-67` |
| 3 | Legacy plaintext / pre-R95 migration | IMPLEMENTED | `legacy_session_migrations.dart:62`, `:77` |
| 4.1 | Private constructor | IMPLEMENTED | `native_session_authority.dart:35`, `:57-65`, `:79-83` |
| 4.2 | One compare-and-swap writer with read-back | IMPLEMENTED | `secure_supabase_local_storage.dart:27`, `:43`, `:57` |
| 4.3 | SDK auto-refresh off, no restorable session for the SDK, SDK remove is a no-op | IMPLEMENTED | `native_session_bootstrap.dart:33-55`; `native_session_sdk_bridge.dart:95` |
| 4.4 | Cross-isolate single flight (isolate mutex, file lock, port with timeout, stale-port reclaim) | IMPLEMENTED, file-lock half untested | `native_session_lock.dart:39`, `:50`; `native_session_isolate_coordinator.dart:40`; `native_session_isolate_reclaim.dart:41-42` |
| 4.5 | Kill switch gates sign-in, persistence, refresh, bearer; in-memory SDK storage when disabled | IMPLEMENTED | `native_custody_activation.dart:28`, `:55-77`; `native_session_sdk_bridge.dart:30`, `:72`; `native_session_bootstrap.dart:38` |
| 4.7 | `INV-SEC-070` list extended for the new keys | NOT IMPLEMENTED | `grep -c revocation_capability .claude/semgrep/brightpath-invariants.yml` -> `0` |
| 5 | Refresh outcomes per `INV-SEC-025` | IMPLEMENTED | `apps/flutter/lib/core/api/native_session_refresh.dart`; F6 |
| 5 | Same-generation check on 401 replay | NOT IMPLEMENTED for the sync binding | `replay_policy_guard.dart:85-108`; `auth_interceptor.dart:121-139` (F5) |
| 5 | Crash-atomic custody | OPEN by design | ADR-012 section 5 |
| 6 | Offline capture lease (charged on read, fails closed on clock rollback) | CLIENT IMPLEMENTED, NOT WIRED; NOT ISSUED BY NESTJS | `intent_capture_lease.dart:46-104`; `intent_providers.dart:52-60`; `backend/src/auth/native-session.service.ts:49` |
| 6 | Generation stamped and fenced on queued intents (legacy queue) | IMPLEMENTED | `apps/flutter/lib/core/offline/session_generation_fence.dart:14-18`; `background_sync.dart:130` |
| 6 | Generation stamped and fenced on typed intents | IMPLEMENTED | `intent_record.dart:113`; `intent_generation_fence.dart:36-70`; `intent_dispatcher.dart:64` |
| 6 / O10 | Re-bind of never-sent intents, same principal and scope | IMPLEMENTED, DENIED BY DEFAULT; no clause | `intent_generation_fence.dart:47-55`; `intent_providers.dart:62-66` (`IntentGenerationRebind.denied`). O10 was decided Yes on 2026-11-20, but no clause relaxing `NATIVE-SESSION-AC-003` exists (`grep O10` in `PLATFORM_INVARIANTS_SPEC.md` and `NATIVE_APP_ARCHITECTURE.md` finds nothing). |
| 7.1 | Unsynced count and confirm before discard | IMPLEMENTED | `native_logout.dart:63-83`; `unsynced_intent_count.dart` |
| 7.1 | Native backend logout (cutoff, then provider revoke) | IMPLEMENTED | `backend/src/auth/native-session.controller.ts:87`; `native-session.service.ts:86-92` |
| 7.1 | Revocation capability at bind, capability-only revoke endpoint, idempotent replay | IMPLEMENTED | `native-session.controller.ts:64`, `:113`; `native-session.service.ts:108-122` |
| 7.1 | Tombstone `{session_id, issued_at}` outside Drift and the Keychain | IMPLEMENTED | `revocation_tombstone.dart:9-26`, `:50-51`; `native_logout.dart:98`, `:120-128` |
| 7.1 | Deferred provider revocation | NOT IMPLEMENTED (placeholder) | `native-provider-revocation-helper.ts:13-15` |
| 7.1 | `auth_identity_*` prefix purge | IMPLEMENTED | `auth_token_store.dart:46` |
| 7.4 | Tenant, school or profile change invalidation | NOT MEASURED | Not assessed here. |
| 7.5 | Native device-session list and revoke routes | NOT IMPLEMENTED | Only `bind`, `logout` and `revoke` exist under `@Controller('auth/native/session')` (`native-session.controller.ts:45`, `:64`, `:87`, `:113`). |
| 7.8 | Generation check on push wake-up and deep link | IMPLEMENTED for the legacy queue; typed intents not drained there | `f7_entry_points_test.dart:9-19`; see F7 |
| 8 | Locked versus invalidated entry | IMPLEMENTED | `secure_entry_read_failure.dart:21-35`; `native_session_restore.dart:48-54` |
| 8 | Software-only keystore handled per O4 | NOT IMPLEMENTED | No security-level probe (see section 3) |
| 8 | Clock rollback fails closed | CLIENT IMPLEMENTED, NOT WIRED | `intent_capture_lease.dart:9-10`, `:97-103` |

Governance state from this tree: the threat model
`docs/security/threat-models/TM-NATIVE-SESSION-CUSTODY.md` is
`Proposed — awaiting owner acceptance`; ADR-011 is `Proposed` and still has the
contradictory `Accepted: 2026-11-18` field (line 5);
`docs/architecture/native-release-profile-approval.json` does not exist; and
`scripts/check-native-release-approval.sh:10` still says "The ADR id is not
resolved to a file (owner decision)", although O9 was decided Yes. The stale
comment at `apps/flutter/lib/core/database/sync_support_tables.dart:5` ("The
queue itself remains encrypted in platform secure storage") is still present.

## 3. Device tier D1-D6: local emulator or physical hardware

The local AVD `bp-lowend-api35` (`~/.android/avd/bp-lowend-api35.avd/config.ini`:
`target = android-35`, `tag.id = google_apis`, `abi.type = arm64-v8a`,
`hw.ramSize = 2048`, `PlayStore.enabled = no`) was not started.

Constraint for every emulator run: custody can only be enabled in a debug
build with `--dart-define=BP_NATIVE_CUSTODY_UNPROVED_DEV=true`. A profile or
release build stays disabled, because `approvedNativeCustodyProfiles` is
empty and the opt-in is ignored outside debug
(`native_custody_activation.dart:16-17`, `:61-71`). An emulator run is
therefore engineering evidence. It is never release-profile evidence, which
ADR-012 requires "on real OS and package versions".

| # | Emulator (debug build with the dev opt-in) | Needs physical Android or iOS hardware | Reason |
| --- | --- | --- | --- |
| D1 no token outside the one entry | Yes, Android half | iOS half | The `google_apis` image allows `adb root`, so shared_prefs (FlutterSecureStorage ciphertext), the Drift file, app files and logcat can be dumped after login, refresh, restart, background sync, kill and logout. iOS Keychain and oslog need an iOS device. A simulator Keychain does not enforce data-protection classes. |
| D2 key events fail closed | Partly: locked-device background sync (set a PIN with `adb shell locksettings`, reboot, run WorkManager before unlock), lock removal and re-add, app upgrade over `adb install -r`, kill between rotate and persist (debug hook) | OS upgrade; iOS locked-device BGTask; key invalidation on real secure hardware | The emulator cannot take an OTA upgrade, and its Keystore is not backed by real TEE or StrongBox hardware, so its invalidation behaviour is not representative. |
| D3 nothing travels | Partly: uninstall and reinstall; `bmgr` cloud-backup run with the local transport, to check the exclusion rules | iOS encrypted backup restored to a new device; Android device-to-device transfer | These need two real devices and, for iOS, real Keychain `ThisDeviceOnly` semantics. |
| D4 hardware-backed key | No | Physical low-end Android with secure hardware, and one without | The emulator's keystore is not real secure hardware. The `KeyInfo` probe that would report StrongBox or TEE does not exist yet (section 2, row 3). |
| D5 residual-risk mitigation | Yes, Android: `adb root` extract, then server-side revoke against a local backend | Representative rooted retail device (optional); iOS jailbreak (not planned) | Extract-then-revoke is an Android root-access exercise. The revocation half is already backend-tested (F10). |
| D6 shared phone | Yes, Android | iOS half | Two principals on one emulator: A offline with queued work, then B signs in. With O10 denied by default (`intent_providers.dart:62-66`), A's stale work must be retained, never sent by B, and counted. |

The ADR's acceptance condition "D1-D6 exist" is not met: no device record
exists in this repository.

## 4. Proposed work breakdown (custody stays disabled)

Each package owns disjoint files, changes nothing in
`native_custody_activation.dart`, and leaves `approvedNativeCustodyProfiles`
empty. They are ordered smallest first. ADR-012 says clause ids must be
reserved with `tools/workers/reserve-inv.py`; that script is not in this
clone (`ls` reports `No such file or directory`), so reserving ids is a
prerequisite outside these packages.

1. **W1 — F3 cross-process file-lock falsifier (test only).**
   Files: new `apps/flutter/test/core/auth/adr_012_f3_cross_process_file_lock_test.dart`
   and a helper entrypoint `apps/flutter/test/core/auth/adr_012_f3_process_helper.dart`
   (spawned with `Process.start`, sharing one app-support directory and one
   provider fake at reuse interval 0). Required mutation: removing
   `native_session_lock.dart:50` must make the new test fail, and restoring it
   makes it pass. If the lock directory cannot be injected, the only lib change
   is a `@visibleForTesting` directory parameter in
   `apps/flutter/lib/core/auth/native_session_lock.dart`.
2. **W2 — F7 typed intents at the remaining entry points (test first).**
   Files: `apps/flutter/test/core/offline/custody/f7_entry_points_test.dart`
   (extend, or add `f7_typed_entry_points_test.dart`). Assert that a stale typed
   intent is never sent from the startup drain, WorkManager, push wake-up or
   deep-link paths. If the owner wants typed intents drained there, the same
   package wires `IntentDispatcher` into `apps/flutter/lib/app_bootstrap_replays.dart`
   and `apps/flutter/lib/core/offline/background_sync.dart`, with the generation
   resolver already used by `intent_providers.dart`.
3. **W3 — F5 generation in the sync replay binding.**
   Files: `apps/flutter/lib/core/api/replay_policy_guard.dart` (add
   `sessionGeneration` to `SyncReplayBinding` and `sameAs`, fail closed when it
   is missing), `apps/flutter/lib/core/api/auth_interceptor.dart` (`_mayRefetch`
   reads the current generation from the custody entry), the producer in
   `apps/flutter/lib/core/offline/sync_replay_scope.dart`, then remove the
   `skip:` in `test/session_custody/adr012_f5_replay_rules_test.dart:163-185`
   and fix the stale title in `test/core/offline/custody/f5_replay_rules_test.dart:188`.
4. **W4 — F11 scoped reads with a locked entry.**
   Files: `apps/flutter/lib/core/auth/auth_hydration.dart` (hydrate the cached
   identity into a read-only, non-authorizing partition when
   `SecureEntryReadFailure.locked`), its test, then turn
   `test/core/offline/custody/f11_offline_cold_start_test.dart:135-152` into a
   real assertion through `intentPartitionResolverProvider`, and fix the stale
   title at `f11_cold_start_app_path_test.dart:307-311`. Do not touch
   `intent_providers.dart` (W5 owns it).
5. **W5 — F12 server-issued lease, wired on the client.**
   Backend: `backend/src/auth/native-session.service.ts` (issue a lease scoped to
   principal, tenant, school and generation at `bind`),
   `backend/src/auth/dto/native-session.dto.ts`,
   `backend/src/auth/native-session.controller.ts`,
   `backend/src/auth/native-session.spec.ts`, a new
   `supabase/migrations/<timestamp>_native_capture_lease.sql` if the lease is
   persisted, then the regenerated `backend/openapi.json` and
   `packages/dart-sdk/mobile` through the pinned generation scripts only.
   Flutter: `apps/flutter/lib/core/offline/intent/intent_providers.dart`
   (provide `IntentCaptureLease` and observe the bind lease), plus an explicit
   timeout on the 72-hour tests in
   `test/session_custody/adr012_f12_offline_72h_test.dart` and
   `test/core/offline/custody/f12_offline_72h_test.dart`, so a loaded host does
   not produce a false failure. The per-journey RPO and lease length (O3) are
   profile evidence, not code. Without them the "counted in the RPO" condition
   stays a dispatcher count.

Out of scope for F-tier PASSING, but needed before D4 and section 3 hold:
explicit `AndroidOptions` and a `KeyInfo` platform channel
(`app_secure_storage.dart`, new `android/app/src/main/kotlin/...` channel,
replacing the absence assertion at `android_backup_exclusion_test.dart:109-118`);
the `INV-SEC-070` list extension in `.claude/semgrep/brightpath-invariants.yml`;
and the O9 gate change in `scripts/check-native-release-approval.sh`.
