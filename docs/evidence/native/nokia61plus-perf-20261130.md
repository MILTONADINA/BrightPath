# Nokia 6.1 Plus performance and offline-sync run, 2026-11-30

Scope: owner's dedicated test phone (serial DRGGAM2872506159, Android 10, arm64), connected by USB, on branch docs/device-nokia-perf-20261130 from dev 62479e1f99. No system settings changed, no root, nothing installed except this project's profile build and test runs. Synthetic data only. No hosted service used: the build defines point at the local origin `bp-staging.localhost`, which the phone cannot resolve (the app logs `Failed host lookup`, non-blocking).

Raw evidence (outside the repo): /Users/milto/Projects/BrightPath-runtime/evidence/native/nokia61plus-20261130-evening/perf/

Result in one line: G5.7 stays NOT MET. Cold start was measured on a profile build (5/5 completed). Frames and in-journey memory were not captured. Offline sync passed 5/5 and the first-run hang was not reproduced.

## 1. Budget lines (quoted; these are the thresholds)

Only text in the repo was searched. No line below approves a native number.

- docs/architecture/specs/UX_SPEC.md:235-237: "No fixed 30-second task time, 3-second launch, 300 ms transition, 5/20 MB monthly data budget, image dimension, cache TTL or class-size limit is approved by this draft."
- docs/architecture/specs/UX_SPEC.md:238-243: "For each critical journey the release profile records: ... percentile task time, user error, crash, frame, memory, battery and transferred byte thresholds;"
- docs/architecture/specs/UX_SPEC.md:250-251: "`UX-BUDGET-AC-001` — The exact production-mode artifact meets every approved profile threshold on the representative matrix, and a threshold mutation or regression fixture makes the gate fail."
- docs/architecture/NATIVE_APP_ARCHITECTURE.md:528-530: "4. **Representative low-end device/network** — the release profile binds an obtainable device, OS, memory pressure and adverse network and retains measured journey thresholds."
- docs/architecture/PREFLIGHT_CHECKLIST.md:142-144: "- [ ] Profile-specific device/network/task-time/error/data/memory/battery thresholds are measured on representative hardware; no inherited numeric example is treated as a universal gate."
- docs/architecture/ADR/ADR-011-NATIVE-OFFLINE-STORE-ENCRYPTION.md:299-302: "Proposed initial acceptance, to be confirmed or replaced by the profile: each encrypted median within 15% of the plaintext median on the same device, and cold-start open under 300 ms at p95 with TEE. These two numbers are proposals, not facts." (Proposal for the encrypted database open, not app launch.)
- apps/flutter/AGENTS.md: "Approved release profiles define each journey's offline boundary and its measured low-end Android/adverse-network budgets." and "A debug build or unit/widget test is not a signed store artifact."
- docs/release/V1_PREFLIGHT_GAPS.md:82: "G5.7 (NOT MET) — approved portal device/network/time budgets and a measured run on a representative low-end Android phone and network. ... Closer: OWNER-DECISION (thresholds) plus OWNER-DEVICE."
- Attendance and grade feature specs: no numeric launch, frame, memory or data budget was found (docs/architecture/specs has no attendance or grade spec; the attendance and grade acceptance criteria in docs/product/PRODUCT_SPEC.md contain no such numbers).

Consequence: no approved native threshold exists. The 3-second launch is written as "not approved by this draft", so it is shown for reference only and does not make a row NOT MET.

## 2. Measured vs budget

| Metric | Measured | Budget | Status |
|---|---|---|---|
| Cold start, arm64 profile, `am start -W` TotalTime, 5 runs after force-stop | median 4627 ms, worst 6047 ms (runs 4599, 4627, 4631, 4592, 6047) | none approved; 3-second launch is unapproved reference | MEASURED-NO-BUDGET |
| Time to first interactive frame of attendance roster | not measured | none approved | NOT MEASURED |
| Frame time / janky frames during attendance journey | not captured (gfxinfo unusable, see section 3) | none approved | NOT MEASURED |
| Frame time / janky frames during grade journey | not captured (gfxinfo unusable) | none approved | NOT MEASURED |
| TOTAL PSS, grade journey, after the test passed, process still alive | 109166 kB | none approved | MEASURED-NO-BUDGET (not a journey peak) |
| TOTAL PSS, attendance journey, after the test failed, process hung | 115484 kB | none approved | MEASURED-NO-BUDGET (not a journey peak) |
| APK size, arm64 profile (not release) | 49.2 MB (49,180,908 bytes, installed for cold start) | none approved | MEASURED-NO-BUDGET |
| APK size, arm64 release | not built: signing not configured | none approved | NOT MEASURED |
| Data per action / monthly data | not measured | 5/20 MB monthly is unapproved | NOT MEASURED |
| Task time, user error, crash, battery per journey | not measured | none approved | NOT MEASURED |

