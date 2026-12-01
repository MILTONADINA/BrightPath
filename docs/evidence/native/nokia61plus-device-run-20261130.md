# Nokia 6.1 Plus device run, 2026-11-30 (evening)

Scope: owner's physical low-end Android phone, connected by USB, on dev commit
62479e1f99 (branch docs/device-nokia-run-20261130). Raw evidence (logs, summaries,
screens) is retained outside the repo at
~/Projects/BrightPath-runtime/evidence/native/nokia61plus-20261130-evening/.

Result in one line: ADR-012 device phases ran (rows below); 9 of 10 journey
files passed on device; one file hung on the first run and passed on a rerun;
the performance budget check (G5.7) is NOT MET because no owner-approved
threshold exists and the cold-start measurement timed out.

## 1. Device facts

| Item | Value | Command |
|---|---|---|
| Serial | DRGGAM2872506159 (`device`) | `adb devices` |
| Android release | 10 (SDK 29) | `adb -s DRGGAM2872506159 shell getprop ro.build.version.release` |
| Model | Nokia 6.1 Plus | `adb -s DRGGAM2872506159 shell getprop ro.product.model` |
| ABI | arm64-v8a | `adb -s DRGGAM2872506159 shell getprop ro.product.cpu.abi` |
| RAM | MemTotal: 5870700 kB (about 5.6 GiB) | `adb -s DRGGAM2872506159 shell cat /proc/meminfo \| head -1` |
| Free storage | /data 46161468 KB free of 52625944 KB (13% used) | `adb -s DRGGAM2872506159 shell df /data` |
| Battery | level 8 at start of run; 89 later (charging) | `adb -s DRGGAM2872506159 shell dumpsys battery` |
| StrongBox feature | absent (strongbox_keystore count 0) | ADR-012 driver `profile` line |
| Commit | 62479e1f99 (clean tree; generated Drift `.g.dart` files are gitignored) | `git rev-parse HEAD` |

## 2. ADR-012 device tier (driver: apps/flutter/tool/adr012_device_tier.sh)

The driver has no option that skips the lock and root steps with `all`
(its `all` runs `d5`/`host_scan`, which probe root). Phases were therefore run one
by one with `phase:NAME`, and the driver's own fresh() step
(`adb uninstall school.brightpath.brightpath`) was run by hand before each
block. Force-stops were the driver's kill_app step. No PIN/screen-lock command
was run; no root or `adb root` was attempted.

| Phase | rc | Result line (verbatim) |
|---|---|---|
| d1-login | 0 | 00:07 +1: All tests passed! |
| d1-restart | 0 | 00:02 +1: All tests passed! |
| d1-logout | 0 | 00:03 +1: All tests passed! |
| d2-rotate-kill | 79 (expected) | 00:05 +0: Some tests failed. (app SIGKILLs itself between rotate and persist; driver treats non-zero as the expected result) |
| d2-after-kill | 0 | 00:04 +1: All tests passed! |
| d2-verify | 0 | 00:02 +1: All tests passed! |
| d1-login (for d3) | 0 | 00:09 +1: All tests passed! |
| d3-after-reinstall | 0 | 00:05 +1: All tests passed! |
| d4 | 0 | 00:04 +1: All tests passed! (run with the two d4 defines added by hand: BP_ADR012_SDK=29, BP_ADR012_STRONGBOX=0) |
| d1-login (for d5) | 0 | 00:08 +1: All tests passed! |
| d5-extract | 0 | 00:01 +1: All tests passed! (file-extraction leg SKIPPED, see below) |
| d6-a-offline | 0 | 00:05 +1: All tests passed! |
| d6-b-signin | 0 | 00:04 +1: All tests passed! |
| d6-a-again | 0 | 00:03 +1: All tests passed! |

SKIPPED rows (not passed):
- PIN / screen-lock set and clear steps (BP_ADR012_LOCK_STEPS not set; owner phone
  must not have its lock changed). d2-verify ran once without a lock change only.
- Root steps: d1 root pull (host_scan), d5 FlutterSecureStorage.xml extraction,
  tombstone scan. Not run; the phone is not rooted and root was not attempted.
- d5 revocation leg: the driver itself says "NOT RUN: needs a live provider session
  and server-side revoke".
- d1-offline phase: not in the driver's `all` list; not run.

