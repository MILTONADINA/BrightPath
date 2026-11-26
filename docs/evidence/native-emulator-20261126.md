# Native Flutter integration tests on the low-end Android emulator (2026-11-26)

Work package p4-e2e-android (P4 #35).

## Device
- AVD `bp-lowend-api35`, `sdk_gphone64_arm64`, Android 15, API 35, arm64
- Emulator serial `emulator-5554`, MemTotal about 2.5 GB, 4 cores, run headless
- The emulator was already booted (`sys.boot_completed=1`) when this run began

## Command
`cd apps/flutter && FLUTTER_SUPPRESS_ANALYTICS=true flutter test integration_test/<file> -d emulator-5554`
(one invocation per file, debug build, JIT)

## Per-file results
| File | Result |
|------|--------|
| attendance_flow_test.dart | +4 All tests passed |
| auth_flow_test.dart | +3 All tests passed |
| grade_entry_flow_test.dart | first run: "Failed to start Dart Development Service" before any test loaded (tool flake, no test ran); rerun: +3 All tests passed |
| messaging_flow_test.dart | +4 All tests passed |
| native_offline_attention_test.dart | +2 All tests passed |
| native_offline_boundary_test.dart | +1 All tests passed |
| native_real_router_journey_test.dart | +2 All tests passed |
| native_target_artifact_matrix_test.dart | +10 ~2 All tests passed (2 skipped) |
| native_transport_trust_test.dart | +1 ~3 All tests passed (3 skipped) |
| offline_sync_flow_test.dart | +5 All tests passed |

## Skipped cases (not passed, reported honestly)
- native_target_artifact_matrix: 2 cases skip unless the device lab supplies
  `--dart-define` values (lab root signal, lab channel). Not supplied here.
- native_transport_trust: 3 cases skip unless endpoint `--dart-define` values are
  supplied (live backend/TLS endpoints). Not supplied here, so the live
  transport-trust behaviour is NOT proven on-device by this run.
- Native custody remains disabled by default and transport trust fails closed;
  neither was weakened. No test in this run required a live backend session.

## Cold start and memory (debug APK, NOT release)
- Release build is blocked by design: `Release signing is not configured`
  (android/key.properties absent; the non-publishable override was not used).
  So these figures are from the debug (JIT) build and overstate release cost.
- `am start -W` cold start, 3 runs after `force-stop`: WaitTime 10328, 10692,
  10790 ms (ThisTime/TotalTime lines were not emitted by the shell).
- `dumpsys meminfo school.brightpath.brightpath` about 10 s after launch:
  TOTAL PSS 299 MB, TOTAL RSS 394 MB, Java heap 12 MB, Native heap 25 MB.
- Release-profile cold start and memory remain NOT measured.

## Shutdown
Emulator killed with `adb emu kill` at the end of the run.