G5.7 overall: NOT MET. No approved threshold exists; in-journey frame and memory data are missing; data per action was not measured.

## 3. Details

### 3.1 Cold start (why the earlier run timed out)

- The earlier run used a debug (JIT) build, per the 11-30 report. That report's timeout output is not in this repo, so the exact cause is not isolated.
- The activity name is correct: `am start -W -n school.brightpath.brightpath/.MainActivity` returned `Status: ok` and `LaunchState: COLD` on every run here.
- Profile build with the driver's local defines: `flutter build apk --profile --split-per-abi --dart-define=SUPABASE_URL=https://bp-staging.localhost:18443 --dart-define=SUPABASE_ANON_KEY=device-tier-no-provider-key --dart-define=API_BASE_URL=https://bp-staging.localhost:18443/api/v1`. Built arm64 APK, 49.2 MB. The command exited rc=1 after writing the APK; the Gradle output lists the APK built.
- Measured: `adb -s DRGGAM2872506159 shell am force-stop school.brightpath.brightpath; adb -s ... shell am start -W -n school.brightpath.brightpath/.MainActivity` x5 (sampler: perf/coldstart-run{1..5}.txt).
- Code path before first frame: lib/main.dart:13-64 (`initCritical`, `AppDatabase.open`, `syncQueue.init`) and lib/app_bootstrap.dart:31 (`initCritical`). Not profiled further.

### 3.2 Frames and memory during journeys

- `dumpsys gfxinfo` is not usable for these journeys. Attendance run: `Total frames rendered: 0` for the whole run; grade run: `Total frames rendered: 1` at 190 s with the test already passed. The test ran about 1 s, so gfxinfo does not record Flutter frames here.
- `flutter test` has no `--profile` flag; profile-mode journeys were run with `flutter drive --profile --driver=test_driver/integration_test.dart --target=integration_test/<file> -d DRGGAM2872506159`.
- Attendance (profile drive): the first attempt failed on install with `INSTALL_FAILED_VERSION_DOWNGRADE` (split arm64 APK vs universal APK). The retry ran the test:
  - `I/flutter ( 7592): 00:00 +0: E2E-FLUTTER-ATTEND attendance screen renders class list with AppBar`
  - `I/flutter ( 7592): UnimplementedError: syncQueueProvider must be overridden with an initialized SyncQueueManager. Check that main.dart includes it in ProviderScope overrides.`
  - `I/flutter ( 7592): 00:01 +3: E2E-FLUTTER-ATTEND attendance screen renders class list with AppBar [E]`
  - The process then stayed alive without finishing. It was stopped by PID and force-stopped.
  - Finding, not fixed here: the attendance test harness does not override `syncQueueProvider` for the profile drive run, and the test process does not exit after the error.
- Grade (profile drive): `I/flutter (11006): 00:01 +3: All tests passed!`. The process then stayed alive, and the drive was bounded by `perl -e 'alarm 240'`. Its final logcat lines are GC lines; no exit was recorded.
- Sampler: perf/sample_pid_loop.sh (1 s `dumpsys gfxinfo` / `meminfo` loop while the PID exists). The attendance and grade memory figures above are from the last sample taken while the process was still alive, which was after each test had finished (or failed).

### 3.3 APK

- Profile arm64 build: `✓ Built build/app/outputs/flutter-apk/app-arm64-v8a-profile.apk (49.2MB)`. The installed APK was 49,180,908 bytes (build 21:39). The file on disk was later rebuilt by a drive run (50,947,765 bytes); the measured value is the installed one.
- Release: `flutter build apk --release --target-platform android-arm64 ...` stopped with: "Release signing is not configured. Provide android/key.properties and its keystore, or set BRIGHTPATH_ALLOW_NON_PUBLISHABLE_RELEASE=true only for a compile check." The bypass was not set, so no release size was produced.

