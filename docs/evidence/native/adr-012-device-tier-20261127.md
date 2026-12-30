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
  - `d1-firebase-gate-r1/` D1 after the Firebase gate (default profile),
    plus `real-app-launch2-files.txt` and `logcat-real-app-launch2.txt` from
    the real app launch
  - each holds `SUMMARY.txt`, `phase-<name>.log`, `logcat-*.txt`,
    `dropbox-*.txt`, `tombstones-*.txt` and the root pulls `pull-*/`.

## Results

| # | Status | Evidence (default profile unless noted) | What remains for a real device |
| --- | --- | --- | --- |
| D1 no token outside the one entry | PASS ON EMULATOR (re-run 2026-11-27 after the Firebase gate, default profile; FAIL before it) | `d1-firebase-gate-r1/SUMMARY.txt` (fresh install; tree of fix commit `03f0cd43be`, run before it was committed, so the runner stamps `deebc9dd84`): after login + refresh + background drain, after process kill + cold restart + background-path refresh, and after offline logout: `phase d1-login rc=0`, `d1-restart rc=0`, `d1-logout rc=0`, each `brightpath_violations=0 third_party_sdk_jwt_files=0` and `third_party_hits=[]`; every host scan `logcat jwt_shaped=0 synthetic_refresh=0`, `dropbox(crash/anr) jwt_shaped=0 synthetic_refresh=0` and `root pull files=15 credential_hit_files=0 of_which_firebase_installation=0 tombstone_hits=0`; the refresh token only in `sb-bp-staging-auth-token`; after logout `remaining_keys=[bp_local_store_key_v1]` (the ADR-011 database key, kept because unsynced work is retained). Extra check outside the harness: the real app (`main()`, including `deferredInit`) from a debug APK built with the same staging defines, fresh install, launched for 30 s: logcat `firebase_lines=0 jwt_shaped=0`, root file list `persisted_installation_files=0` (`real-app-launch2-files.txt`). Before (`default-r4/SUMMARY.txt`): FAIL on `third_party_sdk_jwt_files=1`, `/no_backup/PersistedInstallation.<app-key>.json` after every phase and in every root pull. Fix: Firebase starts only through `PushProviderGate` when the release profile admits push (none does: OWNER-PROVIDER-001), and the Android manifest and iOS plist no longer start it automatically (finding 1). Limit unchanged: the Drift file is SQLCipher-encrypted and both scans read it as ciphertext; no decrypted dump of the Drift tables was scanned, so a token stored inside Drift would not have been seen. The low-end profile was not re-run for D1. | The same phases on the S23 (runbook) and on iOS (Keychain, oslog), which the emulator cannot give. A real WorkManager-fired job and a real crash report were not exercised (no crash reporter is configured). A later profile that admits push must re-run D1: a registered device then holds the Firebase Installations credential, and D1 has no exemption for it. |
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
(D1 failed only on the Firebase Installations file, before the fix in
finding 1; D1 was not re-run on this profile after it; D2 kill/PIN legs after the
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

1. Firebase Installations credential at rest (D1, FIXED). `firebase_messaging`
   brings Firebase Installations, which persists `AuthToken` (JWT),
   `RefreshToken`, `Fid` and expiry in plaintext JSON under `no_backup/`. The
   file was present after the first phase of a fresh install although the test
   never calls `PushNotificationService`: the merged manifest's
   `FirebaseInitProvider` started the default Firebase app at process start
   and FCM auto-init then created the installation. It survived logout. The
   recorded product decision already settles that nothing should start:
   OWNER-PROVIDER-001 chose "Option A: Resend is the single email provider and
   the only new subprocessor; no payment, SMS, WhatsApp or push provider"
   (`docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md:855`; options
   table row "A. One email provider (Resend); no payment, SMS or push
   provider", `docs/product/owner-decisions/OWNER-PROVIDER-001.md:30`), and the
   same decision says "Credentials for providers of disabled rows (M-Pesa,
   MTN, Airtel, Stripe, Africa's Talking, FCM) are absent from release
   environments". ADR-012 D1 allows "One exemption only: the exact
   non-authorizing placeholder of section 3", so the installation token is not
   exempt. Fix (`03f0cd43be`):
   - `apps/flutter/lib/core/notifications/push_provider_admission.dart`:
     `PushProviderGate`, deny by default in the same shape as
     `NativeCustodyActivation` (a `BP_PUSH_PROVIDER_PROFILE` build value admits
     push only if it is in `approvedPushProviderProfiles`, which is empty; no
     runtime input can admit push). It is the only call site of
     `Firebase.initializeApp`.
   - `PushNotificationService.initialize`, `registerToken` (and its
     `onTokenRefresh` listener), the cold-start tap handler and
     `unregisterPushToken` (logout) return without touching Firebase unless
     push is admitted; foreground/background handlers are only registered
     inside the admitted `initialize`.
   - Android manifest: `FirebaseInitProvider` removed (`tools:node="remove"`;
     the merged debug manifest has 0 occurrences) and
     `firebase_messaging_auto_init_enabled=false`. iOS `Info.plist`:
     `FirebaseMessagingAutoInitEnabled=false`; `AppDelegate` never calls
     `FirebaseApp.configure()`. An admitted profile re-enables FCM auto-init
     from Dart after `initializeApp`, so admitted behaviour is unchanged. The
     dependencies and `google-services.json` stay for a later profile.
   - Tests: `apps/flutter/test/core/notifications/push_provider_gate_test.dart`
     (not admitted: the initialiser is never called and registration, refresh,
     tap wiring and unregister are inert; admitted: the initialiser runs once;
     with the gate line removed the not-admitted test fails with
     `[core/no-app]`), plus manifest/plist assertions in the native
     configuration tests.
   The verifier's note on logout (`getToken()` would create an installation)
   is covered: unregister is inert without push. A profile that admits push
   still stores the installation credential on a registered device; that
   profile needs its own D1 decision.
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

## Note for the CTO: the O10 legs of D2 and D6 (not changed here)

What fails. D2 fails "on ... (with O10) a queued intent not delivered after
the same principal signs in again"; D6 fails "(with O10) if A's work is not
delivered after A signs in again with the same scope". O10 is decided "Yes for
same principal and scope, never across principals", with the condition "Needs
a new clause first, because `NATIVE-SESSION-AC-003` forbids stale-generation
authority". `NATIVE-SESSION-AC-003` (`NATIVE_APP_ARCHITECTURE.md:232`) reads:
"a stale session generation cannot authorize a transport replay, background
worker, push wake-up or deep-link destination". On the emulator the intent
captured before the re-sign-in is kept and quarantined but never sent
(`sent=0 posts=0 a_rows_kept=1 quarantined=1 o10_delivered=false`). Two things
are missing: (1) the clause, since no text relaxes AC-003 (the acceptance
status record found no `O10` in `PLATFORM_INVARIANTS_SPEC.md` or
`NATIVE_APP_ARCHITECTURE.md`); (2) the re-bind on the production queue: capture
goes to the Drift sync queue (`driftSyncQueue`, `main.dart`), which only
quarantines stale-generation rows. The typed-intent store has a re-bind
(`IntentGenerationRebind.samePrincipalAndScope` in
`lib/core/offline/intent/intent_generation_fence.dart`), but it is denied by
default and that path's production sealer is `RefusingIntentSealer`, so it
carries no production intent. ADR-012 "Consequences" lists "O10 decided; if
Yes, its clause and re-bind built; if No, the profile states that captured
work is undeliverable after any re-authentication and counts it in the RPO"
as activation prerequisite 4.

Ways to resolve it:

1. Write the O10 clause, then build the re-bind on the Drift queue. The clause
   narrows AC-003 rather than removing it: a never-sent row (no attempt, not
   sent-unacknowledged or indeterminate) captured under generation G may be
   re-stamped to G' only after a successful live NestJS bind in G' for the
   same user, tenant and school; never across principals; the stale
   generation itself still authorizes nothing, and NestJS re-authorizes each
   intent at effect time. Cost: a spec change to an acceptance criterion
   (owner sign-off and an independent security review), a re-bind transition
   in the Drift store and the drain, F7/F12 falsifier updates (cross-principal
   and sent-unacknowledged rows must still stay quarantined), then D2 and D6
   re-run. Smallest code change that honours O10 as decided; the risk sits in
   the scope check.
2. Same clause, but move production capture onto the typed-intent store,
   which already has the re-bind, and retire the Drift queue for those
   operations. Cost: everything in option 1 except the Drift re-bind, plus a
   production sealer replacing `RefusingIntentSealer` (ADR-011 keys), a
   migration of queued Drift rows, and re-proving F7-F12 and D2/D3/D6 on the
   new path. Larger and slower, but leaves one queue with one fence instead
   of two.
3. No re-bind for the first native profile: the profile states that work
   captured before any re-authentication (involuntary loss, crash window, key
   invalidation, account switch) is retained but undeliverable and counts it
   in its RPO, which the D2/D6 "Without O10" text accepts. This needs the
   owner to reverse or defer O10 for that profile, and the app must show the
   user that such work was not sent. A narrower variant: keep offline capture
   out of the first native profile (the V1 boundary already admits no offline
   operation; this run admitted one only in a device test profile), so there
   is no captured intent to lose; O10 then becomes a prerequisite of the first
   profile that enables capture. No code cost, but a product cost: offline
   capture is not delivered after a re-sign-in, or not offered at all.

## Not done here

- No live provider or backend session (reason above). D5's revocation leg and
  any provider-side behaviour (rotation, reuse detection, revocation) remain
  backend-tested only (F10).
- No iOS device or simulator run.
- The real-device steps are in [adr-012-real-device-runbook.md](adr-012-real-device-runbook.md).
