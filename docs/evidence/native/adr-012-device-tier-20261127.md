# ADR-012 device tier D1-D6 on the Android emulator (2026-11-27)

Scope: ADR-012 "Device tier" D1-D6 (`docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md`),
run on the local Android emulator. This record does not change the ADR, its
status or any release profile. The native release profile stays disabled and
every phase asserts that the build itself is kill-switched
(`NativeSessionAuthority.instance.activationEnabled == false`).

An emulator is not a physical phone, and it is not a physical low-end phone.
Its Keystore is an emulated KeyMint (no StrongBox, no real TEE), so nothing
here is evidence about hardware-backed keys.

## Device profiles

| Profile | AVD and flags | Android | ABI | RAM seen by the guest | Cores |
| --- | --- | --- | --- | --- | --- |
| Default | `bp-lowend-api35`, `-no-window -no-audio -no-boot-anim -no-snapshot-save` | 15 (API 35), `google/sdk_gphone64_arm64/emu64a:15/AE3A.240806.043/12960925:userdebug` | arm64-v8a | MemTotal 2531992 kB | 4 |
| Low-end | same AVD plus `-memory 2048 -cores 2` | 15 (API 35) | arm64-v8a | see "Low-end profile" (the emulator raises API 35 guests to 2560 MB: `Increasing RAM size to 2560MB`) | 2 |

Both: `strongbox_feature=0`, `android.hardware.hardware_keystore=300`
(emulated), `ro.boot.qemu=1`. Packages under test (pubspec.lock):
flutter_secure_storage 10.3.1, supabase_flutter 2.18.3, gotrue 2.27.3, drift
2.34.3, sqlite3 3.5.0 (SQLCipher source), firebase_messaging 16.4.3,
firebase_core 4.12.1. Debug (JIT) build, Flutter 3.47.4. Commit base
`5915135976`.

## How it was run

- Test: `apps/flutter/integration_test/adr012_device_custody_test.dart`, one
  phase per app process (`--dart-define=BP_ADR012_PHASE=<phase>`), with the
  harness `apps/flutter/integration_test/helpers/adr012_device_support.dart`.
- Host runner: `apps/flutter/tool/adr012_device_tier.sh <serial> <evidence-dir> <d1|d2|d3|d5|d6|all|phase:NAME>`.
  Between phases it force-stops the app (process kill), sets/clears a PIN with
  `locksettings` (emulator only, `BP_ADR012_LOCK_STEPS=1`), uninstalls, and
  scans logcat, the crash dropbox, `/data/tombstones` and a root `tar` pull of
  `/data/data/school.brightpath.brightpath` (the `google_apis` image allows
  `adb root`).
- Real on the device: the Android Keystore-backed `flutter_secure_storage`
  under the shared `appSecureStorage` policy, `NativeSessionAuthority` and its
  generation compare-and-swap writer, the cross-isolate `NativeSessionLock`,
  the install-marker purge, `AppDatabase.open()` (SQLCipher, Keystore-held
  key), the Drift sync queue, the WorkManager drain function `runQueueFlush`,
  `NativeLogout` and `clearLocalAuthSession`.
- Fake: the provider token endpoint and the NestJS backend (in-process). Every
  token is synthetic and random per run; synthetic refresh tokens start with
  `bpdevrt`, access tokens are JWT-shaped. The V1 boundary admits no offline
  operation, so the queue uses a device profile admitting the clinic-visit
  record, as `native_offline_boundary_test.dart` already does.
- Why no live staging session: the staging stack (`bp-v1-20261120-*`, Caddy on
  `127.0.0.1:18443`) was up, but (1) the seeded synthetic accounts' secrets
  exist only in the git-ignored accounts file (`seed-credentials.local.env`),
  which this job may not read, and none of the existing Flutter integration
  tests uses an account; (2) the earlier emulator run
  (`evidence/native/emulator-cto-20261126/`) did not reach the backend either
  (fixtures only), so no documented, TLS-verifying route from the emulator to
  `bp-staging.localhost` exists. The app was built with
  `SUPABASE_URL=https://bp-staging.localhost:18443`,
  `API_BASE_URL=https://bp-staging.localhost:18443/api/v1` and a placeholder
  publishable key, so no configured origin is a hosted service.
