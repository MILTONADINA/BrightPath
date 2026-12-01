# ADR-012 D2 screen-lock steps on Nokia 6.1 Plus (2026-11-30)

Scope: ADR-012 device row D2 (key events fail closed), including the PIN
set/clear steps that `apps/flutter/tool/adr012_device_tier.sh` performs when
`BP_ADR012_LOCK_STEPS=1`. The owner confirmed on 2026-11-30 20:05 CST that the
device is a dedicated test phone whose screen lock may be set and removed for
these steps. No other system setting, root, flashing, or extra install was used.
This record approves nothing and changes no ADR, threat model or release profile.
Local device evidence only; not release or store evidence.

## Device

- Serial `DRGGAM2872506159`, model Nokia 6.1 Plus, Android SDK 29 (release 10),
  arm64-v8a, StrongBox feature absent (`strongbox_feature=0`).
- Lock state before the run: `locksettings get-disabled` reported `true` and
  `dumpsys lock_settings` reported `SP Enabled = false` (no credential set).

## Commands

```
adb devices
adb -s DRGGAM2872506159 shell locksettings get-disabled
adb -s DRGGAM2872506159 shell dumpsys lock_settings
cd apps/flutter && dart run build_runner build --delete-conflicting-outputs
BP_ADR012_LOCK_STEPS=1 FLUTTER_SUPPRESS_ANALYTICS=true bash apps/flutter/tool/adr012_device_tier.sh DRGGAM2872506159 <evidence-dir> d2
adb -s DRGGAM2872506159 shell locksettings clear --old 1357
adb -s DRGGAM2872506159 shell locksettings get-disabled
adb -s DRGGAM2872506159 shell dumpsys lock_settings
```

`<evidence-dir>` = `~/Projects/BrightPath-runtime/evidence/native/nokia61plus-20261130-evening/adr012-locks/`
(outside the repo; contains SUMMARY.txt, phase-*.log, logcat/dropbox scans).

## Attempt 1 (failed, not a device result)

The first `d2` run failed at build time, before any app code ran on the phone:

- `phase d2-rotate-kill rc=1 :: 00:00 +0 -1: Some tests failed.`
- Cause in the log: `lib/core/database/app_database.dart:26:6: Error: Error when
  reading 'lib/core/database/app_database.g.dart': No such file or directory`
  (generated Drift/freezed sources are gitignored and absent from the clean checkout).
- The script's PIN steps ran in that attempt and the PIN was cleared again, so
  the phone was left lock-free. Its phase logs were overwritten by attempt 2;
  its summary lines remain at the top of SUMMARY.txt.

Fix: `dart run build_runner build --delete-conflicting-outputs` in `apps/flutter`
(exit 0, `Built with build_runner/aot in 92s; wrote 2756 outputs.`). Generated
files are gitignored; no source changed.

## Attempt 2 (passed)

Run started 2026-11-30 21:27:17 CST, finished 21:32:15 CST, script exit 0.

Phases and lock steps, in order:

1. `phase d2-rotate-kill rc=79` (expected non-zero: app SIGKILLs itself between
   provider rotate and persist). Result line:
   `ADR012-DEVICE d2-rotate-kill provider rotated; SIGKILL before persist`
2. No lock. `phase d2-after-kill rc=0 :: 00:04 +1: All tests passed!`
   `ADR012-DEVICE d2-after-kill secure_keys=4 files_scanned=12 brightpath_violations=0 third_party_sdk_jwt_files=0 sent=0 posts=0 retained=1 quarantined=1 o10_delivered=false`
3. `host: screen lock PIN set` then `phase d2-verify rc=0 :: 00:03 +1: All tests passed!`
   `ADR012-DEVICE d2-verify entry_readable=true generation_kept=true queue_rows=1 db_opened=true secure_keys=4 files_scanned=12 brightpath_violations=0 third_party_sdk_jwt_files=0`
4. `host: screen lock removed` then `phase d2-verify rc=0 :: 00:03 +1: All tests passed!`
   (`entry_readable=true generation_kept=true queue_rows=1 db_opened=true secure_keys=4 files_scanned=12 brightpath_violations=0 third_party_sdk_jwt_files=0`)
5. `host: screen lock PIN re-added` then `phase d2-verify rc=0 :: 00:03 +1: All tests passed!`
   (`entry_readable=true generation_kept=true queue_rows=1 db_opened=true secure_keys=4 files_scanned=11 brightpath_violations=0 third_party_sdk_jwt_files=0`)
6. `host: screen lock removed (cleanup)`

The script printed no `FAILED phases:` line. Custody state read after each step
(entry readable, generation kept, one queued row, database opened) was unchanged
across PIN set, clear and re-add.

## Other rows

D4 (hardware-backed key) and the other rows do not set or clear a lock in the
script (`d4` states "No root and no lock change"), so they were not run for this
lock evidence. D1, D3, D5 and D6 were not run.

## Final state

Confirmed after the run:

- `adb -s DRGGAM2872506159 shell locksettings clear --old 1357` returned
  `Old password provided but user has no password` (exit 0; no credential present).
- `locksettings get-disabled` → `true`
- `dumpsys lock_settings` → `SP Enabled = false`

The phone has no screen lock set.

## Open items

- Attempt 1's phase logs were overwritten; its failure is recorded above from the
  terminal output of that run.
- Generated Dart sources are not in the clean checkout; a fresh clone needs
  build_runner before any device test.
