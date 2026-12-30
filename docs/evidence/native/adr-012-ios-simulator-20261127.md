# ADR-012 device tier on the iOS Simulator (2026-11-27, D3 continued 2026-11-28)

This record is Simulator evidence, kept for review. It approves nothing and
changes no ADR, threat model or release profile: ADR-012 stays Proposed, the
native release profile stays disabled and `approvedNativeCustodyProfiles`
stays empty. Every result below is labelled **PASS ON SIMULATOR**, never PASS.
A Simulator is not a phone, so the iOS rows of the ADR device tier stay open
until they are run on a phone (see "What a Simulator run does not show").
Companion records:
[adr-012-real-device-nokia61plus-20261127.md](adr-012-real-device-nokia61plus-20261127.md)
(Android phone) and
[adr-012-device-tier-20261127.md](adr-012-device-tier-20261127.md) (Android
emulator).

## What was run

- **Host:** macOS 27.2.1 arm64, Xcode 27.2 (build 27B52), Flutter 3.47.4
  stable, CocoaPods 1.16.2. Debug build, simulator SDK.
- **Simulator:** `iPhone 17e`, runtime
  `com.apple.CoreSimulator.SimRuntime.iOS-26-5` (iOS 26.5), UDID
  `0CCB7476-1991-4EEE-B667-8F4ED0A62678`. Booted for each run, the app
  uninstalled afterwards and the simulator shut down.
- **Runner:** `apps/flutter/tool/adr012_ios_sim_tier.sh`. It runs the
  iOS Simulator counterpart of `adr012_device_tier.sh`: the same
  `integration_test/adr012_device_custody_test.dart`, one phase per
  `flutter test -d <udid>` process with the same staging-name defines, and
  host steps between phases with `xcrun simctl` (terminate, uninstall,
  `get_app_container <udid> school.brightpath.brightpath data`). Each install
  is done by `flutter test` itself, which installs and starts the app.
- **First run (2026-11-27):** every run line reads `commit 04acdb0193`, plus
  the working-tree changes then committed as `ed80c7b733`. Commands
  `bash apps/flutter/tool/adr012_ios_sim_tier.sh <udid> <evidence-dir> d1`,
  then `d3`, `d2`, `d5`, `d6`, `d4`, then `d2` again with the host kill,
  22:54:43 to 23:44:51 CST. Evidence:
  `~/Projects/BrightPath-runtime/evidence/native/adr012-ios-sim-20261127/`.