- Raw evidence (outside the repository, as with the 2026-11-26 run):
  `~/Projects/BrightPath-runtime/evidence/native/adr012-device-tier-20261127/`
  - `default-r4/` full D1-D6 run (default profile; D2 there predates the fix
    below)
  - `default-r6-d2-final/` D2 after the fix (default profile)
  - `lowend-2c-r1/` full D1-D6 run (low-end profile)
  - each holds `SUMMARY.txt`, `phase-<name>.log`, `logcat-*.txt`,
    `dropbox-*.txt`, `tombstones-*.txt` and the root pulls `pull-*/`.

## Results

| # | Status | Evidence (default profile unless noted) | What remains for a real device |
| --- | --- | --- | --- |
| D1 no token outside the one entry | FAIL | `default-r4/SUMMARY.txt`: after login + refresh + background drain, after process kill + cold restart + background-path refresh, and after offline logout: `brightpath_violations=0` every time, logcat/dropbox/tombstones 0 hits, the refresh token only in `sb-bp-staging-auth-token`, only the placeholder as JWT, nothing credential-bearing after logout (`remaining_keys=[bp_local_store_key_v1]`, the ADR-011 database key kept because unsynced work is retained). Limit: the Drift file is SQLCipher-encrypted and both scans read it as ciphertext; no decrypted dump of the Drift tables was scanned, so a token stored inside Drift would not have been seen. It FAILS on `third_party_sdk_jwt_files=1`: Firebase Installations writes its own installation auth token (a JWT) and refresh token in plaintext to `no_backup/PersistedInstallation.*.json` at app start, and it survives logout. Found by both the in-app scan and the independent root pull. | Owner/ADR decision on the Firebase Installations credential (finding 1). Then the same phases on the S23 (runbook) and on iOS (Keychain, oslog), which the emulator cannot give. A real WorkManager-fired job and a real crash report were not exercised (no crash reporter is configured). |
| D2 key events fail closed | FAIL (O10 leg); kill between rotate and persist and PIN set/remove/re-add PASS ON EMULATOR after the fix (FAIL before it) | `default-r6-d2-final/SUMMARY.txt`: the app SIGKILLs itself after the provider rotated and before the persist (`provider rotated; SIGKILL before persist`; the r4 logcat shows `ActivityManager: Process school.brightpath.brightpath (pid 7932) has died`); next launch: no plaintext (`brightpath_violations=0`), no crash loop, the stale entry and queue intact, the spent token is rejected explicitly, the credential is cleared, the queued intent is retained and quarantined (`sent=0 posts=0 retained=1 quarantined=1`). PIN set, removed, re-added: `entry_readable=true generation_kept=true queue_rows=1 db_opened=true` each time (`d2-verify` asserts only clean custody; these four values are read off its phase line, not asserted by the test). Before the fix (`default-r4/phase-d2-after-kill.log`) the drain crashed: `SqliteException(275) ... CHECK constraint failed: state` (finding 2, fixed here). `o10_delivered=false`: the intent captured before the re-sign-in is not delivered (finding 3). O10 is decided "yes" (ADR-012 owner decisions), so by the D2 text ("(with O10) a queued intent not delivered after the same principal signs in again") D2 fails until the re-bind exists or the profile's RPO counts the loss. | Not tested on the emulator: locked-device background sync (Android does not start this non-direct-boot-aware app before first unlock; iOS AfterFirstUnlock needs an iPhone), OS upgrade (no OTA on an emulator), key invalidation on real secure hardware, app upgrade between two real versions (phases reinstall the same debug build over its data). The O10 leg. |
| D3 nothing travels | PASS ON EMULATOR (uninstall/reinstall and backup eligibility only) | `default-r4/SUMMARY.txt`: `bmgr backupnow` -> `Backup is not allowed`, no `ALLOW_BACKUP` flag; after uninstall + reinstall: `leftover_secure_keys=0 db_survived=false phase_state_survived=false reinstall_purge=true entry=false queue_rows=0`. | iOS encrypted backup restored to a new device (Keychain items survive uninstall on iOS, which is what the install marker defends); Android device-to-device transfer between two real phones. |
| D4 hardware-backed key | NOT TESTED ON EMULATOR | The emulator has no secure hardware (`strongbox_feature=0`, emulated KeyMint). The app has no `KeyInfo` security-level probe (`keyinfo_probe_matches=0` in `android/app/src` and `lib`), and `appSecureStorage` sets no explicit `AndroidOptions` (ADR-012 section 3 work not built). | Build the probe and explicit `AndroidOptions`; then a physical low-end Android with StrongBox/TEE and one software-only device, per owner decision O4. The S23 Ultra is high-end and cannot stand in. |
| D5 residual-risk mitigation | NOT TESTED ON EMULATOR (revocation leg); extraction leg shown | `default-r4/SUMMARY.txt`: as root the stored file is ciphertext (`FlutterSecureStorage.xml bytes=1799 plaintext_refresh=0 jwt_shaped=0`), but code running as the app UID reads the refresh token in plaintext (`same_uid_read=true`, hash prefixes equal): the T3 residual risk is real. The revoke-then-refresh leg needs a live provider session and a server-side revoke; not run (no account may be read, no emulator route to staging, see "Why no live staging session"). | A live staging (or approved test-project) session on a rooted device: extract, revoke server-side, show the next refresh fails. |
| D6 shared phone | FAIL (O10 leg); isolation and retention PASS ON EMULATOR | `default-r4/SUMMARY.txt`: A captures offline and logs out offline without discarding (`unsynced=1 discarded=false a_rows_kept=1`); B signs in after a process kill: `b_sees_unsynced=0 sent_before_own=0 sent_own=1 posts=1 a_rows_kept=1 brightpath_violations=0`; A signs in again (same scope, new generation): `sent=0 posts=0 a_rows_kept=1 quarantined=1 o10_delivered=false`. A's work is never seen or sent by B and never deleted, but it is not delivered after A signs in again. Owner decision O10 is "yes, same principal and scope", so by the ADR text D6 fails until the re-bind exists on the production queue or the profile counts the loss in its RPO. | The O10 re-bind on the Drift sync queue (needs the clause relaxing `NATIVE-SESSION-AC-003` first, ADR-012 O10) or an RPO statement; then the S23 and iOS runs. |

