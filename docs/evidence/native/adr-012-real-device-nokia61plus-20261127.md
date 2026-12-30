# ADR-012 device tier: real-device run on a Nokia 6.1 Plus (2026-11-27)

Device evidence for review. It approves nothing: ADR-012 stays Proposed, the
native release profile stays disabled and `approvedNativeCustodyProfiles`
stays empty. Companion records:
[adr-012-real-device-s23-20261127.md](adr-012-real-device-s23-20261127.md)
(high-end phone, same day) and
[adr-012-device-tier-20261127.md](adr-012-device-tier-20261127.md) (emulator).

## What was run

- **Device:** a test phone supplied by the owner, attended. `model=Nokia 6.1
  Plus` (HMD Global, `DRG_sprout`, 2018), Android 10 (`sdk=29`), build
  `00WW_4_15T`, security patch 2021-08-01, `abi=arm64-v8a`,
  `MemTotal: 5870700 kB`, `cores=` read 4, 6 or 8 from run to run (`nproc` counts
  the cores online at that moment; the phone has 8), `strongbox_feature=0`
  (no StrongBox; key hardware is the TEE only). Bootloader unlocked
  (`ro.boot.verifiedbootstate=orange`), **not rooted** for the first run (`su` absent, `user`
  build, `ro.debuggable=0`); rooted temporarily for the second run (see
  "Root-level checks").
- **Why this phone:** the owner cleared its screen lock for the run and allowed
  the lock-change steps on it; it holds no personal data. It is the oldest and
  weakest device measured so far. Whether it represents the phones a school
  will use cannot be known (owner, 2026-11-27: "we cant tell what phone a
  school will use"), so this record names the device and claims nothing about
  a "low-end" class.
- **Commit:** dev `683166d734`. Commands:
  `bash apps/flutter/tool/adr012_device_tier.sh <serial> <evidence-dir> d1`,
  then `d3`, `d5`, `d6`, then
  `BP_ADR012_LOCK_STEPS=1 bash apps/flutter/tool/adr012_device_tier.sh <serial> <evidence-dir> d2`,
  2026-11-27 18:49:25 to 19:07:06 CST.
- **Evidence directory (outside the repository):**
  `~/Projects/BrightPath-runtime/evidence/native/adr012-nokia61plus-20261127/`.
- Synthetic tokens only; provider and backend are in-process fakes; the phone
  made no request to any server. The test app was uninstalled afterwards and
  the phone was left with no screen lock, as it was handed over.

## Results (lines quoted from `SUMMARY.txt`)

The quoted fragments are parts of the `ADR012-DEVICE` and host lines: fields that do
not bear on the item are left out, so they are not whole lines. The whole lines
are in `SUMMARY.txt` in the evidence directory. The D4 line is from the D4 run
folder named in the D4 record, not from this run.

| Item | Result on the Nokia 6.1 Plus | Lines |
| --- | --- | --- |
| D1 no token outside the one entry | **PASS** for the app-level and host scans; the independent root file scan was **SKIPPED** in this run (not rooted) and **PASSED** in the second run, as root (see below) | `phase d1-login rc=0` with `secure_keys=4 files_scanned=12 brightpath_violations=0 third_party_sdk_jwt_files=0`; `phase d1-restart rc=0` (`files_scanned=13 brightpath_violations=0`); `phase d1-logout rc=0` with `status=revocationPending tombstone=true secure_keys=1 remaining_keys=[bp_local_store_key_v1]`; every host scan `logcat jwt_shaped=0 synthetic_refresh=0`, `dropbox(crash/anr) jwt_shaped=0 synthetic_refresh=0` |
| D2 key events fail closed | **PASS** for kill between rotate and persist, and **PASS for screen-lock set, removal and re-add on real key hardware** (the step that could not run on the personal S23); **NOT BUILT** for the O10 leg | `phase d2-rotate-kill rc=79` with `provider rotated; SIGKILL before persist` (expected); `phase d2-after-kill rc=0` with `sent=0 posts=0 retained=1 quarantined=1 o10_delivered=false`; `host: screen lock PIN set` then `phase d2-verify rc=0` with `entry_readable=true generation_kept=true queue_rows=1 db_opened=true brightpath_violations=0`; `host: screen lock removed` then `phase d2-verify rc=0` (same values); `host: screen lock PIN re-added` then `phase d2-verify rc=0` (same values) |
| D3 nothing travels | **PASS** for uninstall and reinstall and for backup eligibility; device-to-device transfer **NOT RUN** | `allowBackup flag count: 0`; `bmgr backupnow: ... Backup is not allowed`; `phase d3-after-reinstall rc=0` with `leftover_secure_keys=0 db_survived=false phase_state_survived=false reinstall_purge=true entry=false queue_rows=0` |
| D4 hardware-backed key | **PASS for the hardware-backed leg** (run after the probe was built, see [adr-012-d4-nokia61plus-20261127.md](adr-012-d4-nokia61plus-20261127.md)): the real storage key reports `secure_hardware_unspecified` (API 29 cannot tell TEE from StrongBox; the phone has no StrongBox) and the session persists. The software-only leg is proven on an emulator and in CI only; no software-only phone was available. | `ADR012-DEVICE d4 security_level=secure_hardware_unspecified sdk=29 strongbox_feature=0 persisted_refresh=true proxy_key=false` |
| D5 residual-risk mitigation | Same-UID read **confirmed** (the stated T3 residual risk); root extraction **SKIPPED** in this run and **PASSED** in the second run (see below); revocation leg **NOT RUN** (needs a live provider session) | `root SKIPPED (device not rootable)`; `phase d5-extract rc=0` with `same_uid_read=true sha256_12=1e0e3c4a1688 expected_sha256_12=1e0e3c4a1688` |
| D6 shared phone | **PASS** for isolation; **NOT BUILT** for the O10 leg | `d6-a-offline rc=0` with `discarded=false a_rows_kept=1`; `d6-b-signin rc=0` with `b_sees_unsynced=0 sent_before_own=0 sent_own=1 posts=1 a_rows_kept=1 brightpath_violations=0`; `d6-a-again rc=0` with `sent=0 posts=0 a_rows_kept=1 quarantined=1 o10_delivered=false` |

Phase times on this phone (flutter test clock, debug build) were several times
those on the S23 (for example `d1-login` 11 s against 1 s). They are not a
performance measurement: debug builds, no budget is asserted.

## Root-level checks (second run, 20:25:41 to 20:29:28 CST)

The table above is the first run, on the phone's own boot image, where the two
root-level items were skipped. They were run later the same evening.

- **How root was obtained.** The owner downloaded the vendor's full OTA package
  for the phone's exact build (`00WW_4_15T`, 1,378,412,405 bytes, file name
  equal to its SHA-1, `12382b0d2c4b70ea743dc3c34f736e52fadb8110`). Before use
  its whole-file signature was verified against the OTA certificate read from
  the phone itself (`openssl smime -verify`: `Verification successful`), and
  the `boot` partition extracted from it matched the SHA-256 the signed
  manifest declares (`1c6efd17...adcb4078`). That image was patched on the phone
  by Magisk 31.1 (release APK, published checksum verified) and started
  **temporarily** with `fastboot boot`. No partition was flashed. Magisk did
  create its own state under `/data/adb` and a superuser grant for the USB
  shell; that state stays on the phone. An earlier attempt with a 2019
  (`00WW_4_10C`) image did not start Android (build mismatch) and wrote nothing.