## 4. Offline sync (offline_sync_flow_test) hang

Runs: `flutter test integration_test/offline_sync_flow_test.dart -d DRGGAM2872506159`, one process each, 240 s limit (script perf/run_offline_runs.sh):

- run 1: PASS, `00:01 +5: All tests passed!`, wall 69 s (includes build and install)
- run 2: PASS, `00:01 +5: All tests passed!`, wall 58 s
- run 3: PASS, `00:01 +5: All tests passed!`, wall 53 s
- run 4: PASS, `00:01 +5: All tests passed!`, wall 51 s
- run 5: PASS, `00:01 +5: All tests passed!`, wall 43 s

The hang was not reproduced in 5 runs.

Earlier hang (for reference): `12:43 +0: E2E-FLUTTER-OFFLINE enqueued operation appears in pending list - did not complete [E]`. The saved logcat (journeys/offline_sync_flow_test.hang.logcat.txt, 3260 lines) has no lines tagged `flutter` or for the app package, so it has no app log lines and does not show the step it was stuck on.

Candidate cause (not proven): the first test calls `SyncQueueManager(storage: storage)` with no lock argument, so `SyncQueueLock()` is used (apps/flutter/lib/core/offline/sync_queue.dart:47). Enqueue goes `_mutate` (sync_queue.dart:113-116) to `SyncQueueLock.synchronized`, which takes an OS file lock on `Directory.systemTemp/brightpath_sync_queue.lock` (apps/flutter/lib/core/offline/sync_queue_lock.dart:25). The in-process isolate lock is bounded (sync_queue_isolate_lock.dart, 3 attempts x 3 s), but the OS wait `await handle.lock(FileLock.blockingExclusive)` at sync_queue_lock.dart:54 has no timeout. If another holder keeps that lock file, the first test waits there. The earlier run is consistent with that; it was not confirmed on the device.

## 5. Exact commands (this run)

- `adb devices -l`
- `cd apps/flutter && flutter pub get` and `dart run build_runner build --delete-conflicting-outputs` (gitignored outputs)
- `flutter build apk --profile --split-per-abi --dart-define=SUPABASE_URL=https://bp-staging.localhost:18443 --dart-define=SUPABASE_ANON_KEY=device-tier-no-provider-key --dart-define=API_BASE_URL=https://bp-staging.localhost:18443/api/v1`
- `adb -s DRGGAM2872506159 install -r build/app/outputs/flutter-apk/app-arm64-v8a-profile.apk`
- Cold start: `adb shell am force-stop school.brightpath.brightpath; adb shell am start -W -n school.brightpath.brightpath/.MainActivity` x5
- `flutter drive --profile --driver=test_driver/integration_test.dart --target=integration_test/attendance_flow_test.dart -d DRGGAM2872506159`
- `flutter drive --profile --driver=test_driver/integration_test.dart --target=integration_test/grade_entry_flow_test.dart -d DRGGAM2872506159`
- `adb shell dumpsys gfxinfo school.brightpath.brightpath`, `adb shell dumpsys meminfo school.brightpath.brightpath` (sampled by perf/sample_pid_loop.sh)
- `flutter build apk --release --target-platform android-arm64 ...` (refused: release signing not configured)
- `sh perf/run_offline_runs.sh` (5 x `flutter test integration_test/offline_sync_flow_test.dart -d DRGGAM2872506159`)

Processes stopped: four flutter tooling processes orphaned by my own `flutter drive` runs (PIDs 17594, 17701, 79281, 79289; verified by start time to belong to those runs). The app on the phone was force-stopped after each hung drive.

## 6. Not done / open

- G5.7 needs an owner-approved native threshold set (UX_SPEC section 9, `UX-BUDGET-AC-001`), an in-journey frame method that works for Flutter (gfxinfo does not), and a memory-during-journey method.
- Attendance profile drive fails on `syncQueueProvider must be overridden` and does not exit; grade profile drive passes but does not exit. Both need a test-harness fix, not done here (outside this task's scope).
- Release-mode size needs signing material; not requested here.
- The offline hang cause is a candidate only; not reproduced in 5 runs.