- **Continuation (2026-11-28):** after merging `origin/dev` (pull request
  #815, sign-in admission), every run line reads `commit a3e0771cb9` plus the
  working-tree changes committed with this record (the iOS D3 phase and the
  D4 phase fix below). Commands: `d3` (00:14:05 to 00:17:53 CST), `all`
  (first, D4 failed, see below), then `all` again (01:18:03 to 01:48:40 CST,
  every phase as expected). Evidence (outside the repository):
  `~/Projects/BrightPath-runtime/evidence/native/adr012-ios-sim-d3-20261128/`
  (`d3/`, `all/`, `all2/`, each with `SUMMARY.txt` and per-phase logs). The
  results table quotes `all2/SUMMARY.txt`.
- Synthetic tokens only, generated per run. The provider and the backend are
  in-process fakes, so no request left the simulator. The scans print counts,
  paths and key names, never values.
- **Build input:** `ios/Runner/GoogleService-Info.plist` is owner-supplied and
  absent from the clone. The Xcode project still lists it as a resource, so
  each run used a throwaway local placeholder that was never committed and was
  deleted afterwards. Its root is an empty array, not a dictionary, so
  `FIROptions.defaultOptions` is nil and Firebase is not configured. Why a
  dictionary placeholder aborted the app is in "Firebase starts at launch on
  iOS without the push gate" below.

## Results (lines quoted from `all2/SUMMARY.txt`)

The quoted fragments come from the `ADR012-DEVICE` and host lines. Fields
that do not bear on the item are left out, so the fragments are partial
lines. The whole lines are in `SUMMARY.txt`.

| Item | Result on the iOS Simulator (iPhone 17e, iOS 26.5) | Lines |
| --- | --- | --- |
| D1 no token outside the one entry | **PASS ON SIMULATOR** for the in-app scan and for every host scan: the whole data container (a plain host directory, which is stronger than the Android root pull), the simulator log for the app process, and crash reports since the run started. The three scan points were after sign-in, refresh and sync, after restart and refresh, and after sign-out. | `phase d1-login rc=0` with `secure_keys=4 files_scanned=14 brightpath_violations=0 third_party_sdk_jwt_files=0`; `data container: files=15 credential_hit_files=0`; `simulator log lines=908 jwt_shaped=0 synthetic_refresh=0`; `crash reports since run start=0 with_credential=0`; `phase d1-restart rc=0` (`files_scanned=15 brightpath_violations=0`, host `files=15 credential_hit_files=0`, log `lines=881 jwt_shaped=0 synthetic_refresh=0`); `phase d1-logout rc=0` with `status=revocationPending tombstone=true secure_keys=1 ... remaining_keys=[bp_local_store_key_v1]`, host `files=16 credential_hit_files=0` |
| D1 the Keychain item itself | **Simulator property, not a phone property.** The simulator keeps one keychain SQLite database for the whole simulated device on the host, at `<device>/data/Library/Keychains/keychain-2-debug.db`. The app's items there (access group `TV6FY8M97X.school.brightpath.brightpath`) carry accessibility `cku` (`kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly`). In the copied database file the stored value is **not readable in plain form**: no file holds the synthetic refresh prefix or a JWT-shaped value, and each item's data is an encrypted version-8 blob (first run). Its class keys are held in software by the simulator, not by a Secure Enclave, so this says nothing about a phone. | `keychain db=Library/Keychains/keychain-2-debug.db app_genp_items=4 accessibility_pdmn=[cku] plaintext_refresh_files=0 jwt_shaped_files=0` (after sign-in and after restart); `app_genp_items=1 ... plaintext_refresh_files=0 jwt_shaped_files=0` (after sign-out) |
| D2 kill between rotate and persist | **PASS ON SIMULATOR** with `simctl terminate` as the kill. The Android self-SIGKILL does not end the app on the Simulator (first run, logs in `adr012-ios-sim-20261127/attempt2-d2-selfkill/`), so on iOS the phase waits in the window and the host kills it there; the Android branch is unchanged. The O10 leg is **NOT BUILT**. Passcode set, change and removal **NOT RUN** (a Simulator has no device passcode). | `host: simctl terminate school.brightpath.brightpath inside the rotate-persist window: yes`; `phase d2-rotate-kill rc=79` with `provider rotated; host kill before persist`; `phase d2-after-kill rc=0` with `brightpath_violations=0 ... sent=0 posts=0 retained=1 quarantined=1 o10_delivered=false`; `phase d2-verify rc=0` with `entry_readable=true generation_kept=true queue_rows=1 db_opened=true` |
| D3 uninstall and reinstall (T5) | **PASS ON SIMULATOR**, decided on the state after the reinstall purge (see "D3 on iOS" below). Four Keychain items of the old install **survive `simctl uninstall`** (T5 itself, recorded). After the purge: no entry of either accessibility is left, no session entry and no session on the background path, no provider call, the Drift file and the old queue are gone, the old database key is gone and the new install's key is a different one, and a sign-in starts a new generation. Encrypted backup restore and device-to-device transfer **NOT RUN**. | `host: data container after uninstall: absent`; `keychain-d3-after-uninstall: ... app_genp_items=4`; `phase d3-after-reinstall rc=0 :: 00:00 +1: All tests passed!` with `leftover_secure_keys=4 leftover_legacy_keys=0 db_survived=false phase_state_survived=false reinstall_purge=true after_purge_keys=0 after_purge_legacy_keys=0 entry=false transport_session=false provider_calls=0 queue_rows=0 old_db_key_survived=true new_db_key=true old_db_key_usable=false old_generation_survived=true new_generation_differs=true`; `survivor_keys=[bp_local_store_key_v1, sb-bp-staging-auth-token, sync_tenant_id, sync_user_id]`; `after_sign_out_keys=[bp_local_store_key_v1]`; `keychain-d3-after-reinstall: ... app_genp_items=1` |
| D4 hardware-backed key | **Does not apply on iOS.** Dart answers `not_applicable` with no channel call, and the session persists, as the O4 rule says for iOS. The unit test `D4 ADR-012 iOS: not_applicable with no storage read and no channel call` in `test/core/auth/adr_012_d4_key_hardware_test.dart` asserts the same thing. | `phase d4 rc=0` with `security_level=not_applicable sdk=? strongbox_feature=? persisted_refresh=true proxy_key=false refusal=none` |
| D5 residual-risk mitigation | Same-UID read **PASS ON SIMULATOR** (the stated T3 residual risk). There is **no root leg on iOS**: the D1 host scans of the data container and the keychain database stand in for it, and they are a Simulator property. The revocation leg is **NOT RUN** (it needs a live provider session). | `data container: files=15 credential_hit_files=0`; `keychain ... app_genp_items=4 ... plaintext_refresh_files=0 jwt_shaped_files=0`; `phase d5-extract rc=0` with `same_uid_read=true sha256_12=b22b7386347d expected_sha256_12=b22b7386347d` |
| D6 shared phone | **PASS ON SIMULATOR** for isolation; the O10 leg is **NOT BUILT** | `d6-a-offline rc=0` with `discarded=false a_rows_kept=1`; `d6-b-signin rc=0` with `b_sees_unsynced=0 sent_before_own=0 sent_own=1 posts=1 a_rows_kept=1 ... brightpath_violations=0`; `d6-a-again rc=0` with `sent=0 posts=0 a_rows_kept=1 quarantined=1 o10_delivered=false` |

### D3 on iOS: decided from ADR-012 T5

The first run failed the phase at `expect(leftover, isEmpty)`, an expectation
written for Android. It is not an owner decision: ADR-012 threat T5 says
"iOS Keychain items can survive an uninstall", and the D3 row of the device
tier fails "if a session or database key survives" in a usable form after the
reinstall. So the phase now says, per platform:

- **Android (unchanged):** no secure-storage key may exist before the purge;
  the Android body of `d3AfterReinstall` is the same code as before.
- **iOS (`d3AfterReinstallIos`):** the survivors are recorded
  (`leftover_secure_keys`, also for the pre-R95 accessibility, and their key
  names), then the post-purge state is asserted: the purge ran; no entry of
  either accessibility is left; the session entry is gone and the background
  path finds no session (no provider call); the Drift file did not survive
  and no queue row is visible; the new install has a database key and it is
  not the old one; a sign-in gets a generation different from the old
  entry's.

No survivor was usable after the purge, so no product code changed. The four
survivors, by key name (values never read out):

| Survivor | What it is | Why the purge removes it |
| --- | --- | --- |
| `bp_local_store_key_v1` | the app's local-store (Drift) key, ADR-011 | the app's own item under `appSecureStorage`; `purgeSecureStorageOnReinstall` deletes every entry (`after_purge_keys=0`). The old database file went with the data container (`db_survived=false`), and the key the new install holds is newly generated (`old_db_key_usable=false`). |
| `sb-bp-staging-auth-token` | the one session entry (refresh-only form) | same `deleteAll`; `entry=false transport_session=false provider_calls=0`, and the sign-in after it carries a new generation (`new_generation_differs=true`) |
| `sync_tenant_id` | sync tenant fence | same `deleteAll` |
| `sync_user_id` | sync user fence | same `deleteAll` |

None is a plugin's own marker: all four are the keys the app wrote in
`d1-login` (`keys=[bp_local_store_key_v1, sb-bp-staging-auth-token,
sync_tenant_id, sync_user_id]`). The one app item left after the phase is the
new install's database key (`after_sign_out_keys=[bp_local_store_key_v1]`,
host `app_genp_items=1`). Host rows from the first run
(`adr012-ios-sim-20261127/d3-keychain-rows.txt`) agree: rows `67`-`70` before
and after uninstall, only a new row after the reinstall launch.

