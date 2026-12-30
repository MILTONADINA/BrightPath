# ADR-012 device tier: attended real-device runbook (Samsung Galaxy S23 Ultra)

Purpose: run the ADR-012 device-tier phases (D1, D2, D3, D5, D6) on the
owner's phone with one command per item, and collect the evidence files.
Emulator results and what is still open are in
[adr-012-device-tier-20261127.md](adr-012-device-tier-20261127.md).

## Read this first

- The Galaxy S23 Ultra is a HIGH-END phone (Snapdragon 8 Gen 2, 8 or 12 GB RAM).
  It is not the low-end Android device ADR-012 D4 and the release profiles ask
  for. A pass on it says nothing about low-end memory, storage or keystore
  hardware. It does give real Samsung Keystore/KeyMint behaviour and a real
  One UI build, which the emulator cannot.
- The runner UNINSTALLS `school.brightpath.brightpath` before each item. Any
  BrightPath app data on the phone is erased. Nothing else on the phone is
  touched. The PIN steps of D2 never run on a phone (they would change your
  own screen lock).
- **Do NOT do the "D2 lock change" on a personal phone.** Setting the screen
  lock to None erases the enrolled fingerprints and face data and resets
  lock-bound credentials (wallet cards, passkeys). That step is only for a
  dedicated test phone with no personal data, the same phone D4 needs. On a
  personal phone record it as NOT RUN (the owner declined it on 2026-11-27 for
  this reason; the step passed on the emulator).
- Every token is synthetic and generated per run; the provider and the
  backend are in-process fakes inside the test app, so the phone makes no
  request to any server, hosted or local. No account, password or `.env` file
  is used.
- The phone cannot be rooted for this run (rooting trips Knox and voids the
  warranty). So the D1 independent root file scan and the D5 extraction leg
  report `SKIPPED (device not rootable)`. That is expected and is not a pass.
- This is device evidence for review, not release approval. The native
  release profile stays disabled; the build itself is kill-switched and every
  phase asserts that.

## 1. One-time phone setup (about 3 minutes)

1. Settings > About phone > Software information > tap "Build number" seven
   times; enter your PIN. "Developer mode has been turned on" appears.
2. Settings > Security and privacy > Auto Blocker: turn it OFF for this
   session (on One UI 6+ it blocks USB debugging and app installs over USB).
   Turn it back on afterwards.
3. Settings > Developer options: turn on "USB debugging". Leave "Install via
   USB" / "Verify apps over USB" at their defaults.
4. Connect the phone to the Mac with a USB-C data cable. On the phone, accept
   "Allow USB debugging?" and tick "Always allow from this computer".
5. Keep the phone unlocked and the screen on during the run (Developer
   options > "Stay awake" helps while charging).

## 2. Mac setup and device check (1 minute)

From the repository root:

```bash
export ANDROID_SDK_ROOT=$HOME/Library/Android/sdk FLUTTER_SUPPRESS_ANALYTICS=true
export PATH=$ANDROID_SDK_ROOT/platform-tools:$PATH
adb devices            # one line "<serial>  device" (not "unauthorized")
flutter devices        # lists "SM-S918B (mobile) • <serial> • android-arm64"
export S23=<serial>    # the serial adb printed
export EV=$HOME/Projects/BrightPath-runtime/evidence/native/adr012-s23-$(date +%Y%m%d)
(cd apps/flutter && dart run build_runner build)   # once per clone: Drift code
```

If `adb devices` says `unauthorized`, unlock the phone and accept the prompt.

## 3. The prebuilt APK

A debug APK of the app, built from this commit with only local-staging
origins, is at
`~/Projects/BrightPath-runtime/evidence/native/adr012-device-tier-20261127/apk/app-debug.apk`
(its sha256, `0393f341ea9bfc24756b776900d39562302731f9fa160cb0779716ba83af1c3e`,
is also in `apk/app-debug.apk.sha256` beside it; 198 MB, debug-signed, not a release artifact). It was built with
`flutter build apk --debug --dart-define=SUPABASE_URL=https://bp-staging.localhost:18443 --dart-define=SUPABASE_ANON_KEY=device-tier-no-provider-key --dart-define=API_BASE_URL=https://bp-staging.localhost:18443/api/v1`.
It is the plain app
for a manual look at the phone (`adb -s $S23 install -r <apk>`). The D phases
below do not use it: each phase builds and installs its own debug test APK
(`apps/flutter/build/app/outputs/flutter-apk/app-debug.apk`), because the
phase name is a compile-time define. The first phase builds for several
minutes; later phases rebuild incrementally.

## 4. One command per D item

First export the local staging origin the phase builds point at, as
`scheme://host:port` with no path: `export BP_STAGING_ORIGIN=<origin>`. The
runners and `adr012_network_driver.py` name no default host and refuse to
start without it (exit 2); the driver admits loopback/`.localhost` origins
only. The APK origin recorded in section 3 was staging A, retired on
2026-12-17.

Each command appends to `$EV/SUMMARY.txt` and writes one log per phase
(`$EV/phase-<name>.log`), a logcat dump and a crash dropbox dump per scan.