Key observed lines (verbatim, from the phase logs):
- d1-login: `ADR012-DEVICE d1-login reinstall_purge=true provider_calls=1 posts=1 secure_keys=4 files_scanned=12 brightpath_violations=0 third_party_sdk_jwt_files=0`
- d1-logout: `ADR012-DEVICE d1-logout status=revocationPending tombstone=true secure_keys=1 files_scanned=13 brightpath_violations=0 third_party_sdk_jwt_files=0 remaining_keys=[bp_local_store_key_v1]`
- d2-rotate-kill: `ADR012-DEVICE d2-rotate-kill provider rotated; SIGKILL before persist`
- d2-verify: `ADR012-DEVICE d2-verify entry_readable=true generation_kept=true queue_rows=1 db_opened=true secure_keys=4 files_scanned=12 brightpath_violations=0 third_party_sdk_jwt_files=0`
- d3-after-reinstall: `ADR012-DEVICE d3-after-reinstall leftover_secure_keys=0 db_survived=false phase_state_survived=false reinstall_purge=true entry=false queue_rows=0`
- d4: `ADR012-DEVICE d4 security_level=secure_hardware_unspecified sdk=29 strongbox_feature=0 persisted_refresh=true proxy_key=false refusal=none`
- d5-extract: `ADR012-DEVICE d5-extract same_uid_read=true sha256_12=f4e7da435ec7 expected_sha256_12=f4e7da435ec7`
- d6-b-signin: `ADR012-DEVICE d6-b-signin b_sees_unsynced=0 sent_before_own=0 sent_own=1 posts=1 a_rows_kept=1 b_logout=revocationPending`

Note on d4: the OS reports the Keystore level as `secure_hardware_unspecified`
on this device. Whether that satisfies owner decision O4 is decided by the test
itself (it passed); this report does not reinterpret it.

Failed attempts, kept for the record (not counted above):
- Attempt 1: `Error: Error when reading 'lib/core/database/app_database.g.dart': No such file or directory`
  (generated Drift code missing in the clean copy). Fixed by `flutter pub get` and
  `dart run build_runner build --delete-conflicting-outputs` (gitignored outputs).
- Attempt 2: phases run without the driver's fresh() step on an app that still held
  state from earlier runs; d1-login failed with `Expected: an object with length of <1>`
  and d1-restart with `Expected: 'bpdevrta2qc63cjbk29x5'`. Re-run from a fresh
  install gave the passing results above.

## 3. Native journeys on the device

Command per file (one process each):
`cd apps/flutter && FLUTTER_SUPPRESS_ANALYTICS=true flutter test integration_test/<file> -d DRGGAM2872506159`
No --dart-define was passed for these files: they use in-process fakes
(native_transport_trust_test and native_target_artifact_matrix_test read lab
signals from defines that were not supplied, so those cases skip).

| File | Tests passed | Failed | Duration | Result line / first failure |
|---|---|---|---|---|
| attendance_flow_test | 4 | 0 | 00:12 | 00:12 +4: All tests passed! |
| auth_flow_test | 3 | 0 | 00:13 | 00:13 +3: All tests passed! |
| grade_entry_flow_test | 3 | 0 | 00:11 | 00:11 +3: All tests passed! |
| messaging_flow_test | 4 | 0 | 00:14 | 00:14 +4: All tests passed! |
| offline_sync_flow_test | 0 (run 1, hung) / 5 (run 2) | 0 | run 1: 12:43 then hung; run 2: 00:01 | run 1 first line: `12:43 +0: E2E-FLUTTER-OFFLINE enqueued operation appears in pending list - did not complete [E]`; run 2: `11:00:01 +5: All tests passed!` |
| native_offline_attention_test | 2 | 0 | 00:05 | 00:05 +2: All tests passed! |
| native_offline_boundary_test | 1 | 0 | 00:16 | 00:16 +1: All tests passed! |
| native_real_router_journey_test | 2 | 0 | 00:14 | 00:14 +2: All tests passed! |
| native_transport_trust_test | 1 | 0 (3 skipped: endpoints not supplied) | 00:02 | 00:02 +1 ~3: All tests passed! |
| native_target_artifact_matrix_test | 10 | 0 (2 skipped: lab signals not supplied) | 00:03 | 00:03 +10 ~2: All tests passed! |

offline_sync_flow_test: the first run did not finish (tearDownAll also did not
complete). The rerun passed. The cause of the first hang is not diagnosed; it is
open. Its log is journeys/offline_sync_flow_test.log, the rerun is
journeys/offline_sync_flow_test.rerun1.log.

Per-file logs: ~/Projects/BrightPath-runtime/evidence/native/nokia61plus-20261130-evening/journeys/<name>.log

## 4. Low-end performance (preflight G5.7)

Budget source. The only budget text in docs/architecture/specs/UX_SPEC.md:
- "No fixed 30-second task time, 3-second launch, 300 ms transition, 5/20 MB monthly data budget, image dimension, cache TTL or class-size limit is approved by this draft."
- "For each critical journey the release profile records: ... percentile task time, user error, crash, frame, memory, battery and transferred byte thresholds"

docs/evidence/preflight-v1-rows-20261129.md: `G5.7 | NEEDS_DEVICE | Measured budgets on the owner low-end Android Chrome (attended)`
docs/release/V1_PREFLIGHT_GAPS.md: "G5.7 (NOT MET) — approved portal device/network/time budgets ... OWNER-DECISION (thresholds) plus OWNER-DEVICE."

So there is no approved threshold to compare against. No pass/fail is claimed.