### D4 after the merge of pull request #815

The first `all` run on 2026-11-28 failed `d4` with
`refusal=keyHardwareNotAdmitted` against `Expected: null`. Pull request #815
makes the sign-in admission refuse until bootstrap reports that the SDK was
started on the secure store (`sdkStartedOnSecureStore`), and the D4 phase
built its authority without running that bootstrap step. The phase now builds
the SDK options exactly as `initCritical` does (`nativeAuthClientOptions`
with `bootKeyHardwareLevel` and `reportStore`); the second `all` run passes
`d4` with `refusal=none`. The same phase runs on Android.

## Firebase starts at launch on iOS without the push gate

**Finding, not fixed here.** The first run's dictionary-shaped placeholder
aborted the app at launch (`EXC_CRASH`, `SIGABRT`; report kept in
`adr012-ios-sim-20261127/attempt1-firebase-placeholder-abort/`). The
exception backtrace shows what starts Firebase, before any Dart code and
without `PushProviderGate`:

`AppDelegate.didInitializeImplicitFlutterEngine(_:)` →
`+[GeneratedPluginRegistrant registerWithRegistry:]` →
`+[FLTFirebaseCorePlugin registerWithRegistrar:]` →
`+[FLTFirebaseCorePlugin sharedInstance]` → `+[FIRApp configureWithOptions:]`
→ `-[FIRComponentContainer instantiateEagerComponents]` →
`-[FIRInstallations initWithApp:]` → `+[FIRInstallations validateAPIKey:]`.