## Low-end profile (2 cores)

Run: `lowend-2c-r1/SUMMARY.txt`, emulator started with `-memory 2048 -cores 2`.
The guest reported `MemTotal: 2532240 kB cores=2`: the emulator raised the
RAM request to its API 35 minimum (`Increasing RAM size to 2560MB` in
`emulator-lowend.log`), so this profile restricts cores, not RAM below
2.5 GB. An emulator on a loaded Apple Silicon host is not a physical low-end
phone; these numbers say nothing about a real Android Go-class device.

None of D1-D6 is a performance or memory falsifier; all of them were re-run
on this profile anyway and gave the same outcomes as the default profile
(D1 fails only on the Firebase Installations file; D2 kill/PIN legs after the
fix, D3, D5 extraction and D6 isolation/retention pass; the O10 legs of D2
and D6 fail: not delivered). Measured test
time per phase (flutter test clock, debug JIT build, excluding build and
install):

| Phase | Default (4 cores) | Low-end (2 cores) |
| --- | --- | --- |
| d1-login (sign-in, refresh, open SQLCipher store, drain, full scan) | 00:06 | 00:05 |
| d1-restart (cold refresh + scan) | 00:04 | 00:01 |
| d1-logout | 00:02 | 00:04 |
| d2-after-kill | 00:02 (r6) | 00:02 |
| d2-verify (each of 3) | 00:01 (r6) | 00:02 |
| d3-after-reinstall | 00:05 | 00:04 |
| d6-a-offline / d6-b-signin / d6-a-again | 00:02 / 00:02 / 00:01 | 00:01 / 00:01 / 00:00 |