| Item | Command | What a pass looks like in `$EV/SUMMARY.txt` |
| --- | --- | --- |
| D1 | `bash apps/flutter/tool/adr012_device_tier.sh $S23 $EV d1` | `phase d1-login rc=0 :: ... All tests passed!`, the same for `d1-restart` and `d1-logout`; every `ADR012-DEVICE` line shows `brightpath_violations=0 third_party_sdk_jwt_files=0`; every `host scan` line shows `logcat jwt_shaped=0 synthetic_refresh=0` and `dropbox(crash/anr) jwt_shaped=0 synthetic_refresh=0`. On the emulator D1 failed on `third_party_sdk_jwt_files=1` (Firebase Installations) until Firebase was gated on the release profile admitting push (`03f0cd43be`); the re-run passes (`third_party_hits=[]`, root pull `of_which_firebase_installation=0`). On a rooted phone the root pull must also show `of_which_firebase_installation=0`. Build from `03f0cd43be` or later, and do not pass a `BP_PUSH_PROVIDER_PROFILE` define: no profile admits push. |
| D2 | `bash apps/flutter/tool/adr012_device_tier.sh $S23 $EV d2` | `phase d2-rotate-kill rc=<non-zero>` (expected: the app kills itself after the provider rotated and before the persist; the emulator reported `rc=79`), then `phase d2-after-kill rc=0 :: All tests passed!` with `brightpath_violations=0 ... posts=0 retained=1`, then `phase d2-verify rc=0` with `entry_readable=true generation_kept=true`. `o10_delivered=false` is the honest O10 state: the O10 leg of D2 is open, so D2 as a whole cannot pass until it is built (or the profile's RPO counts the loss). |
| D2 lock change (DEDICATED TEST PHONE ONLY: it erases biometrics and lock-bound credentials) | Change the screen lock by hand: Settings > Lock screen and AOD > Screen lock type > None (confirm your PIN), then run `bash apps/flutter/tool/adr012_device_tier.sh $S23 $EV phase:d2-verify`; set your PIN again, run the same command once more | Both runs: `rc=0 :: All tests passed!`, `entry_readable=true`, `db_opened=true`, `brightpath_violations=0`. A run that reports a typed failure instead of a crash is still fail-closed; a crash, a plaintext hit or `queue_rows=0` is a FAIL. |
| D3 | `bash apps/flutter/tool/adr012_device_tier.sh $S23 $EV d3` | `phase d3-after-reinstall rc=0 :: All tests passed!` with `leftover_secure_keys=0 db_survived=false phase_state_survived=false reinstall_purge=true entry=false queue_rows=0`; the `allowBackup flag count:` line shows `0` and `bmgr backupnow` does not report a successful backup of the package. |
| D5 | `bash apps/flutter/tool/adr012_device_tier.sh $S23 $EV d5` | On the unrooted S23: `root SKIPPED`, then `phase d5-extract rc=0` with `same_uid_read=true` and equal hash prefixes (code running as the app UID reads the refresh token; that is the T3 residual risk). The revocation leg prints `NOT RUN`: D5 stays open. |
| D6 | `bash apps/flutter/tool/adr012_device_tier.sh $S23 $EV d6` | `d6-a-offline rc=0` with `discarded=false a_rows_kept=1`; `d6-b-signin rc=0` with `b_sees_unsynced=0 sent_before_own=0 sent_own=1 posts=1 a_rows_kept=1 brightpath_violations=0`; `d6-a-again rc=0` with `a_rows_kept=1`. `o10_delivered=false` means A's work is retained but not delivered: the O10 leg of D6 is open (see the evidence record). |
| D4 | `bash apps/flutter/tool/adr012_device_tier.sh <serial> $EV d4` | `phase d4 rc=0 :: All tests passed!` and one line `ADR012-DEVICE d4 security_level=<value> sdk=<n> strongbox_feature=<0\|1> persisted_refresh=<true\|false> proxy_key=false refusal=<none\|keyHardwareNotAdmitted>`. The phase passes only when the level and the outcome agree with owner decision O4: `strongbox`, `trusted_environment` or `secure_hardware_unspecified` with `persisted_refresh=true refusal=none`; `software` or `unknown` with `persisted_refresh=false refusal=keyHardwareNotAdmitted`. No root and no lock change. The S23 is not a low-end device; its result is information, not the D4 cohort evidence. |

All of D1 to D6 in one go (about 11 phases):
`bash apps/flutter/tool/adr012_device_tier.sh $S23 $EV all`. Do the manual D2
lock change only on a dedicated test phone (see "Read this first").

## 5. Where the evidence lands

- `$EV/SUMMARY.txt`: device line (model, Android version, ABI, RAM, cores,
  StrongBox feature), every phase result line and every scan count.
- `$EV/phase-<name>.log`: full `flutter test` output per phase.
- `$EV/logcat-<label>.txt`, `$EV/dropbox-<label>.txt`: the dumps the scans
  ran over. They contain no synthetic token on a pass; review before sharing
  anyway, as logcat holds other apps' output.

Copy the result lines into a new dated record next to
`adr-012-device-tier-20261127.md`; do not edit ADR-012 or its status.

## 6. Afterwards

```bash
adb -s $S23 uninstall school.brightpath.brightpath
```

Turn USB debugging off, turn Auto Blocker back on, and optionally turn
Developer options off (Settings > Developer options > off).