- **Runner change.** `adr012_device_tier.sh` took root only from a root `adbd`
  (emulator images). It now also takes it from `su` on a rooted phone (commit
  `ccfd170d19`); each root line says which (`root via su`).
- **Commit and commands:** `ccfd170d19`; `... <serial> <evidence-dir> d1`, then
  `d5`. Evidence directory (outside the repository):
  `~/Projects/BrightPath-runtime/evidence/native/adr012-nokia61plus-root-20261127/`.
  Its first line reads `screen_lock=true`; that is the output of
  `locksettings get-disabled` and means the lock screen is disabled (no lock).

| Item | Result as root on the Nokia 6.1 Plus | Lines |
| --- | --- | --- |
| D1 independent root file scan | **PASS**, three times (after sign-in, refresh and sync; after restart and refresh; after sign-out). Root read the app's whole private directory (16 files each time, `FlutterSecureStorage.xml` among them) and the system tombstones: no JWT-shaped value and no synthetic refresh token in any file. | `host scan d1-after-login-refresh-sync: root via su`; `root pull files=16 credential_hit_files=0 of_which_firebase_installation=0 tombstone_hits=0`; the same two lines for `d1-after-restart-refresh` and `d1-after-logout`; phases `d1-login`, `d1-restart`, `d1-logout` all `rc=0` |
| D5 root extraction | **PASS**: root can copy the stored entry, and what it copies is ciphertext. This shows the token is not readable at rest by copying the file. It does not show that root cannot use the key on the device: a root attacker on the running phone can act as the app (the stated T3 residual risk). | `host(root via su):FlutterSecureStorage.xml bytes=1799 plaintext_refresh=0 jwt_shaped=0 (ciphertext at rest)`; `phase d5-extract rc=0` with `same_uid_read=true sha256_12=b1278626995d expected_sha256_12=b1278626995d` |

Afterwards the test app was uninstalled and the phone was restarted into its
own boot image (`build=00WW_4_15T`, `su` absent, 20:32:10 CST).

## What this run does not show

- **D4 on a software-only phone** and on a StrongBox phone (the hardware-backed
  leg passed here; see the D4 record).
- **Root-level checks on a verified-boot phone.** The root run above was on an
  unlocked bootloader (`ro.boot.verifiedbootstate=orange`).
- **D5 revocation** against a live provider; **O10 re-bind** (not built; both
  D2 and D6 report `o10_delivered=false`).
- OS upgrade and app upgrade events of D2; device-to-device transfer of D3;
  anything on iOS.
- Performance, memory pressure or storage behaviour.