Measurements actually taken:
- Cold start, `adb shell am start -W -n school.brightpath.brightpath/.MainActivity`, 3 runs after force-stop, on a debug build with the driver's local defines (SUPABASE_URL/API_BASE_URL on bp-staging.localhost, unreachable from this phone):
  `Status: timeout` / `WaitTime: 10343`, `Status: timeout` / `WaitTime: 10096`, `Status: timeout` / `WaitTime: 10095`.
  No TotalTime was reported. The launch did not finish within the 10 s wait. Cold-start time is NOT MEASURED.
- gfxinfo after launch (idle screen, 3 runs): `Total frames rendered: 1` each time. Not a usable frame-time sample.
- meminfo after launch (idle, 3 runs): TOTAL PSS 340634 to 346453 kB.
- During the attendance and grade journeys: the sampler found no process:
  `No process found for: school.brightpath.brightpath`. Frame and memory data during the journeys were NOT CAPTURED.

Measurement hygiene problem found and reversed: a first debug build was built
with no --dart-define, so its defaults in apps/flutter/lib/core/api/api_endpoint.dart
pointed at the hosted backend (https://brightpath-backend-delta.vercel.app/api/v1)
and the Supabase project in supabase_build_config.dart. That app was launched once
and its version check returned HTTP 429 from the hosted backend. Those numbers were
discarded (kept only under aborted-default-origin-build/, not used here). The app was
force-stopped and uninstalled with the driver's fresh() command, and the build was
redone with the driver's local defines.

Debug build caveat: every number above is from a debug (JIT) build. A debug build
is not a profile or release measurement (apps/flutter/AGENTS.md: "a debug build ...
is not a signed store artifact").

## 5. What could not run, and why

- Hosted backend journeys: none run. Every origin is local per the run rules; no
  backend (bp-v1-20261120) was started or touched.
- Cold-start and during-journey performance: not measured as described in section 4.
- G5.7 thresholds: owner decision required; none exists in the repo.
- d5 file extraction and d1 root pull: phone not rooted; root not attempted.
- PIN/lock phases: skipped by rule.
- Native transport-trust and target-artifact lab cases: 5 cases skipped (no lab endpoints or signals).

## 6. Exact commands (abridged, in run order)

- `adb devices`
- `adb -s DRGGAM2872506159 shell getprop ro.build.version.release` (and model, abi)
- `adb -s DRGGAM2872506159 shell cat /proc/meminfo | head -1`
- `adb -s DRGGAM2872506159 shell df /data`
- `adb -s DRGGAM2872506159 shell dumpsys battery`
- `bash apps/flutter/tool/adr012_device_tier.sh DRGGAM2872506159 <evidence>/adr012 phase:<NAME>` for each phase in table 2, with `adb -s DRGGAM2872506159 uninstall school.brightpath.brightpath` before each block (driver fresh() command)
- `FLUTTER_SUPPRESS_ANALYTICS=true flutter test integration_test/adr012_device_custody_test.dart -d DRGGAM2872506159 --no-uninstall --dart-define=BP_ADR012_PHASE=d4 --dart-define=SUPABASE_URL=https://bp-staging.localhost:18443 --dart-define=SUPABASE_ANON_KEY=device-tier-no-provider-key --dart-define=API_BASE_URL=https://bp-staging.localhost:18443/api/v1 --dart-define=BP_ADR012_SDK=29 --dart-define=BP_ADR012_STRONGBOX=0`
- `flutter pub get`; `dart run build_runner build --delete-conflicting-outputs` (apps/flutter)
- `flutter test integration_test/<file> -d DRGGAM2872506159` for the ten files in table 3
- `adb -s DRGGAM2872506159 shell am start -W -n school.brightpath.brightpath/.MainActivity` (x3, timeout)
- `adb -s DRGGAM2872506159 shell dumpsys gfxinfo school.brightpath.brightpath | head -40`; `... dumpsys meminfo ... | head -30`
- `flutter build apk --debug --dart-define=SUPABASE_URL=https://bp-staging.localhost:18443 --dart-define=SUPABASE_ANON_KEY=device-tier-no-provider-key --dart-define=API_BASE_URL=https://bp-staging.localhost:18443/api/v1`
- `adb -s DRGGAM2872506159 uninstall school.brightpath.brightpath` after the perf runs

No device disconnect occurred during the run. The phone was still listed as
`device` at the end.

## 7. Verdict

- ADR-012 device phases: run on the real phone; all run phases passed except the
  expected SIGKILL phase (rc 79). Root, PIN and revocation legs SKIPPED.
- Native journeys: 9 of 10 files passed on the device; offline_sync_flow_test passed on rerun after a first-run hang (open).
- G5.7 performance: NOT MET. No approved threshold; cold start timed out; frame/memory data during journeys not captured.
- P7 (all roles' journeys on web and native recorded): this run covers native journeys only, on one device, with fakes. It does not record web journeys.
