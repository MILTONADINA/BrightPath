# ADR-012 device tier on the iOS Simulator (2026-11-27)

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
  `0CCB7476-1991-4EEE-B667-8F4ED0A62678`. I booted it for the run, uninstalled the app
  afterwards and shut the simulator down.
- **Runner:** `apps/flutter/tool/adr012_ios_sim_tier.sh` (new). It runs the
  iOS Simulator counterpart of `adr012_device_tier.sh`: the same
  `integration_test/adr012_device_custody_test.dart`, one phase per
  `flutter test -d <udid>` process with the same staging-name defines, and
  host steps between phases with `xcrun simctl` (terminate, uninstall,
  `get_app_container <udid> school.brightpath.brightpath data`). Each install
  is done by `flutter test` itself, which installs and starts the app.
- **Commit:** every run line reads `commit 04acdb0193`, run from that commit
  plus the uncommitted working-tree changes that were then committed as
  `ed80c7b733` (iOS data-container root for the in-app scan; the iOS D2
  host-kill window, which only the second D2 run used).
- **Commands:** `bash apps/flutter/tool/adr012_ios_sim_tier.sh <udid> <evidence-dir> d1`,
  then `d3`, `d2`, `d5`, `d6`, `d4`, then `d2` again with the host kill,
  2026-11-27 22:54:43 to 23:44:51 CST.
- **Evidence directory (outside the repository):**
  `~/Projects/BrightPath-runtime/evidence/native/adr012-ios-sim-20261127/`
  (`SUMMARY.txt`, one `phase-*.log` per phase, `oslog-*.txt`, copies of the
  simulator keychain database per scan point, `d3-keychain-rows.txt`, and two
  earlier failed attempts kept in their own folders).
- Synthetic tokens only, generated per run. The provider and the backend are
  in-process fakes, so no request left the simulator. The scans print counts and paths,
  never values.
- **Build input:** `ios/Runner/GoogleService-Info.plist` is owner-supplied and
  absent from the clone. The Xcode project still lists it as a resource, so
  the run used a throwaway local placeholder that was never committed and was
  deleted afterwards. Its root is an empty array, not a dictionary, so
  `FIROptions.defaultOptions` is nil and Firebase is not configured. The first
  attempt used a dictionary placeholder with no real values. With it the app
  aborted at launch in `+[FIRInstallations validateAPIKey:]` (`EXC_CRASH`,
  `SIGABRT`; the report is kept in `attempt1-firebase-placeholder-abort/`), so
  no phase ran in that attempt.

## Results (lines quoted from `SUMMARY.txt`)

The quoted fragments come from the `ADR012-DEVICE` and host lines. Fields
that do not bear on the item are left out, so the fragments are partial
lines. The whole lines are in `SUMMARY.txt`.

