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
  `MemTotal: 5870700 kB`, 4 cores reported online, `strongbox_feature=0`
  (no StrongBox; key hardware is the TEE only). Bootloader unlocked
  (`ro.boot.verifiedbootstate=orange`), **not rooted** (`su` absent, `user`
  build, `ro.debuggable=0`).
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

| Item | Result on the Nokia 6.1 Plus | Lines |
| --- | --- | --- |
| D1 no token outside the one entry | **PASS** for the app-level and host scans; the independent root file scan is **SKIPPED** (not rooted) | `phase d1-login rc=0` with `secure_keys=4 files_scanned=12 brightpath_violations=0 third_party_sdk_jwt_files=0`; `phase d1-restart rc=0` (`files_scanned=13 brightpath_violations=0`); `phase d1-logout rc=0` with `status=revocationPending tombstone=true secure_keys=1 remaining_keys=[bp_local_store_key_v1]`; every host scan `logcat jwt_shaped=0 synthetic_refresh=0`, `dropbox(crash/anr) jwt_shaped=0 synthetic_refresh=0` |
| D2 key events fail closed | **PASS** for kill between rotate and persist, and **PASS for screen-lock set, removal and re-add on real key hardware** (the step that could not run on the personal S23); **NOT BUILT** for the O10 leg | `phase d2-rotate-kill rc=79` with `provider rotated; SIGKILL before persist` (expected); `phase d2-after-kill rc=0` with `sent=0 posts=0 retained=1 quarantined=1 o10_delivered=false`; `host: screen lock PIN set` then `phase d2-verify rc=0` with `entry_readable=true generation_kept=true queue_rows=1 db_opened=true brightpath_violations=0`; `host: screen lock removed` then `phase d2-verify rc=0` (same values); `host: screen lock PIN re-added` then `phase d2-verify rc=0` (same values) |
| D3 nothing travels | **PASS** for uninstall and reinstall and for backup eligibility; device-to-device transfer **NOT RUN** | `allowBackup flag count: 0`; `bmgr backupnow: ... Backup is not allowed`; `phase d3-after-reinstall rc=0` with `leftover_secure_keys=0 db_survived=false phase_state_survived=false reinstall_purge=true entry=false queue_rows=0` |
| D4 hardware-backed key | **PASS for the hardware-backed leg** (run after the probe was built, see [adr-012-d4-nokia61plus-20261127.md](adr-012-d4-nokia61plus-20261127.md)): the real storage key reports `secure_hardware_unspecified` (API 29 cannot tell TEE from StrongBox; the phone has no StrongBox) and the session persists. The software-only leg is proven on an emulator and in CI only; no software-only phone was available. | `ADR012-DEVICE d4 security_level=secure_hardware_unspecified sdk=29 strongbox_feature=0 persisted_refresh=true proxy_key=false` |
| D5 residual-risk mitigation | Same-UID read **confirmed** (the stated T3 residual risk); root extraction **SKIPPED**; revocation leg **NOT RUN** (needs a live provider session) | `root SKIPPED (device not rootable)`; `phase d5-extract rc=0` with `same_uid_read=true sha256_12=1e0e3c4a1688 expected_sha256_12=1e0e3c4a1688` |
| D6 shared phone | **PASS** for isolation; **NOT BUILT** for the O10 leg | `d6-a-offline rc=0` with `discarded=false a_rows_kept=1`; `d6-b-signin rc=0` with `b_sees_unsynced=0 sent_before_own=0 sent_own=1 posts=1 a_rows_kept=1 brightpath_violations=0`; `d6-a-again rc=0` with `sent=0 posts=0 a_rows_kept=1 quarantined=1 o10_delivered=false` |

Phase times on this phone (flutter test clock, debug build) were several times
those on the S23 (for example `d1-login` 11 s against 1 s). They are not a
performance measurement: debug builds, no budget is asserted.

## What this run does not show

- **D4 on a software-only phone** and on a StrongBox phone (the hardware-backed
  leg passed here; see the D4 record).
- **Root-level checks:** the independent file scan of D1 and the extraction leg
  of D5. The phone is not rooted. No official HMD boot image for build
  `00WW_4_15T` was found, and a third-party image was not used.
- **D5 revocation** against a live provider; **O10 re-bind** (not built; both
  D2 and D6 report `o10_delivered=false`).
- OS upgrade and app upgrade events of D2; device-to-device transfer of D3;
  anything on iOS.
- Performance, memory pressure or storage behaviour.