In `firebase_core` 4.12.1
(`ios/firebase_core/Sources/firebase_core/FLTFirebaseCorePlugin.m`),
`sharedInstance` calls `[FIRApp configureWithOptions:options]` whenever
`[FIROptions defaultOptions]` is non-nil, that is whenever a
`GoogleService-Info.plist` is in the bundle. Nothing in BrightPath's
AppDelegate or Info.plist calls Firebase; `FirebaseMessagingAutoInitEnabled`
is `false`, but it governs only Messaging's token auto-init, not
`FIRApp` configuration or Firebase Installations. So on iOS the presence of
the plist alone starts Firebase, which contradicts the rule that push is
inert unless a profile admits it (`push_provider_admission.dart`: "this gate
is the only way Firebase starts"). Today no plist ships, so nothing starts;
following the owner step in `docs/NATIVE_LAUNCH_PENDING.md` (place the plist
in the Runner bundle) would start it.

A fix changes how the iOS Firebase options reach the app (for example, no
bundled default plist and options supplied by the gate only after admission),
which is outside what the specs state, so it is reported, not made. The
warning is added to `docs/NATIVE_LAUNCH_PENDING.md`.

## What a Simulator run does not show

- **No Secure Enclave and no hardware-backed Keychain.** The simulator
  keychain is a host file whose keys are held in software. "Not readable in
  plain form in the file" is a Simulator property; a phone's protection is
  not shown.
- **The accessibility class `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly`
  is not enforced as on a locked phone.** The class is stored (`cku`), but a
  Simulator has no before-first-unlock state, so locked-device background
  sync was not exercised.
- **No device passcode set, change or removal** (the D2 key events of a phone).
- **No encrypted backup restored to another device and no device-to-device
  transfer** (the iOS legs of D3).
- **No real background execution limits:** no BGTaskScheduler budget, no
  jetsam, no power or thermal state.
- **Not a physical device**, so the iOS rows of the ADR device tier stay open
  for a phone. That includes a phone run of D3, where Keychain survival
  across uninstall and the post-purge state must be shown on real hardware.
- D5 revocation against a live provider; O10 re-bind (not built); OS
  upgrade and app upgrade events of D2; signed release builds (this was a
  debug simulator build); performance, memory or storage behaviour.