| Item | Result on the iOS Simulator (iPhone 17e, iOS 26.5) | Lines |
| --- | --- | --- |
| D1 no token outside the one entry | **PASS ON SIMULATOR** for the in-app scan and for every host scan: the whole data container (a plain host directory, which is stronger than the Android root pull), the simulator log for the app process, and crash reports since the run started. The three scan points were after sign-in, refresh and sync, after restart and refresh, and after sign-out. | `phase d1-login rc=0` with `secure_keys=4 files_scanned=14 brightpath_violations=0 third_party_sdk_jwt_files=0`; `data container: files=15 credential_hit_files=0`; `simulator log lines=408 jwt_shaped=0 synthetic_refresh=0`; `crash reports since run start=0 with_credential=0`; `phase d1-restart rc=0` (`files_scanned=15 brightpath_violations=0`, host `files=15 credential_hit_files=0`, log `lines=643 jwt_shaped=0 synthetic_refresh=0`); `phase d1-logout rc=0` with `status=revocationPending tombstone=true secure_keys=1 ... remaining_keys=[bp_local_store_key_v1]`, host `files=16 credential_hit_files=0`, log `lines=890 jwt_shaped=0 synthetic_refresh=0` |
| D1 the Keychain item itself | **Simulator property, not a phone property.** The simulator keeps one keychain SQLite database for the whole simulated device on the host, at `<device>/data/Library/Keychains/keychain-2-debug.db`. The app's items there (access group `TV6FY8M97X.school.brightpath.brightpath`) carry accessibility `cku` (`kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly`). In the copied database file the stored value is **not readable in plain form**: no file holds the synthetic refresh prefix or a JWT-shaped value, and each item's data is an encrypted version-8 blob. Its class keys are held in software by the simulator, not by a Secure Enclave, so this says nothing about a phone. | `keychain db=Library/Keychains/keychain-2-debug.db app_genp_items=4 accessibility_pdmn=[cku] plaintext_refresh_files=0 jwt_shaped_files=0` (after sign-in and after restart); `app_genp_items=1 ... plaintext_refresh_files=0 jwt_shaped_files=0` (after sign-out); item blobs `TV6FY8M97X.school.brightpath.brightpath\|cku\|2010\|blob\|08000000` |
| D2 kill between rotate and persist | **PASS ON SIMULATOR** with `simctl terminate` as the kill (second D2 run). The first D2 run is **invalid**: the Android self-SIGKILL did not end the app on the Simulator, so the phase reached its own 30 s `fail('process survived the self-kill')` after the rotated token had already been persisted. `d2-after-kill` then failed on its first expectation, and that run's `d2-verify rc=0` proves nothing. That run's logs are in `attempt2-d2-selfkill/`. On iOS the phase now waits in the window and the host kills it there; the Android branch is unchanged. The O10 leg is **NOT BUILT**. Passcode set, change and removal **NOT RUN** (a Simulator has no device passcode). | First run: `phase d2-rotate-kill rc=1 :: 00:30 +0 -1: Some tests failed.`, `phase d2-after-kill rc=1`. Second run: `host: simctl terminate school.brightpath.brightpath inside the rotate-persist window: yes`; `phase d2-rotate-kill rc=79` with `provider rotated; host kill before persist`; `phase d2-after-kill rc=0` with `brightpath_violations=0 ... sent=0 posts=0 retained=1 quarantined=1 o10_delivered=false`; `phase d2-verify rc=0` with `entry_readable=true generation_kept=true queue_rows=1 db_opened=true` |
| D3 uninstall and reinstall (T5) | **PHASE FAILS ON SIMULATOR: finding.** The Keychain items of the old install **survive `simctl uninstall`**, as T5 states for iOS. The phase fails on its first expectation, `expect(leftover, isEmpty)` (`adr012_device_custody_test.dart:372`); the assertion was not weakened. The other fields of the same line show the reinstall purge ran, no session entry remained, the Drift file did not survive and the queue was empty. Those expectations come after line 372, so they did not run as assertions. Host keychain rows show all four old items gone after the reinstall launch, with a single new item created about 155 s later (the new database key opened after the purge). Encrypted backup restore and device-to-device transfer **NOT RUN**. | `host: data container after uninstall: absent`; `keychain-d3-after-uninstall: ... app_genp_items=4`; `phase d3-after-reinstall rc=1 :: 00:00 +0 -1: Some tests failed.` with `leftover_secure_keys=4 db_survived=false phase_state_survived=false reinstall_purge=true entry=false queue_rows=0`; `keychain-d3-after-reinstall: ... app_genp_items=1`; `d3-keychain-rows.txt`: rows `67`-`70` before and after uninstall, only `72\|817535501.19829702` after reinstall |
| D4 hardware-backed key | **Does not apply on iOS.** Dart answers `not_applicable` with no channel call, and the session persists, as the O4 rule says for iOS. The unit test `D4 ADR-012 iOS: not_applicable with no storage read and no channel call` in `test/core/auth/adr_012_d4_key_hardware_test.dart` asserts the same thing. | `phase d4 rc=0` with `security_level=not_applicable sdk=? strongbox_feature=? persisted_refresh=true proxy_key=false refusal=none` |
| D5 residual-risk mitigation | Same-UID read **PASS ON SIMULATOR** (the stated T3 residual risk). There is **no root leg on iOS**: the D1 host scans of the data container and the keychain database stand in for it, and they are a Simulator property. The revocation leg is **NOT RUN** (it needs a live provider session). | `data container: files=15 credential_hit_files=0`; `keychain ... app_genp_items=4 ... plaintext_refresh_files=0 jwt_shaped_files=0`; `phase d5-extract rc=0` with `same_uid_read=true sha256_12=61b5b47b3e1c expected_sha256_12=61b5b47b3e1c` |
| D6 shared phone | **PASS ON SIMULATOR** for isolation; the O10 leg is **NOT BUILT** | `d6-a-offline rc=0` with `discarded=false a_rows_kept=1`; `d6-b-signin rc=0` with `b_sees_unsynced=0 sent_before_own=0 sent_own=1 posts=1 a_rows_kept=1 ... brightpath_violations=0`; `d6-a-again rc=0` with `sent=0 posts=0 a_rows_kept=1 quarantined=1 o10_delivered=false` |

### The D3 finding

The ADR says what should happen ("Reinstall with a leftover Keychain item |
Install-marker purge before Auth"), and the purge fields above match it. The
phase's first expectation is that no secure-storage key is readable before
the purge. That holds on Android, where uninstall removes the Keystore
entries. It does not hold on iOS, where T5 says Keychain items can survive.
No product code was changed: the ADR states the purge behaviour, and the
observed purge fields and host rows agree with it. Whether the phase's
pre-purge expectation should differ on iOS is a test-design question for
the owner. Until the owner decides, the iOS D3 row is a failing phase, not
a pass.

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
  across uninstall must be shown on real hardware.
- D5 revocation against a live provider; O10 re-bind (not built); OS
  upgrade and app upgrade events of D2; signed release builds (this was a
  debug simulator build); performance, memory or storage behaviour.