Every phase other than the intended self-kill exited with a test result line
(none lost its process), and the tombstone scans found no credential.
Memory use per phase was not sampled.

## Findings

1. Firebase Installations credential at rest (D1). `firebase_messaging` brings
   Firebase Installations, which persists `AuthToken` (JWT), `RefreshToken`,
   `Fid` and expiry in plaintext JSON under `no_backup/`. The file was present
   after the first phase of a fresh install, although the test never calls
   `PushNotificationService`, and it
   survives logout. It is not the Supabase
   provider session, but D1 fails on any JWT-shaped string outside the one
   entry. Options for the owner: scope D1 to BrightPath/provider credentials
   and record the FIS token as an accepted, documented third-party credential
   (it is excluded from backup by living in `no_backup/`); or disable FCM
   auto-init (`firebase_messaging_auto_init_enabled=false`) so nothing is
   written before an approved push registration, accepting that a registered
   device still holds it; or remove Firebase from the native profile. Not
   changed here: it is a product/security decision, and ADR-012 does not
   already require any Firebase configuration (it names only the push token,
   "Bound server-side ... Never logged. Deactivated on logout or switch.").
   Verifier note (not run on a device): turning auto-init off alone may not
   be enough, because logout calls `FirebaseMessaging.instance.getToken()`
   (`apps/flutter/lib/core/notifications/push_unregister.dart:19`), which
   needs an installation, and `deleteToken()` removes the FCM token, not the
   Firebase installation; removing the installation would also need a
   Firebase Installations delete. Any option must be re-proved by D1.
2. Stale-generation quarantine crashed the production Drift queue (D2/D6,
   FIXED). `OfflineRecordState.quarantined` was stored by enum name
   (`'quarantined'`), but the `offline_operation_records.state` CHECK allows
   `'quarantine'`, so the F7 quarantine threw `SqliteException(275)` in the
   drain; and a row stored as `'quarantine'` was dropped on the next load as
   "outside the allowlist". The F7 tests ran on the secure-storage queue, so
   they did not see it. Fix: an explicit state-to-column map in
   `apps/flutter/lib/core/offline/offline_operation_record_rows.dart`.
   Regression test: `apps/flutter/test/core/offline/f7_drift_quarantine_persist_test.dart`
   (fails with `SqliteException(275)` without the map; passes with it). On the
   device, D2 after the fix: `sent=0 posts=0 retained=1 quarantined=1`.
3. O10 not built on the production queue (D2/D6). The typed-intent store has a
   re-bind (`intent_generation_fence.dart`, default denied), but production
   capture uses the Drift sync queue, which never re-binds, and the typed
   path's production sealer refuses (`RefusingIntentSealer`). So work captured
   before any re-authentication is retained and undeliverable. ADR-012 makes
   O10 an activation prerequisite and requires a clause first.
4. Debug-build artifact, not a finding: debug (JIT) builds extract the Dart
   kernel to `app_flutter/flutter_assets/kernel_blob.bin`; it contains source
   literals such as the placeholder constant. Both scans exclude that one
   directory and say so. Profile/release builds do not have it.

## Not done here

- No live provider or backend session (reason above). D5's revocation leg and
  any provider-side behaviour (rotation, reuse detection, revocation) remain
  backend-tested only (F10).
- No iOS device or simulator run.
- The real-device steps are in [adr-012-real-device-runbook.md](adr-012-real-device-runbook.md).
