# Nokia 6.1 Plus Android device evidence — 2026-12-07

## Current continuation: round 6 — executed 2026-12-08 CST

Status: PARTIAL. The former generation/lockfile blocker is cleared by fresh
successful canonical generation with no tracked Flutter/SDK drift. A checkout-built
debug D4 artifact and the profile APK built successfully. The permitted custody
subsets ran on the designated phone. This is evidence only, not a product change,
release approval, native-profile activation, or roadmap closure.

The three requested flow commands each exceeded the 600-second leg bound while
loading/assembling the Android target and reported `No tests ran.` They are FAIL
(execution-budget failures), not passing/skipped tests or demonstrated assertion
failures. Their root cause is not established. D2 and D6 expose retained synthetic
work with `o10_delivered=false`: the delivery predicate is not satisfied and no
matching profile RPO disposition was supplied in this task. Their other hardware
ceremonies remain NOT RUN.

### Source binding, generation and permission boundary

Observed product/evidence base for this run:
`914aaf734293da2f971747509cf1919c72cf6dba`, branch
`docs/device-android-nokia-20261207` (`r6-00-head.txt`, `r6-00-source.txt`).
The retained original product base is `744c0648c6eae4f773729a9765290713aed15eec`;
the CTO-merged dependency/lock repairs are part of the observed HEAD, not changes
made by this worker. `r6-06-input-hashes.txt` binds manifests, lockfiles, custody
harness/support, the three flow files and both ADRs. `r6-04-sdk.txt` reports
Flutter 3.44.2 / Dart 3.12.2. Host clock observations are in `r6-08-clock.txt` and
`r6-94-end-clock.txt`; device log timestamps are preserved, not normalized.

The required dependency-ordered commands were run before the consumers:

    (cd packages/dart-sdk && FLUTTER_SUPPRESS_ANALYTICS=true /Users/milto/development/flutter-3.44.2/bin/dart run build_runner build)
    (cd apps/flutter && FLUTTER_SUPPRESS_ANALYTICS=true /Users/milto/development/flutter-3.44.2/bin/dart run build_runner build)

Both exited 0 and wrote 0 outputs (`r6-10-generate-sdk.txt`,
`r6-12-generate-app.txt`). The tracked-scope comparisons after the SDK, after both
generators and after device tests exited 0 (`r6-11-sdk-tracked-scope.txt`,
`r6-13-generators-tracked-scope.txt`, `r6-93-product-scope.txt`). No generated source
was hand-edited, no tracked generation drift accepted, and no cache relocation or
SDK replacement was needed. Ignored generated/build artifacts are not committed.

Only one build/device-test process ran at a time; each test leg was bounded to
600 seconds. The capture helper stops only the PID it starts and records, with a
short termination grace. Initial test `--concurrency=1` was reported ignored by
Flutter's integration runner; isolation was one file/process at a time. Gradle
workers were capped at 3 with parallel builds disabled. The primary runner began
as the retained r5 helper with r6 log names; before the supplementary run its
Gradle child JVM cap was set to 2G. This is not a claim that a resource change
caused or cured any timeout.

The stock `adr012_device_tier.sh` was read, not executed wholesale: its root,
global-log, lock-setting and backup paths are outside these permissions and it
uses bare Flutter. No root probe, CA installation, lock/account/backup/developer
or security-setting change, unrelated app operation or owner tap was requested.
This describes this job's commands, not inspection/restoration of owner data.

### Fresh device facts

Source: `r6-05-device-facts.txt`; all nested adb commands select only
`DRGGAM2872506159`. Expected false feature-name queries retain their actual
exit 1 in that file; the facts-capture command itself exited 0.

| Fact | Fresh observation |
| --- | --- |
| Model / Android / API | `Nokia 6.1 Plus` / `10` / `29` |
| ABI | `arm64-v8a` |
| RAM total | `5870700` kB |
| CPU | `/proc/cpuinfo` lists processors 0–7 and `Qualcomm Technologies, Inc SDM636`; the separate `nproc` query returned `6` |
| Board / hardware properties | `sdm660` / `qcom` (preserved separately from the CPU string) |
| /data capacity / used / available | `52625944` / `6883768` / `45594720` 1K-blocks; `14%` used |
| StrongBox feature-name query | `android.hardware.strongbox_keystore=false` |
| Other queried feature name | `android.hardware.hardware_keystore=false`; not a per-key hardware determination |
| Keystore / gatekeeper / StrongBox properties | `ro.hardware.keystore`, `ro.hardware.gatekeeper`, `ro.boot.strongbox`: empty |
| Actual D4 KeyInfo result | `secure_hardware_unspecified`, `sdk=29`, `strongbox_feature=0`, `persisted_refresh=true`, `proxy_key=false`, `refusal=none` |

D4 exited 0 (`r6-21-d4.txt`); its APK build exited 0
(`r6-20-build-d4-debug.txt`), and package installation was read back
(`r6-22-installed-d4-package.txt`). This is the real platform probe, not a
FixedKeyHardwareProbe. API 29's public KeyInfo path reports secure hardware
without distinguishing StrongBox from TEE (`native_key_hardware.dart:16-18`,
`KeyHardwareProbe.kt:71-73`). Neither the empty properties, false feature query,
nor this result is silently relabelled software, StrongBox or TEE. The second
physical software-only tier and the exact tier-classification obligation remain
open.

### Reading the per-leg records

The complete current inventory is `r6-leg-results.json`. Every rule below is
repeated verbatim from the cited ADR/preflight source, or is the retained exact
smoke-assertion rule for the named flow. A full-rule status is distinct from a
permitted subset/capture result. PASS requires exit 0 AND the named rule; an
exit-zero command alone does not close a wider rule. An intentional D2 exit 79
is explicitly not PASS. Existing lab skips do not pass the skipped matrix.

The custody harness uses real app secure storage, SQLCipher/Drift and queue code,
but synthetic in-process provider/NestJS doubles. D1/D2/D3/D5/D6 use the harness's
fixed hardware-admission stand-in; only D4 probes real KeyInfo. A background drain
function call is not an attended locked-OS WorkManager ceremony. All these
custody phases keep the production native authority kill-switched. The three
named flow files use fakes/placeholders and cannot replace real first sign-in,
50-learner server commit or authoritative settlement evidence even if they pass.

Command abbreviations used only to keep this report readable:

    F = FLUTTER_SUPPRESS_ANALYTICS=true /Users/milto/development/flutter-3.44.2/bin/flutter
    L = --dart-define=SUPABASE_URL=https://bp-staging-b.localhost:19443 --dart-define=SUPABASE_ANON_KEY=device-tier-no-provider-key --dart-define=API_BASE_URL=https://bp-staging-b.localhost:19443/api/v1

`device-tier-no-provider-key` is a non-credential sentinel, not a real provider
key. Flutter commands run from `apps/flutter/`; other command paths below are
repository-relative. Exact unabridged commands, cwd, started PID, duration and
actual exit codes are in `r6-commands.jsonl` and each raw file's `COMMAND` header.
The primary order was D4, D1 custody, attendance/grade/offline flows, D6, D5 subset,
then D2 subset; D3/store/logic matrices and profile observations followed.

Full closing-rule totals from this inventory: PASS=0, FAIL=5, NOT RUN=17. These are not counts of individual passing subset assertions.

#### ADR-012 D1

Closing rule (`docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md:540`):

> After login, refresh, restart, background sync, process kill and logout, dump Keychain/Keystore, preferences, the Drift file, logcat/oslog and a crash report. Fail on any JWT-shaped string, a refresh token in a second place, or anything left after logout. One exemption only: the exact non-authorizing placeholder of section 3 (`refreshOnlyAccessPlaceholder`: header `alg: none`, payload `exp: 0`, empty signature) inside the designated entry. The same placeholder anywhere else, or any other JWT-shaped string in that entry, still fails (`NATIVE-SESSION-AC-001`, `BP-NATIVE-PROVIDER-CUSTODY-AC-001`, FR-022/023).

Full rule now: not fully runnable with this phone/permissions/required inputs. Permitted subset now: yes. Allowed app-local custody phases after successful generation (now satisfied); full independent/root and crash-report coverage is not available within these limits.

**Full-rule result: NOT RUN.** No full-rule PASS is inferred from the subset table.

| Command | Actual exit | Scoped result | Raw file |
| --- | --- | --- | --- |
| `F test integration_test/adr012_device_custody_test.dart -d DRGGAM2872506159 --reporter=expanded --no-uninstall --dart-define=BP_ADR012_PHASE=d1-login L` | 0 | PASS | `r6-30-d1-d1-login.txt` |
| `F test integration_test/adr012_device_custody_test.dart -d DRGGAM2872506159 --reporter=expanded --no-uninstall --dart-define=BP_ADR012_PHASE=d1-restart L` | 0 | PASS | `r6-30-d1-d1-restart.txt` |
| `F test integration_test/adr012_device_custody_test.dart -d DRGGAM2872506159 --reporter=expanded --no-uninstall --dart-define=BP_ADR012_PHASE=d1-logout L` | 0 | PASS | `r6-30-d1-d1-logout.txt` |
| `python3 docs/evidence/native/device-20261207/r6-package-log-scan.py` | 1 | FAIL | `r6-31-d1-package-log-scan.txt` |


Exact remaining act: Record Android PIDs during each custody phase and collect PID-filtered package logcat and package-only crash evidence; supply separately authorized independent extraction coverage on a dedicated lab target. The attempted UID-only filter is unsupported here; never fall back to global logs or probe root on this owner phone.

#### ADR-012 D2

Closing rule (`docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md:541`):

> Locked-device background sync, screen-lock removal and re-add, OS upgrade, app upgrade, kill between rotate and persist. Fail on plaintext fallback, crash loop, authenticated continuation without a valid key, deletion of queued intents, or (with O10) a queued intent not delivered after the same principal signs in again. Without O10, an undeliverable intent fails unless the profile's RPO counts it.

Full rule now: not fully runnable with this phone/permissions/required inputs. Permitted subset now: yes. Only process-death/retention and unchanged-key verification subsets would be allowed after successful generation (now satisfied). Locked-device, lock-change and OS-upgrade closing coverage cannot be completed now.

**Full-rule result: FAIL.** The synthetic retained intent was not delivered after the same principal signed in again; no profile RPO disposition was supplied. Other unexercised ceremonies remain NOT RUN. No full-rule PASS is inferred from the subset table.

| Command | Actual exit | Scoped result | Raw file |
| --- | --- | --- | --- |
| `F test integration_test/adr012_device_custody_test.dart -d DRGGAM2872506159 --reporter=expanded --no-uninstall --dart-define=BP_ADR012_PHASE=d2-rotate-kill L` | 79 | FAIL | `r6-70-d2-d2-rotate-kill.txt` |
| `F test integration_test/adr012_device_custody_test.dart -d DRGGAM2872506159 --reporter=expanded --no-uninstall --dart-define=BP_ADR012_PHASE=d2-after-kill L` | 0 | PASS | `r6-70-d2-d2-after-kill.txt` |
| `F test integration_test/adr012_device_custody_test.dart -d DRGGAM2872506159 --reporter=expanded --no-uninstall --dart-define=BP_ADR012_PHASE=d2-verify L` | 0 | PASS | `r6-70-d2-d2-verify.txt` |

- `r6-70-d2-d2-rotate-kill`: EXPECTED PROCESS DEATH: kill-window marker printed and raw exit is 79. This intentional non-zero run is not an exit-0 PASS or an assertion failure; recovery is separate.

Exact remaining act: Owner separately approves dedicated-phone reboot/first-unlock/background sync, screen-lock removal/re-add and OS upgrade; supply an app-upgrade pair. Complete O10 delivery with NestJS recheck or obtain the competent explicit RPO disposition allowed by the rule. Do not call retained quarantined work delivery.

#### ADR-012 D3

Closing rule (`docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md:542`):

> iOS encrypted backup restored to a new device, Android device transfer, uninstall and reinstall. Fail if a session or database key survives or an earlier principal resumes.

Full rule now: not fully runnable with this phone/permissions/required inputs. Permitted subset now: yes. A fresh-build uninstall/reinstall subset is allowed after successful generation (now satisfied); backup/transfer needs additional hardware and owner acts.

**Full-rule result: NOT RUN.** No full-rule PASS is inferred from the subset table.

| Command | Actual exit | Scoped result | Raw file |
| --- | --- | --- | --- |
| `F test integration_test/adr012_device_custody_test.dart -d DRGGAM2872506159 --reporter=expanded --no-uninstall --dart-define=BP_ADR012_PHASE=d1-login L` | 0 | PASS | `r6-75-d3-seed.txt` |
| `adb -s DRGGAM2872506159 uninstall school.brightpath.brightpath` | 0 | PASS | `r6-75-d3-uninstall.txt` |
| `F test integration_test/adr012_device_custody_test.dart -d DRGGAM2872506159 --reporter=expanded --no-uninstall --dart-define=BP_ADR012_PHASE=d3-after-reinstall L` | 0 | PASS | `r6-75-d3-reinstall.txt` |


Exact remaining act: Supply a second Android and owner-approved real device transfer; supply an iPhone pair and owner-approved encrypted backup/restore. The package-only uninstall/reinstall subset does not close those transfers.

#### ADR-012 D4

Closing rule (`docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md:543`):

> Low-end Android with and without secure hardware. Fail if a software-only device persists a refresh token against the owner decision. Report StrongBox or TEE.

Full rule now: not fully runnable with this phone/permissions/required inputs. Permitted subset now: yes. The real per-key KeyInfo/O4 phase is allowed after successful generation (now satisfied). A single hardware tier cannot close the with-and-without-secure-hardware rule.

**Full-rule result: NOT RUN.** No full-rule PASS is inferred from the subset table.

| Command | Actual exit | Scoped result | Raw file |
| --- | --- | --- | --- |
| `F test integration_test/adr012_device_custody_test.dart -d DRGGAM2872506159 --concurrency=1 --reporter=expanded --no-uninstall --dart-define=BP_ADR012_PHASE=d4 --dart-define=BP_ADR012_SDK=29 --dart-define=BP_ADR012_STRONGBOX=0 L` | 0 | PASS | `r6-21-d4.txt` |


Exact remaining act: Supply a second representative physical software-only low-end Android. Obtain an actual StrongBox/TEE classification with a suitable reviewed probe/API tier; the real API-29 result secure_hardware_unspecified must not be relabelled TEE. No emulator or fixed-probe substitute.

#### ADR-012 D5

Closing rule (`docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md:544`):

> Rooted device: show the refresh token is extractable, then revoke server-side. Fail if the token still works after one refresh attempt.

Full rule now: not fully runnable with this phone/permissions/required inputs. Permitted subset now: yes. Same-UID synthetic extraction is an allowed subset after successful generation (now satisfied). Full rooted-device extraction is prohibited; the existing runner has no live revoke-then-refresh leg.

**Full-rule result: NOT RUN.** No full-rule PASS is inferred from the subset table.

| Command | Actual exit | Scoped result | Raw file |
| --- | --- | --- | --- |
| `F test integration_test/adr012_device_custody_test.dart -d DRGGAM2872506159 --reporter=expanded --no-uninstall --dart-define=BP_ADR012_PHASE=d1-login L` | 0 | PASS | `r6-60-d5-d1-login.txt` |
| `F test integration_test/adr012_device_custody_test.dart -d DRGGAM2872506159 --reporter=expanded --no-uninstall --dart-define=BP_ADR012_PHASE=d5-extract L` | 0 | PASS | `r6-60-d5-d5-extract.txt` |


Exact remaining act: Supply an already-rooted dedicated lab phone under separate authorization (never root this owner phone), plus a reviewed live local-provider server-side revoke/one-refresh driver and synthetic credential injection that never prints credentials. Same-UID synthetic extraction is not server revocation.

#### ADR-012 D6

Closing rule (`docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md:545`):

> User A offline with queued work; user B signs in. Fail if B sees or sends anything of A's, if A's work is deleted, or (with O10) if A's work is not delivered after A signs in again with the same scope. Without O10, fail unless the profile's RPO counts A's undeliverable work.

Full rule now: not fully runnable with this phone/permissions/required inputs. Permitted subset now: yes. The synthetic A→B→A retention/isolation phases are allowed after successful generation (now satisfied); they do not prove the complete O10 delivery rule.

**Full-rule result: FAIL.** The synthetic retained intent was not delivered after the same principal signed in again; no profile RPO disposition was supplied. Other unexercised ceremonies remain NOT RUN. No full-rule PASS is inferred from the subset table.

| Command | Actual exit | Scoped result | Raw file |
| --- | --- | --- | --- |
| `F test integration_test/adr012_device_custody_test.dart -d DRGGAM2872506159 --reporter=expanded --no-uninstall --dart-define=BP_ADR012_PHASE=d6-a-offline L` | 0 | PASS | `r6-50-d6-d6-a-offline.txt` |
| `F test integration_test/adr012_device_custody_test.dart -d DRGGAM2872506159 --reporter=expanded --no-uninstall --dart-define=BP_ADR012_PHASE=d6-b-signin L` | 0 | PASS | `r6-50-d6-d6-b-signin.txt` |
| `F test integration_test/adr012_device_custody_test.dart -d DRGGAM2872506159 --reporter=expanded --no-uninstall --dart-define=BP_ADR012_PHASE=d6-a-again L` | 0 | PASS | `r6-50-d6-d6-a-again.txt` |


Exact remaining act: Supply production O10 same-principal/scope rebind with NestJS recheck and delivery evidence, or the competent explicit RPO disposition the rule allows. Synthetic A/B isolation and retained A rows alone are not delivery.

#### ADR-012 D7

Closing rule (`docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md:546`):

> Dedicated test phone behind an intercepting proxy whose CA is a user CA (Android) or a full-trust profile (iOS); sign-in, refresh, sync, logout. Fail on Android if any NestJS or Supabase request succeeds through the proxy, or if the TLS failure signs the user out. On iOS the interception is expected and is recorded as the T8 residual. Fail on either platform if a credential reaches a host other than the NestJS or Supabase origin.

Full rule now: not fully runnable with this phone/permissions/required inputs. Permitted subset now: no. Not allowed: needs installing a user CA and an intercepting-proxy ceremony; also has a separate iOS leg.

**Full-rule result: NOT RUN.** No full-rule PASS is inferred from the subset table.

Command: NOT RUN. Exit: none. No device-test output is represented as executed for this rule.

Exact remaining act: Owner approves and installs the interception user CA on a dedicated Android phone and approves the proxy ceremony; also supply an iPhone with an owner-approved full-trust profile. No CA or other app may be installed by this job.

#### ADR-011 device 9

Closing rule (`docs/architecture/ADR/ADR-011-NATIVE-OFFLINE-STORE-ENCRYPTION.md:373`):

> Pull the app container (debug-signed for inspection, then a release build) and show that the three database files have no `SQLite format 3` header and that `sqlite3` cannot read them.

Full rule now: not fully runnable with this phone/permissions/required inputs. Permitted subset now: yes. Debug inspection is package-scoped but needs an installed build; the required release build/install is outside the debug/profile-only allowance.

**Full-rule result: NOT RUN.** No full-rule PASS is inferred from the subset table.

| Command | Actual exit | Scoped result | Raw file |
| --- | --- | --- | --- |
| `python3 docs/evidence/native/device-20261207/r6-store-inspect.py` | 0 | FAIL | `r6-76-debug-store.txt` |
| `python3 -c 'from pathlib import Path; root=Path("apps/flutter/build/r6-store-inspection"); files=[root/"brightpath.sqlite-wal",root/"brightpath.sqlite-shm"]; [(print("CAPTURE_BYTES:",p.name,repr(p.read_bytes()))) for p in files]; assert all(b"No such file or directory" in p.read_bytes() for p in files); print("REJECTED_STORE_CAPTURE: both 66-byte sidecars are cat error messages, not database files; the original inspected=3 claim is invalid.")'` | 0 | PASS | `r6-76a-reject-sidecar-capture.txt` |
| `python3 docs/evidence/native/device-20261207/r6-store-inspect.py` | 1 | FAIL | `r6-76b-debug-store.txt` |
| `python3 docs/evidence/native/device-20261207/r6-store-inspect.py` | 0 | PASS | `r6-76f-debug-store.txt` |

- `r6-76-debug-store`: Rejected capture: exec-out returned cat error text as 66-byte sidecars. Exit 0 did not establish file existence; use the size-checked corrected probe instead.
- `r6-76b-debug-store`: Rejected absence inference: invoking test directly under run-as failed with Permission denied. The final probe invokes the shell builtin and checks stderr plus remote size.

Exact remaining act: Capture main/WAL/SHM while all three exist, without reading keys; separately authorize a signed release artifact/install and the corresponding inspection on a dedicated target. Missing sidecars and debug-only evidence do not close the full rule.

#### ADR-011 device 10

Closing rule (`docs/architecture/ADR/ADR-011-NATIVE-OFFLINE-STORE-ENCRYPTION.md:376`):

> iOS: the three files report `isExcludedFromBackup = true` after open, after a WAL checkpoint and after a restart; an encrypted device backup restored to a second device has no database and no key, and the app takes the key-loss or first-install path.

Full rule now: not fully runnable with this phone/permissions/required inputs. Permitted subset now: no. iOS-only; not runnable on this Android phone.

**Full-rule result: NOT RUN.** No full-rule PASS is inferred from the subset table.

Command: NOT RUN. Exit: none. No device-test output is represented as executed for this rule.

Exact remaining act: Supply two physical iPhones and owner-approved encrypted backup/restore plus backup-exclusion file-attribute observations after open/checkpoint/restart.

#### ADR-011 device 11

Closing rule (`docs/architecture/ADR/ADR-011-NATIVE-OFFLINE-STORE-ENCRYPTION.md:380`):

> Android: `adb backup` and a cloud backup contain neither the database nor the key file; device-to-device transfer (API 31+) does not carry them.

Full rule now: not fully runnable with this phone/permissions/required inputs. Permitted subset now: no. Not allowed now: adb backup requires a phone confirmation; cloud backup/transfer are not authorized, and this phone is API 29 rather than the specified API 31+ transfer tier.

**Full-rule result: NOT RUN.** No full-rule PASS is inferred from the subset table.

Command: NOT RUN. Exit: none. No device-test output is represented as executed for this rule.

Exact remaining act: Owner approves package-only adb backup confirmation and cloud-backup ceremonies, and supplies API-31+ Android hardware plus a second device for actual transfer. No account/backup settings changes are authorized here.

#### ADR-011 device 12

Closing rule (`docs/architecture/ADR/ADR-011-NATIVE-OFFLINE-STORE-ENCRYPTION.md:382`):

> Reboot, then a background sync before first unlock: the open is deferred, nothing is purged; after unlock the sync completes.

Full rule now: not fully runnable with this phone/permissions/required inputs. Permitted subset now: no. Not allowed now: reboot and first-unlock ceremony requires owner interaction beyond USB prompts.

**Full-rule result: NOT RUN.** No full-rule PASS is inferred from the subset table.

Command: NOT RUN. Exit: none. No device-test output is represented as executed for this rule.

Exact remaining act: Owner separately approves a dedicated-phone reboot and first unlock, with background sync observations both before and after unlock. This is beyond USB-debugging prompts.

#### ADR-011 device 13

Closing rule (`docs/architecture/ADR/ADR-011-NATIVE-OFFLINE-STORE-ENCRYPTION.md:384`):

> Screen-lock removal or change on Android: behaviour is the key-loss path with the indeterminate notice, never a crash or a plaintext fallback.

Full rule now: not fully runnable with this phone/permissions/required inputs. Permitted subset now: no. Prohibited on the owner phone under this assignment.

**Full-rule result: NOT RUN.** No full-rule PASS is inferred from the subset table.

Command: NOT RUN. Exit: none. No device-test output is represented as executed for this rule.

Exact remaining act: Owner separately approves screen-lock removal/change on a dedicated phone without personal data; record the indeterminate key-loss notice and no crash/plaintext fallback.

#### ADR-011 device 14

Closing rule (`docs/architecture/ADR/ADR-011-NATIVE-OFFLINE-STORE-ENCRYPTION.md:386`):

> The obtained Keystore security level (StrongBox or TEE) on each test device.

Full rule now: not fully runnable with this phone/permissions/required inputs. Permitted subset now: yes. The D4 app-level probe is allowed after successful generation (now satisfied); properties alone cannot establish the obtained key’s security level.

**Full-rule result: NOT RUN.** No full-rule PASS is inferred from the subset table.

| Command | Actual exit | Scoped result | Raw file |
| --- | --- | --- | --- |
| `F test integration_test/adr012_device_custody_test.dart -d DRGGAM2872506159 --concurrency=1 --reporter=expanded --no-uninstall --dart-define=BP_ADR012_PHASE=d4 --dart-define=BP_ADR012_SDK=29 --dart-define=BP_ADR012_STRONGBOX=0 L` | 0 | PASS | `r6-21-d4.txt` |


Exact remaining act: Supply a physical Android/API tier or separately reviewed probe that actually distinguishes the obtained key as StrongBox or TEE. API 29 currently reports secure_hardware_unspecified; properties do not supply the missing classification.

#### ADR-011 device 15

Closing rule (`docs/architecture/ADR/ADR-011-NATIVE-OFFLINE-STORE-ENCRYPTION.md:388`):

> The performance metrics above, with the plaintext baseline.

Full rule now: not fully runnable with this phone/permissions/required inputs. Permitted subset now: yes. Profile-mode supplementary measurements would be allowed after successful generation (now satisfied); full rule requires release/plaintext-baseline artifacts and profile evidence.

**Full-rule result: NOT RUN.** No full-rule PASS is inferred from the subset table.

| Command | Actual exit | Scoped result | Raw file |
| --- | --- | --- | --- |
| `F build apk --profile --target-platform=android-arm64 L` | 0 | PASS | `r6-80-build-profile.txt` |
| `python3 docs/evidence/native/device-20261207/r6-profile-measure.py` | 1 | FAIL | `r6-84-profile-measurements.txt` |
| `adb -s DRGGAM2872506159 shell am start -W -n school.brightpath.brightpath/.MainActivity` | 0 | NOT RUN | `r6-85-profile-launch-retry.txt` |
| `adb -s DRGGAM2872506159 shell cat /proc/10852/status` | 0 | PASS | `r6-85-profile-status.txt` |
| `adb -s DRGGAM2872506159 shell cat /proc/10852/status` | 0 | PASS | `r6-86-profile-final-status.txt` |
| `adb -s DRGGAM2872506159 shell dumpsys meminfo 10852` | 0 | PASS | `r6-86-profile-final-meminfo.txt` |

- `r6-85-profile-launch-retry`: Activity Manager returned Status ok with LaunchState UNKNOWN (-1), WaitTime 82148 and no TotalTime. This does not establish cold-start/usable-screen timing.

Exact remaining act: Supply approved workflow/thresholds and a same-device plaintext baseline; separately authorize the required release artifact. Measure all seven ADR metrics over at least 10 runs with median/p95, separating StrongBox/TEE where available. Supplementary profile Activity-launch timing is not usable-roster time.

#### Flow attendance_flow_test.dart

Closing rule (`apps/flutter/integration_test/attendance_flow_test.dart:94-149`):

> Attendance and both Grade 5A/Grade 6B class labels render, Today header renders; marked class has Done; empty list remains renderable; tapping Grade 5A reaches attendance-mark-placeholder. The command must exit 0 and all file assertions must pass; this is a harness smoke rule, not a server-backed business-journey closing rule.

Full rule now: permitted with this phone/permissions. Permitted subset now: yes. Allowed on-device smoke harness after successful generation (now satisfied); fake providers/transport do not prove real server effects.

**Full-rule result: FAIL.** No full-rule PASS is inferred from the subset table.

| Command | Actual exit | Scoped result | Raw file |
| --- | --- | --- | --- |
| `F test integration_test/attendance_flow_test.dart -d DRGGAM2872506159 --reporter=expanded --no-uninstall L` | 124 | FAIL | `r6-40-attendance-flow.txt` |


Exact remaining act: Rerun this exact unmodified on-device smoke file in an available build window; the recorded command exceeded the 600-second leg bound before executing tests. Do not infer a root cause from the timeout. Supply a real API-backed journey driver separately.

#### Flow grade_entry_flow_test.dart

Closing rule (`apps/flutter/integration_test/grade_entry_flow_test.dart:94-133`):

> Enter Grades, back icon and Select a class and assessment to begin render; back reaches Grades; direct fake notifier.saveGrades returns true and records exactly one attempt. The command must exit 0 and all file assertions must pass; this is a harness smoke rule, not a server-backed business-journey closing rule.

Full rule now: permitted with this phone/permissions. Permitted subset now: yes. Allowed on-device smoke harness after successful generation (now satisfied); fake providers/transport do not prove real server effects.

**Full-rule result: FAIL.** No full-rule PASS is inferred from the subset table.

| Command | Actual exit | Scoped result | Raw file |
| --- | --- | --- | --- |
| `F test integration_test/grade_entry_flow_test.dart -d DRGGAM2872506159 --reporter=expanded --no-uninstall L` | 124 | FAIL | `r6-41-grade_entry-flow.txt` |


Exact remaining act: Rerun this exact unmodified on-device smoke file in an available build window; the recorded command exceeded the 600-second leg bound before executing tests. Do not infer a root cause from the timeout. Supply a real API-backed journey driver separately.

#### Flow offline_sync_flow_test.dart

Closing rule (`apps/flutter/integration_test/offline_sync_flow_test.dart:94-191`):

> Enqueued operation is pending with expected entity/status; new manager with the same fake storage retains it; allowlisted legacy sync processes both rows and records POST /sync/record/attendance; unallowlisted generic write sends nothing; duplicate entity/type leaves one pending row. The command must exit 0 and all file assertions must pass; this is a harness smoke rule, not a server-backed business-journey closing rule.

Full rule now: permitted with this phone/permissions. Permitted subset now: yes. Allowed on-device smoke harness after successful generation (now satisfied); fake providers/transport do not prove real server effects.

**Full-rule result: FAIL.** No full-rule PASS is inferred from the subset table.

| Command | Actual exit | Scoped result | Raw file |
| --- | --- | --- | --- |
| `F test integration_test/offline_sync_flow_test.dart -d DRGGAM2872506159 --reporter=expanded --no-uninstall L` | 124 | FAIL | `r6-42-offline_sync-flow.txt` |


Exact remaining act: Rerun this exact unmodified on-device smoke file in an available build window; the recorded command exceeded the 600-second leg bound before executing tests. Do not infer a root cause from the timeout. Supply a real API-backed journey driver separately.

#### G5.4

Closing rule (`docs/evidence/preflight-v1-rows-20261130.json:656`):

> Obtain the school attendance policy, then measure the 50-learner portal commit on the device (Q:61) and add the version-history list endpoint proof.

Full rule now: not fully runnable with this phone/permissions/required inputs. Permitted subset now: no. Not fully: portal measurements cannot be replaced by native fake-provider flows; no attended phone taps are allowed.

**Full-rule result: NOT RUN.** No full-rule PASS is inferred from the subset table.

Command: NOT RUN. Exit: none. No device-test output is represented as executed for this rule.

Exact remaining act: Supply the school attendance policy and representative portal workflow, retain version-history endpoint proof, and obtain owner approval for attended real-phone 50-learner portal commit measurements with defined thresholds and network. Native fake smoke tests do not replace the portal rule.

#### G5.6

Closing rule (`docs/evidence/preflight-v1-rows-20261130.json:691`):

> A person runs screen reader (VoiceOver/TalkBack), 200% scaling/reflow, RTL, reduced-motion and keyboard passes on a real device for every enabled screen after the owner enumerates them (G5.1); record per screen.

Full rule now: not fully runnable with this phone/permissions/required inputs. Permitted subset now: no. Not allowed: attended assistive-input passes need interactions/settings beyond USB prompts.

**Full-rule result: NOT RUN.** No full-rule PASS is inferred from the subset table.

Command: NOT RUN. Exit: none. No device-test output is represented as executed for this rule.

Exact remaining act: Owner enumerates enabled screens and approves attended TalkBack, 200% scaling/reflow, RTL, reduced-motion and keyboard/assistive-input ceremonies on real hardware. These taps/settings changes are prohibited in this job.

#### G5.7

Closing rule (`docs/evidence/preflight-v1-rows-20261130.json:707`):

> The owner approves thresholds, then a person runs the critical journeys (sign-in, 50-learner attendance) on the owner Android device and network with `lighthouse` or Chrome tracing and records device/OS/browser/network and the measured values.

Full rule now: not fully runnable with this phone/permissions/required inputs. Permitted subset now: no. Not fully: portal measurements cannot be replaced by native fake-provider flows; no attended phone taps are allowed.

**Full-rule result: NOT RUN.** No full-rule PASS is inferred from the subset table.

Command: NOT RUN. Exit: none. No device-test output is represented as executed for this rule.

Exact remaining act: Owner approves thresholds and attended real sign-in/50-learner portal journeys on representative hardware/adverse network, using Lighthouse or Chrome tracing with device/OS/browser/network/values recorded. Provide a defined adverse-network profile; USB reverse is not an adverse mobile network.

#### Native TLS lab

Closing rule (`apps/flutter/integration_test/native_transport_trust_test.dart:19-55`):

> For invalid-chain, wrong-host and expired-certificate endpoints, the real platform transport rejects each with typed unavailable/tlsUntrusted and mayMarkSynced=false; pinning stays disabled. Missing endpoints are skipped, never a passing TLS matrix.

Full rule now: not fully runnable with this phone/permissions/required inputs. Permitted subset now: yes. Logic subsets would be allowed after successful generation (now satisfied); complete target/lab evidence is not available under the current phone restrictions.

**Full-rule result: NOT RUN.** No full-rule PASS is inferred from the subset table.

| Command | Actual exit | Scoped result | Raw file |
| --- | --- | --- | --- |
| `F test integration_test/native_transport_trust_test.dart -d DRGGAM2872506159 --reporter=expanded --no-uninstall L` | 0 | NOT RUN | `r6-77-native-tls.txt` |

- `r6-77-native-tls`: Logic subset ran; absent lab inputs are existing skipped cases, not a full matrix PASS.

Exact remaining act: Provide three authorized local HTTPS lab endpoints with actual invalid-chain/wrong-host/expired faults, reachable using platform trust without a certificate override. Missing-endpoint skips never pass the TLS matrix.

#### Native target/security matrix

Closing rule (`apps/flutter/integration_test/native_target_artifact_matrix_test.dart:25-74`):

> Biometric results preserve password and grant no server authority; integrity notices grant/deny no access or telemetry permission; actual lab root and wrong-signing/channel observations grant nothing; TLS failure never marks data synced or cache authoritative. Missing lab observations do not prove those cases.

Full rule now: not fully runnable with this phone/permissions/required inputs. Permitted subset now: yes. Logic subsets would be allowed after successful generation (now satisfied); complete target/lab evidence is not available under the current phone restrictions.

**Full-rule result: NOT RUN.** No full-rule PASS is inferred from the subset table.

| Command | Actual exit | Scoped result | Raw file |
| --- | --- | --- | --- |
| `F test integration_test/native_target_artifact_matrix_test.dart -d DRGGAM2872506159 --reporter=expanded --no-uninstall L` | 0 | NOT RUN | `r6-78-native-target.txt` |

- `r6-78-native-target`: Logic subset ran; absent lab inputs are existing skipped cases, not a full matrix PASS.

Exact remaining act: Supply actual separately authorized lab root/store/signing observations; never root this owner phone or invent BP_LAB_* defines. Logic-only assertions do not establish those observations.

### Evidence-quality corrections and limits

Git's staged whitespace check exposed line-end padding emitted by Flutter and
Android tools. The 27 affected text captures declare their normalization:
only trailing horizontal whitespace was removed, without changing commands,
values, messages or exit records. Exact pre-normalization captured bytes
(after credential redaction) are retained as base64 plus SHA-256 in
`r6-output-whitespace-originals.json`; `r6-normalize-outputs.py` produced that
archive before editing the text projections. The final verifier reconstructs
every normalized projection from this archive. No whitespace checker or floor
was disabled or weakened. `r6-96-output-normalization.txt` records the operation.

The first debug-store capture (`r6-76-debug-store.txt`) exited 0 but its two
66-byte “sidecars” were cat error messages, not files. Its `inspected=3` statement
is REJECTED, not reused as proof. `r6-76a-reject-sidecar-capture.txt` retains the
actual error bytes. A first existence-probe correction then failed because
`run-as ... test` could not execute (`r6-76b-debug-store.txt`,
`r6-76c-store-probe-exit.txt`); that probe's absence inference is also rejected.
`r6-76d-store-stat.txt` and `r6-76e-shell-probe.txt` distinguish an existing main
file from the failed probe.

The final corrected probe (`r6-76f-debug-store.txt`) uses the shell builtin,
checks stderr and remote stat size, and verifies captured byte count before
inspection. It inspected one genuine 176128-byte debug database:
`sqlite_header=false`; read-only sqlite3 returned exit 1 with
`file is not a database (26)`. WAL and SHM were absent and NOT INSPECTED, not
passing files. There is no release-build inspection or all-three-files closure.
The retained binary captures stay in ignored `apps/flutter/build/`, never in this
commit; no secure-storage/key file was pulled.

The attempted D1 package-UID-only log filter was unsupported:
`RuntimeError: package-UID filter failed; do not fall back to global logs`
(`r6-31-d1-package-log-scan.txt`, exit 1). No global log fallback was made.
The later profile log uses the observed package PID only. Its local VM-service
authorization path is explicitly redacted in the retained log; other diagnostic
lines are preserved. No server-side revoke or real authenticated business
journey is asserted from synthetic custody output.

Native TLS logic output is `+1 ~3` (one positive, three existing skipped lab
endpoints); native target logic output is `+10 ~2` (ten positive, two existing
skipped lab observations), both exit 0. The wider matrices remain NOT RUN.
No invented endpoint, root/signing signal, test suppression, assertion deletion,
threshold reduction or native-profile enablement was introduced.

### Profile performance and the actual network blocker

The profile APK built successfully (`r6-80-build-profile.txt`, exit 0), was
installed/read back, then reinstalled for the bounded diagnostic retry. Its
SHA-256 (`r6-81-profile-sha256.txt`) is:

    f76a1dbeb5ac967508ad5bbf90a0db4b2679d7c5b2385f9c9cdecbc6d2a8f647

The first measurement helper exited 1: `am start -W` exceeded its 30-second
subcommand timeout (`r6-84-profile-measurements.txt`). It produced no completed
10-run measurement JSON. The alternative start had the task's 600-second bound;
it returned exit 0 with `Status: ok`, `LaunchState: UNKNOWN (-1)`,
`WaitTime: 82148`, and no `TotalTime` (`r6-85-profile-launch-retry.txt`). That is
Activity Manager wait information, NOT a cold-start-to-usable-screen result.
No median/p95, threshold PASS, first sign-in latency or 50-learner mark/submit
latency is invented from it.

Package PID `10852` was read from `pidof school.brightpath.brightpath` before
package-only log/status/memory observations. `r6-profile-observations.json` binds
these partial observations to the actual raw files:

| Requested observation | Current result |
| --- | --- |
| Cold start to usable screen | NOT MEASURED; only the UNKNOWN-state Activity wait above is available |
| First real sign-in to usable screen | NOT RUN; no real authenticated journey was attempted |
| 50-learner mark and submit | NOT RUN; no real API-backed 50-learner commit was performed |
| Our package memory high-water | Observed kernel `VmHWM: 184696 kB` at the final read; earlier `161484 kB`. This is one profile-start process/window, not an authenticated attendance-journey budget |
| PSS | Snapshots `107220` and `124815` kB; not asserted as a PSS high-water mark |

Network setup was USB reverse `tcp:19443` to the local staging backend, NOT an
adverse mobile network; no throttle was applied. Both mapping installations were
read back (`r6-83-reverse-readback.txt`, `r6-85-reverse-readback.txt`). A reverse
mapping did not make the staging hostname resolvable. The actual package log
(`r6-85-profile-logcat.txt`) reports:

    12-08 05:08:04.249 10852 10852 I flutter : Error: SocketException: Failed host lookup: 'bp-staging-b.localhost' (OS Error: No address associated with hostname, errno = 7)

Thus the configured backend path was not proved reachable from this app; TLS
trust, actual provider sign-in and authoritative settlement were not exercised.
The DNS observation is not presented as a diagnosis of the Activity wait, a
certificate failure, or a phone-lock cause. Exact next act: provide an approved
phone-resolvable, platform-trusted local backend origin and a reviewed real
sign-in/50-learner measurement driver. Any dedicated-phone DNS/trust ceremony
needs separate owner approval; this job must not change DNS/security settings,
install a CA or bypass TLS. Native activation/profile decisions stay with the
competent owner.

ADR-011 additionally requires the same-device release/plaintext baseline and all
seven metrics over at least 10 runs with median/p95. UX_SPEC section 9 and
G5.4/G5.7 need approved device/network/workflow thresholds and portal evidence.
Those rules are not replaced by the partial profile memory/Activity observations
or the fake native smoke files.

### Final cleanup and retained verification

Initial package/reverse lists were empty (`r6-02-initial-package.txt`,
`r6-03-initial-reverse.txt`). After the diagnostic retry, the profile package was
force-stopped and uninstalled, and only this job's `tcp:19443` mapping was removed
(`r6-89-t2-force-stop.txt`, `r6-89-t2-uninstall.txt`,
`r6-89-t2-reverse-remove.txt`). Final exact-target readbacks, each exit 0:

- `r6-90-final-device-state-t2.txt`: `device`.
- `r6-91-final-package-t2.txt`: empty BrightPath package list.
- `r6-92-final-reverse-t2.txt`: empty reverse list.

The earlier unsuffixed final-state logs record the first cleanup only and are
not substituted for the post-retry readback. No later leg needs a retained build.
No other device/app/mapping/settings/data restoration is claimed or attempted.

All current outputs/scripts are under `device-20261207/` with `r6-` prefixes.
`r6-commands.jsonl` is the exact command/raw-output/exit index;
`r6-leg-results.json` is the per-rule disposition inventory;
`r6-profile-observations.json` is the partial performance record.
`r6-validate.py` and `r6-95-evidence-validation.txt` validate source rules, raw
command bindings, rejected capture handling, scope and the final cleanup. This
is evidence-consistency validation, not a full Flutter suite, canonical backend
receipt, release/convergence decision or roadmap-row closure. Prior reports and
raw artifacts are retained below unchanged as historical evidence.

`r6-97-final-evidence-validation.txt` additionally checks exact reconstruction
from the pre-normalization archive before the final evidence commit.

## Historical round-5 report (superseded execution narrative)

## Current continuation: round 5

Status: BLOCKED by the CTO's tracked-generation stop condition, not by device
availability or the former Dart snapshot error. Both canonical generators
completed successfully with the pinned SDK. While app generation ran, the
tracked `apps/flutter/pubspec.lock` changed. No build, installation, device
test, backend request or performance measurement followed.

### Source binding and exact stop evidence

Observed HEAD: `c18557b0d612f29086aba26739811227e3410fd9`, branch
`docs/device-android-nokia-20261207`. The initial working tree was clean.
The preceding reports, runner and evidence were read and retained; the
product base is `744c0648c6eae4f773729a9765290713aed15eec`.
The check immediately after SDK generation found no tracked Flutter/SDK/API
diff (`r5-11-sdk-tracked-scope.txt`, exit 0).

The CTO ruling permits canonical generation but says: "if a pinned script
changes a TRACKED file, stop and report that diff (it would mean dev is stale)
instead of committing it." The fresh commands, in dependency order, were:

    (cd packages/dart-sdk && FLUTTER_SUPPRESS_ANALYTICS=true /Users/milto/development/flutter-3.44.2/bin/dart run build_runner build)
    (cd apps/flutter && FLUTTER_SUPPRESS_ANALYTICS=true /Users/milto/development/flutter-3.44.2/bin/dart run build_runner build)

Raw outputs under `device-20261207/`:

    r5-10-generate-sdk.txt: Built with build_runner/aot in 9s; wrote 0 outputs.
    RESULT: r5-10-generate-sdk exit_code=0 timed_out=false
    r5-12-generate-app.txt: Built with build_runner/aot in 81s; wrote 2783 outputs.
    RESULT: r5-12-generate-app exit_code=0 timed_out=false

The SDK's skipped inputs are generator cache results, not skipped device
tests. No snapshot-symbol error occurred in either fresh generation log;
no cache relocation, alternate SDK or hand-edited generated file was needed.

The first comparison during app generation (`r5-06-product-base.txt`) and the
subsequent HEAD comparison (`r5-14-tracked-generator-diff.txt`) both found:

    diff --git a/apps/flutter/pubspec.lock b/apps/flutter/pubspec.lock
    RESULT: r5-14-tracked-generator-diff exit_code=1 timed_out=false

Only these dependency versions and their package checksums changed:

| Package | Tracked version | Generated working-tree version |
| --- | --- | --- |
| intl | 0.20.3 | 0.20.2 |
| matcher | 0.12.20 | 0.12.19 |
| meta | 1.19.0 | 1.18.0 |
| test | 1.31.1 | 1.31.0 |
| test_api | 0.7.12 | 0.7.11 |
| test_core | 0.6.18 | 0.6.17 |
| vector_math | 2.4.4 | 2.2.0 |

`r5-pubspec-lock.diff` preserves the complete diff, including checksums.
The lockfile is left uncommitted for the owning lane; it is not part of this
evidence commit and is not accepted as an authorized dependency update.
No particular dependency-resolution cause or repair is inferred from the diff.

On detecting drift, only recorded generator PID 42380 was targeted for
termination. It had already exited: `r5-13-stop-owned-generator.txt` records
`kill: 42380: No such process`, exit 1. The tracked process runner subsequently
reported the generator's actual exit 0; it was not a timed-out or killed run.
No other PID, process name or parent tree was signalled.

Exact common next act: the owning toolchain/integration lane reviews the
retained lockfile diff, reconciles the tracked dependency lock with the pinned
SDK through an authorized product/toolchain change, and authorizes a fresh
device continuation. Do not bypass this stop rule, hand-edit generated files
or silently carry this uncommitted dependency change into a phone build.

### Fresh device facts

Raw observations: `r5-01-device-facts.txt`, `r5-04-sdk.txt` and
`r5-05-device-state.txt`. Every adb command selected only `DRGGAM2872506159`.

| Fact | Observation in this continuation |
| --- | --- |
| Serial / initial and final state | `DRGGAM2872506159` / `device` |
| Model | `Nokia 6.1 Plus` |
| Android / API | `10` / `29` |
| ABI | `arm64-v8a` |
| RAM | `MemTotal:        5870700 kB` |
| CPU | Eight logical processors (0–7); `Qualcomm Technologies, Inc SDM636` |
| Board platform / hardware | `sdm660` / `qcom`, separately preserved |
| /data capacity / used / available | `52625944` / `6236480` / `46242008` 1K-blocks; `12%` used |
| StrongBox feature-name query | `false` |
| Hardware-keystore feature-name query | `false` |
| Keystore / gatekeeper / StrongBox properties | `ro.hardware.keystore=`, `ro.hardware.gatekeeper=`, `ro.boot.strongbox=` (empty) |
| Obtained key's StrongBox / TEE level | NOT MEASURED; no app-level probe ran |
| Pinned toolchain | `Flutter 3.44.2`; `Tools • Dart 3.12.2 • DevTools 2.57.0` |

The composite facts query exited 1 because its last `pm has-feature` query
returned false. It produced the facts above; this is not a device-not-found
result. Separate serial-state commands exited 0. Properties and feature-name
queries cannot determine the actual obtained key's hardware security level;
neither false feature result establishes software-only custody.

### Current per-leg closing rules, commands and dispositions

For every row below: command NOT RUN; leg exit code none; result NOT RUN.
The complete verbatim ADR and preflight closing rules and the exact flow
assertions remain under the matching `###` headings in the retained round-1
appendix. Those rule texts are reused, not its stale authorization/execution
claims. `r5-leg-results.json` repeats every exact rule, source, permission
boundary, command/null exit code, common blocker and individual remaining act.
ADR/preflight rules are checked against current source by `r5-validate.py`.
Shared prerequisite outputs for all rows are `r5-12-generate-app.txt` and
`r5-14-tracked-generator-diff.txt`, not device-leg execution logs.

No row can run now because of tracked-generation drift. "Permitted" below
means after the owning lane resolves that stop condition, never a waiver of
the complete closing rule. The intended order remains D4, custody, three
flows, D6, D5 subset, then D2 subset; one device leg at a time, at most 600 s.

| Leg / exact-rule heading in retained appendix | Permitted subset and exact additional act needed |
| --- | --- |
| ADR-012 D4 | Real fresh-install `d4` KeyInfo/O4 phase is permitted. Supply a second physical software-only low-end tier for the with-and-without-secure-hardware rule. Report the actual key level, not a fixed probe or property inference. |
| ADR-012 D1 | App-local `d1-login`, process restart, `d1-restart`, `d1-logout` are permitted. Full independent extraction/crash coverage needs a separately authorized dedicated lab target; never run the stock root/global-log scan here. |
| Flow attendance_flow_test.dart | The unmodified class-list/badge/empty-state/placeholder-navigation smoke file is permitted. Supply a real API-backed 50-learner commit driver for journey/performance proof; this file cannot substitute. |
| Flow grade_entry_flow_test.dart | The unmodified render/back/direct-fake-save smoke file is permitted. Supply an actual API-backed save driver for business-journey evidence. |
| Flow offline_sync_flow_test.dart | The unmodified fake-storage/allowlisted-drain/no-generic-send/deduplication smoke file is permitted. Real connectivity and authoritative settlement require separate evidence. |
| ADR-012 D6 | Synthetic `d6-a-offline` → `d6-b-signin` → `d6-a-again` is permitted with phase state retained. Full closure needs production O10/NestJS recheck and delivery, or the competent explicit RPO disposition allowed by the rule. |
| ADR-012 D5 | Only same-UID synthetic `d1-login`/`d5-extract` is permitted. Full closure needs an already-rooted dedicated lab phone under separate authorization and a reviewed live local-provider revoke/one-refresh driver with approved synthetic credential injection. Never root this owner phone. |
| ADR-012 D2 | Process-death/retention and unchanged-key subsets are permitted. Owner separately approves dedicated-device reboot/first-unlock, lock removal/re-add and OS upgrade; supply an app-upgrade pair and O10 delivery/RPO proof. Intentional process death cannot be an exit-0 PASS. |
| ADR-012 D3 | Checkout-built debug/profile uninstall/reinstall subset is permitted. Supply a second Android and owner-approved transfer; iOS encrypted restore needs an iPhone pair and approval. |
| ADR-012 D7 | Not permitted: owner approves and installs the interception CA on a dedicated Android phone and approves the proxy ceremony; supply an iPhone with its full-trust profile too. |
| ADR-011 device 9 | Package-only debug inspection is permitted. Separately authorize release installation/inspection; verify main/WAL/SHM headers and sqlite3 refusal without exposing keys. |
| ADR-011 device 10 | Supply two physical iPhones and owner-approved encrypted backup/restore plus file-attribute observations. |
| ADR-011 device 11 | Owner approves package-only backup confirmation/cloud-backup ceremonies and supplies a second API 31+ Android for real transfer. No account/backup settings changes here. |
| ADR-011 device 12 | Owner separately approves reboot and first unlock on a dedicated phone, with background observations before and after unlock. |
| ADR-011 device 13 | Owner separately approves lock removal/change on a dedicated phone without personal data; verify indeterminate notice and no crash/plaintext fallback. |
| ADR-011 device 14 | Real D4 app-level KeyInfo probe is permitted. Properties/fixed probe values do not satisfy the obtained-key rule. |
| ADR-011 device 15 | Profile-mode supplementary measurements are permitted. Supply approved workflow/thresholds and separately authorize a release/plaintext-baseline pair; all seven same-device metrics need at least 10 runs, median/p95. |
| G5.4 | Supply attendance policy and representative workflow, approve measurement thresholds and an attended portal tracing/Lighthouse run, and add version-history endpoint proof. Native fakes do not replace the portal rule. |
| G5.6 | Owner enumerates enabled screens and approves attended TalkBack, 200% scaling/reflow, RTL, reduced-motion and keyboard/assistive-input ceremonies. These taps/settings changes are not permitted here. |
| G5.7 | Owner approves thresholds and attended sign-in/50-learner journeys on representative hardware/network, with Lighthouse or Chrome tracing and device/OS/browser/network/values recorded. |
| Native TLS lab | Logic subsets are permitted. Supply three authorized local HTTPS endpoints with actual invalid-chain/wrong-host/expired faults and no trust override; missing-endpoint skips are not PASS. |
| Native target/security matrix | Logic subsets are permitted. Supply actual separately authorized rooted-device/store/signing observations; never invent lab defines or root this phone. |

The stock host runner was read, not run. It contains root/global-log, PIN-change
and backup paths outside this task's permissions and invokes bare Flutter.
No assertion, threshold, release profile, ADR status or lifecycle state changed.

### Performance, network and cleanup

Cold start, first sign-in to usable screen, a 50-learner attendance mark/submit
and package memory high-water mark: NOT MEASURED. Debug/profile build and all
phone consumers were NOT RUN after the mandatory stop. No adverse-network
throttle was applied. The authorized future backend path is USB reverse to
`https://bp-staging-b.localhost:19443`, not an adverse mobile network; no mapping
or backend connection was made here. Neither phone DNS nor TLS trust was tested.

No build was installed or retained, and no mapping was added, so no uninstall
or mapping removal was needed. Initial and final package/reverse readbacks
were empty, and final serial state was `device` (all four relevant final/state
commands exited 0; see `r5-05` and `r5-90` through `r5-92`). No later leg needs
a retained build. No phone settings, CA, owner data or unrelated app was changed;
no owner tap was requested. This is package/mapping readback, not an assertion
that unrelated owner data/settings were inspected or restored.

### Retained current outputs and validation

All current artifacts are under `device-20261207/`, prefixed `r5-`:
`00-source`, `01-device-facts`, `02-initial-package`, `03-initial-reverse`,
`04-sdk`, `05-device-state`, `06-product-base`, `10-generate-sdk`,
`11-sdk-tracked-scope`, `12-generate-app`, `13-stop-owned-generator`,
`14-tracked-generator-diff`, `90-final-device-state`, `91-final-package`,
`92-final-reverse`, `93-tracked-status` (each `.txt`).
`r5-commands.jsonl` binds exact commands, cwd, PID, duration and exit status.
`r5-run.py` is the bounded sequential capture helper;
`r5-pubspec-lock.diff` is the retained uncommitted product diff;
`r5-leg-results.json` is the current complete rule/disposition inventory.
`r5-validate.py` and `r5-95-evidence-validation.txt` check evidence consistency,
source rules, scope and the stop condition, not Flutter/device behavior.

The previous device-not-found and generation-exit-250 blockers below are
historical only. No device leg, roadmap row, release gate or performance budget
is claimed closed by this continuation. Stop at the tracked-generation boundary.

## Historical round-4 take-2 report (superseded execution narrative)

## Current continuation: round 4, take 2

Status: BLOCKED at device discovery. The designated adb serial is unavailable:

    adb -s DRGGAM2872506159 get-state
    error: device 'DRGGAM2872506159' not found
    RESULT: r4-t2-02-device-state-retry exit_code=1

The initial facts query, direct retry and final state query all encountered the
same unavailable serial. The reason is not established; this report does not
infer a cable, authorization, phone setting or hardware fault. The owner's
next act is to make this exact phone available over USB as
`DRGGAM2872506159` in `device` state, accepting only a standard USB-debugging
prompt if necessary. No other device was selected or probed.

### Source binding and continuation boundary

Observed HEAD: `00d4c1c4ebffb2ccbd3ff60fa53a3c62873c8127`, branch
`docs/device-android-nokia-20261207`. The initial working tree was clean;
the prior evidence report and interrupted-run runner were read, and the prior
commits and artifacts were preserved. Product base remains
`744c0648c6eae4f773729a9765290713aed15eec`. The fresh scope command found no
tracked Flutter, Dart SDK or OpenAPI diff from that base (exit 0).

The generation authorization in the CTO ruling remains valid. Neither
canonical generator was run in this take: the phone prerequisite failed
first. The previous round's Dart exit 250 is historical evidence, not a
freshly reproduced blocker or proof of the SDK's present health. After device
availability is restored, run the already-authorized SDK-then-app generation
from `docs/audit/VERIFICATION.md:65-70` successfully before any analyze, test
or build consumer, and stop if a generator changes tracked sources. No alternate
SDK, existing ignored output or stale APK has been substituted.

### Device facts: current versus historical

The current facts query returned no device facts. Model, Android/API, RAM,
CPU, free storage, features and keystore properties below are therefore NOT
fresh measurements in this take. The round-4 table is retained as historical
evidence: Nokia 6.1 Plus; Android 10/API 29; `MemTotal: 5870700 kB`;
SDM636 CPU hardware string; `/data` available `46252628` 1K-blocks; StrongBox
feature query false; keystore/gatekeeper/StrongBox properties empty. None of
those historical properties establishes the obtained key's TEE/StrongBox
level. That level remains NOT MEASURED. Fresh pinned-tool output was:

    Flutter 3.44.2 • channel [user-branch] • unknown source
    Tools • Dart 3.12.2 • DevTools 2.57.0

### Current per-leg disposition

For every row: leg command NOT RUN; leg exit code none; result NOT RUN.
No complete leg or permitted subset can run now because the designated serial
is unavailable. The exact closing rules, sources, permission boundaries and
individual remaining acts are retained in `device-20261207/r4-t2-leg-results.json`.
The matching headings in the historical round-1 appendix reproduce those
rules; they are rule references, not current execution evidence. Fresh
unavailable-device output is `r4-t2-01-device-facts.txt` and
`r4-t2-02-device-state-retry.txt`, not a Flutter/device-test log.

All rows share the device-availability and successful canonical-generation
prerequisites above. Additional acts and permitted subsets remain:

| Leg | Permission boundary and exact additional act |
| --- | --- |
| ADR-012 D4 | First permitted phase after prerequisites: real `d4` KeyInfo/O4, with fresh SDK/feature observations. Supply a second physical software-only low-end tier for the with-and-without rule. |
| ADR-012 D1 | App-local `d1-login`, `d1-restart`, `d1-logout` permitted. Independent extraction/crash coverage needs a separately authorized dedicated lab target; no stock root/global-log scan here. |
| Flow attendance_flow_test.dart | Unmodified on-device smoke file permitted, one leg at a time, at most 600 seconds. Its fake/placeholder assertions do not close a real 50-learner server-backed commit. |
| Flow grade_entry_flow_test.dart | Unmodified render/back/direct-fake-save smoke file permitted, bounded as above. Supply a real API-backed save driver for business-journey evidence. |
| Flow offline_sync_flow_test.dart | Unmodified fake-storage/allowlisted-drain smoke file permitted, bounded as above. Supply real connectivity and authoritative settlement evidence separately. |
| ADR-012 D6 | Synthetic `d6-a-offline` → `d6-b-signin` → `d6-a-again` permitted with phase state retained. Full closure needs production O10/NestJS recheck and delivery, or the rule's competent explicit RPO disposition. |
| ADR-012 D5 | Only same-UID synthetic `d1-login`/`d5-extract` subset permitted. Supply an already-rooted dedicated phone under separate authorization and a reviewed live local-provider revoke/one-refresh driver with approved synthetic credential injection; never root this owner phone. |
| ADR-012 D2 | Only process-death/retention and unchanged-key subsets permitted. Separately approve dedicated-device reboot/unlock, lock removal/re-add and OS upgrade; supply an app-upgrade pair and O10 delivery/RPO evidence. Intentional process death is not an exit-0 PASS. |
| ADR-012 D3 | Checkout-built debug/profile uninstall/reinstall subset permitted. Supply a second Android and owner-approved transfer; iOS encrypted restore needs an iPhone pair and approval. |
| ADR-012 D7 | Not permitted: owner approves and installs an interception CA on a dedicated Android phone and approves the proxy ceremony; supply an iPhone with its full-trust profile too. |
| ADR-011 device 9 | Package-only debug inspection permitted after build. Separately authorize release installation/inspection; verify main/WAL/SHM headers and sqlite3 refusal without exposing keys. |
| ADR-011 device 10 | Supply two physical iPhones and owner-approved encrypted backup/restore plus file-attribute observations. |
| ADR-011 device 11 | Owner approves backup confirmation/cloud-backup ceremonies and supplies a second API 31+ Android for actual transfer. No account or backup settings changes here. |
| ADR-011 device 12 | Owner separately approves reboot and first unlock on a dedicated phone, with background observations before and after unlock. |
| ADR-011 device 13 | Owner separately approves lock removal/change on a dedicated phone without personal data; verify indeterminate notice and no crash/plaintext fallback. |
| ADR-011 device 14 | Real D4 app-level KeyInfo probe permitted. Properties or fixed probe values do not satisfy the obtained-key rule. |
| ADR-011 device 15 | Profile-mode supplementary measurements permitted. Supply approved workflow/thresholds and separately authorize a release/plaintext-baseline pair; all seven same-device metrics need at least 10 runs, median/p95. |
| G5.4 | Supply attendance policy and representative workflow, approve measurement thresholds and attended portal tracing/Lighthouse run, and add version-history endpoint proof. Native fakes cannot substitute. |
| G5.6 | Owner enumerates enabled screens and approves attended TalkBack, 200% scaling/reflow, RTL, reduced-motion and keyboard/assistive-input ceremonies. These taps/settings changes are not permitted here. |
| G5.7 | Owner approves thresholds and attended critical sign-in/50-learner journeys on representative hardware/network, with Lighthouse or Chrome tracing and recorded device/OS/browser/network/values. |
| Native TLS lab | Logic subsets permitted after prerequisites. Supply three authorized local HTTPS endpoints with actual invalid-chain/wrong-host/expired faults, without a trust override; missing-endpoint skips are not PASS. |
| Native target/security matrix | Logic subsets permitted after prerequisites. Supply actual separately authorized rooted-device/store/signing observations; no invented BP_LAB_* values or rooting this phone. |

### Performance, network and cleanup

Cold start, first sign-in to usable screen, 50-learner attendance mark/submit
and package memory high-water mark: NOT MEASURED. No build, installation,
app launch, sign-in, backend request, device test or performance consumer ran.
No profile artifact was produced. No adverse-network throttle was applied.
The authorized future USB reverse route to the local backend is not an
adverse mobile network; it was not established or exercised in this take.

No phone mutation or `adb reverse` mapping was made in this take, so there is
no newly installed build/mapping to remove and no later leg needs a retained
build. The final serial-specific readback again exited 1 with the exact
device-not-found error. Current package and mapping state could not be read;
the prior round's empty package/reverse readbacks are historical only. Do not
interpret this as fresh cleanup proof or as inspection/restoration of the
owner's unrelated data/settings. No owner tap or settings change was requested.

### Current raw outputs and validation

All paths below are under `docs/evidence/native/device-20261207/`:

- `r4-t2-00-source.txt`: initial HEAD/branch/status/history, exit 0.
- `r4-t2-01-device-facts.txt`: designated-serial queries unavailable, exit 1.
- `r4-t2-02-device-state-retry.txt`: direct designated-serial retry, exit 1.
- `r4-t2-03-sdk.txt`: pinned Flutter/Dart version, exit 0; not a generator.
- `r4-t2-11-product-scope.txt`: tracked product-scope comparison, exit 0.
- `r4-t2-90-final-device-state.txt`: designated serial still unavailable, exit 1.
- `r4-t2-commands.json`: exact command/cwd/output/exit-code index.
- `r4-t2-leg-results.json`: current complete rule/disposition inventory.
- `r4-t2-validate.py` / `r4-t2-95-evidence-validation.txt`: current evidence
  consistency/source/scope validation, not a Flutter or device-leg PASS.

Stop device execution at the unavailable prerequisite. No roadmap row,
release gate, performance budget or device leg is claimed closed.

## Historical round-4 report (superseded execution narrative)

Status: BLOCKED at the now-authorized canonical SDK generation. No build,
install, on-device test, performance measurement or device-leg PASS is claimed.
The former generation-path authorization blocker is resolved by the CTO ruling
in the job prompt; it is not the current blocker. This remains evidence-only:
no product, generated tracked source, threshold, release profile, ADR status or
lifecycle state is changed.

Source binding: product base `744c0648c6eae4f773729a9765290713aed15eec`;
observed HEAD `ef62a9afbd7b842efc0a5d99f43826f7a5bb8cbf` on the existing
`docs/device-android-nokia-20261207` branch. The latter is the retained round-1
evidence commit, not a newer product implementation. Fresh source and tracked
generation-scope checks are retained in `device-20261207/r4-00-source.txt` and
`device-20261207/r4-11-generation-scope.txt`.

### Executed prerequisite and exact blocker

From `packages/dart-sdk/`, the exact first prerequisite from
`docs/audit/VERIFICATION.md:65-70`, using the pinned SDK, was executed:

    FLUTTER_SUPPRESS_ANALYTICS=true /Users/milto/development/flutter-3.44.2/bin/dart run build_runner build

Raw output: `device-20261207/r4-10-generate-sdk.txt`:

    ../../runtime/bin/snapshot_utils.cc: 269: error: Failed to resolve symbol 'kDartIsolateSnapshotData'
    RESULT: r4-10-generate-sdk exit_code=250

This is a host Dart runtime/generation failure, not a failing phone test. Its
root cause was not established. The required dependency-ordered generation did
not succeed, so the app generator and all Flutter build/test consumers were
NOT RUN. Existing ignored output was not accepted as freshness proof. No
generated file was hand-edited, no conflicting-output deletion flag was used,
and no alternate SDK or stale APK was substituted. The tracked Flutter/SDK
scope check showed no diff. Repairing the shared pinned SDK installation is
outside this job's write scope; the owner/toolchain lane must make that exact
SDK/runtime usable and rerun both canonical generators successfully before a
new device continuation. This report does not assert a specific SDK repair.

The interrupted run's partial work was read and preserved. Its three generator
attempts (`r2-10-generate-sdk.txt`, `r2-12-generate-sdk-asserts.txt`,
`r2-13-generate-sdk-source.txt`) also record exit 250 with the same symbol
error. They are historical command output, not tests run or passes obtained
in round 4. No further workaround was attempted after the fresh exact command
reproduced the blocker. `r2-run.py` is retained provenance, not an executed
round-4 runner or permission to bypass canonical generation.

### Fresh device facts

Command strings and output are in `device-20261207/r4-01-device-facts.txt`;
the SDK version check is in `device-20261207/r4-03-sdk.txt`.

| Fact | Current observation |
| --- | --- |
| Serial / adb state | `DRGGAM2872506159` / `device` |
| Model | `Nokia 6.1 Plus` |
| Android / API | `10` / `29` |
| ABI | `arm64-v8a` |
| RAM | `MemTotal:        5870700 kB` |
| CPU | Eight logical processors (0 through 7); `Qualcomm Technologies, Inc SDM636` |
| Board / hardware properties | `sdm660` / `qcom`; preserved independently of the CPU string |
| /data capacity / used / available | `52625944` / `6225860` / `46252628` 1K-blocks; `12%` used |
| StrongBox advertised feature | `STRONGBOX_FEATURE=false` |
| Hardware-keystore feature-name query | `HARDWARE_KEYSTORE_FEATURE=false`; not a per-key KeyInfo result |
| Keystore / gatekeeper / StrongBox properties | `ro.hardware.keystore=`, `ro.hardware.gatekeeper=`, `ro.boot.strongbox=` (empty) |
| Obtained key's StrongBox / TEE level | NOT MEASURED; the app-level probe could not run |
| Pinned SDK | `Flutter 3.44.2`; `Tools • Dart 3.12.2 • DevTools 2.57.0` |

Properties and feature-name queries do not establish the actual storage key's
security level. No root probe or security-setting change was made. In
particular, the missing feature names are not evidence of software-only
custody, and a historical `secure_hardware_unspecified` is not a fresh result.

### Current per-leg disposition

The verbatim ADR closing rules and the exact current harness assertions in the
round-1 appendix below remain the rule reference for each matching heading;
those rules were re-read against the current source. The appendix's round-1
authorization statements, device observations and execution narrative are
historical only, superseded by this continuation. The current machine-readable
inventory is `device-20261207/r4-leg-results.json`, not `leg-results.json`.
It repeats every closing rule, source, current permission boundary and exact
remaining act without requiring interpretation of the historical appendix.

For EVERY row below: actual leg command = NOT RUN; leg exit code = none;
result = NOT RUN. Shared prerequisite raw output =
`device-20261207/r4-10-generate-sdk.txt`, exit 250. This is not a leg test log.
No row can execute now with that prerequisite unsatisfied. "Permitted subset"
means permitted after successful canonical generation, not permission to waive
any complete closing rule. The common next act for each such subset is for
the owner/toolchain lane to restore a working pinned SDK/runtime and obtain
successful SDK-then-app generation; that is already authorized, not a new
request to expand generation-path scope.

| Leg / rule reference | Permitted subset and exact additional act still needed |
| --- | --- |
| ADR-012 D4 | First in the requested order: fresh real `d4` KeyInfo/O4 phase, with observed API 29 and StrongBox feature 0. Then supply a second physical software-only low-end tier to cover the with-and-without rule; no fixed probe or emulator substitution. |
| ADR-012 D1 | App-local `d1-login`, `d1-restart`, `d1-logout` with package-only observations, preserving required phase state. Full independent extraction/crash coverage needs a separately authorized dedicated lab target; do not invoke the stock root/global-log scan on this phone. |
| Flow attendance_flow_test.dart | Run the unmodified file with the pinned Flutter path and this serial, one leg at a time, bounded to 600 seconds. It asserts class-list/badge/empty-state/placeholder navigation using fakes, not a 50-learner server-backed commit. |
| Flow grade_entry_flow_test.dart | Same execution boundary; assert the unmodified render/back/direct-fake-save assertions. A real API-backed save journey remains a separate prerequisite to performance/business claims. |
| Flow offline_sync_flow_test.dart | Same execution boundary; assert the unmodified fake-storage queue/allowlisted-drain/no-generic-send/deduplication assertions. This does not prove real connectivity or authoritative settlement. |
| ADR-012 D6 | Synthetic `d6-a-offline` → `d6-b-signin` → `d6-a-again`, preserving phase data. Full closure additionally needs production O10 rebind/NestJS recheck and delivery evidence, or the competent explicit RPO disposition allowed by the rule; retained A rows alone are insufficient. |
| ADR-012 D5 | Only same-UID synthetic `d1-login` then `d5-extract` is permitted. Full rule needs an already-rooted dedicated lab phone (never root this phone), plus a reviewed live local-provider revoke/one-refresh driver and approved synthetic credential injection. The existing runner explicitly leaves server-side revoke NOT RUN. |
| ADR-012 D2 | Only process-death/retention and unchanged-key subsets (`d2-rotate-kill`, `d2-after-kill`, `d2-verify`) are permitted. The intentional kill is not an exit-0 PASS. Locked-before-unlock/reboot, lock removal/re-add and OS upgrade require separate owner approval on a dedicated target; supply an app-upgrade pair and O10 delivery/RPO evidence. |
| ADR-012 D3 | Fresh-build uninstall/reinstall subset is permitted. Real Android transfer needs a second phone and owner-approved transfer; the iOS encrypted-backup leg needs an iPhone pair. No backup/transfer/reset of this phone is authorized. |
| ADR-012 D7 | NOT permitted: owner must approve and install the interception CA and approve the proxy ceremony on a dedicated Android test phone; an iPhone with its full-trust profile is also needed. No CA, other app or trust override may be installed here. |
| ADR-011 device 9 | Package-only debug database inspection is permitted after generation/build. Full closure also needs separately authorized release-build installation/inspection; check main/WAL/SHM headers and `sqlite3` refusal without exposing key values. |
| ADR-011 device 10 | iOS-only: supply two physical iPhones and separately approve encrypted backup/restore plus file-attribute observations. |
| ADR-011 device 11 | NOT permitted: owner must approve backup confirmation/cloud-backup ceremonies and supply a second API 31+ Android for real transfer; this API 29 phone cannot prove that transfer tier. |
| ADR-011 device 12 | NOT permitted: owner must separately approve reboot and first unlock, with pre-/post-unlock background observations on a dedicated phone. |
| ADR-011 device 13 | NOT permitted: owner must separately approve screen-lock removal/change on a dedicated device without personal data; verify the indeterminate key-loss notice and no crash/plaintext fallback. |
| ADR-011 device 14 | Real D4 app-level KeyInfo probe is permitted after generation/build. Report the actual obtained key level; properties or a fixed probe do not close it. |
| ADR-011 device 15 | Supplementary profile-mode measurements are permitted after generation/build. Full rule also needs a release/plaintext-baseline pair, approved workflow/thresholds and all seven same-device metrics over at least 10 runs with median/p95, separating StrongBox/TEE where available. |
| G5.4 | Owner supplies the attendance policy and representative workflow, approves the device/network/start-end/percentile/data/error/memory/battery threshold set and an attended portal Chrome-tracing/Lighthouse run. Add version-history endpoint proof. Native fake flows cannot replace the specified portal measurement. |
| G5.6 | NOT permitted: owner enumerates enabled screens and approves attended TalkBack, 200% scaling/reflow, RTL, reduced-motion and keyboard/assistive-input ceremonies. No settings changes or attended taps are allowed here. |
| G5.7 | Owner approves thresholds and attended critical sign-in/50-learner journeys on the representative device/network, with Lighthouse or Chrome tracing and device/OS/browser/network/values recorded. Neither native fakes nor USB reverse establishes adverse mobile-network performance. |
| Native TLS lab | Unmodified logic subsets are permitted after generation; full matrix needs three authorized local HTTPS endpoints with actual invalid-chain/wrong-host/expired faults reachable without a trust override. Missing-endpoint skips are not PASS. |
| Native target/security matrix | Logic subsets are permitted after generation; full matrix needs actual separately authorized rooted-device/store/signing observations. Never root this owner phone or invent BP_LAB_* observations. |

The stock `adr012_device_tier.sh` was not run: it uses bare Flutter and includes
root/global-log, PIN-change and backup paths outside this job's permission.
Safe subsets would instead use the pinned full-path Flutter with
`-d DRGGAM2872506159`, one at a time and bounded to 600 seconds, stopping only
the recorded job-owned PID if necessary. No on-device leg reached that stage.

### Performance and network: current result

| Requested observation | Result and missing act |
| --- | --- |
| Profile cold start | NOT MEASURED: successful generation and a checkout-built profile APK are required, then repeated defined cold-start-to-interactive observations. `am start -W` alone is not usable-screen time. |
| First sign-in to usable screen | NOT MEASURED: requires the build, authorized synthetic live sign-in, a platform-trusted local route and a defined usable-screen endpoint/trace. No real sign-in was attempted. |
| 50-learner attendance mark and submit | NOT MEASURED: requires the build, approved policy and real 50-learner journey with durable NestJS receipt, not the fake placeholder route. G5.4 remains a separate portal obligation. |
| Package memory high-water mark | NOT MEASURED: requires profile installation and package-PID-only sampling throughout the defined journey. No idle PSS value is substituted for a high-water mark. |

No backend request or reverse mapping was made. The authorized future route,
`adb -s DRGGAM2872506159 reverse tcp:19443 tcp:19443` to
`https://bp-staging-b.localhost:19443`, would be USB reverse to a local backend,
NOT an adverse mobile network. No throttle was applied. Phone DNS/TLS trust
was not exercised; neither successful trust nor a CA failure is asserted.
No credential was obtained or printed. A platform-trusted route must be
provided without bypassing TLS; installing a user CA is not authorized here.

`UX_SPEC.md:235-252` requires approved representative profile thresholds, not
inherited numeric defaults. ADR-011:283-303 requires the release/plaintext
baseline, at least 10 runs, median/p95 for database open, first interactive
roster, attendance author-through-commit, pull rows/s, database size, CPU/battery
and peak memory. Its 15% and 300 ms values are proposals, not approved floors.
The sources read do not provide an approved numeric throttle to apply here.

### Cleanup, evidence and handoff

Fresh initial package/reverse observations were empty. Nothing was installed,
launched, uninstalled or mapped, so there was no new build or mapping to remove
and no later leg depends on a retained build. Fresh final readbacks show the
phone in `device` state, no BrightPath package and no reverse mappings:

- `device-20261207/r4-90-final-device-state.txt` — `device`, exit 0.
- `device-20261207/r4-91-final-package.txt` — empty package list, exit 0.
- `device-20261207/r4-92-final-reverse.txt` — empty reverse list, exit 0.

No phone lock/account/backup/developer/security setting was changed, and no
owner tap was requested. This is scoped read-only discovery and verification,
not a claim to have inspected or restored unrelated owner data/settings.

Current raw command outputs: `r4-00-source.txt`, `r4-01-device-facts.txt`,
`r4-03-sdk.txt`, `r4-10-generate-sdk.txt`, `r4-11-generation-scope.txt` and the
three final-state logs above, all under `device-20261207/`.
`r4-commands.json` retains exact commands, working directories, outputs and
exit codes. `r4-leg-results.json` is the current per-leg inventory.
`r4-validate.py` / `r4-95-evidence-validation.txt` validate evidence consistency
and scope only; that is not a Flutter/device test or roadmap closure.
The untracked `r2-*` artifacts from the interrupted run are preserved intact.
The round-1 artifacts and appendix below remain historical; no old PASS is
carried forward. Stop device execution at the reproduced prerequisite error;
the next act belongs to the pinned-toolchain owner.

## Historical round-1 report (superseded execution narrative)

The remainder records the prior round exactly. Only its closing rules are
reused by the current inventory. Its generation authorization blocker is now
resolved, and its execution statements are not statements about round 4.

Status: BLOCKED before generation/build/install; no device leg PASS is claimed.
This is an evidence-only report for roadmap items 35, 16 and 49. It changes no
product, acceptance criterion, release profile, ADR status or lifecycle state.

## Source binding and primary blocker

Checkout: `744c0648c6eae4f773729a9765290713aed15eec`, current branch
`docs/device-android-nokia-20261207`. `00-baseline.txt` records the initial clean
tracked state. The job permits writes only to `docs/evidence/**` and
`apps/flutter/**`.

`docs/audit/VERIFICATION.md:65-70` requires, before any local Flutter analyze,
test, coverage or build consumer:

> `(cd packages/dart-sdk && dart run build_runner build) && (cd apps/flutter && dart run build_runner build)`.
> Generation must succeed before the consumer starts; an existing ignored file is
> not evidence that it matches the current source. Do not suppress conflicting
> outputs with `--delete-conflicting-outputs`.

The first generator writes under `packages/dart-sdk/**`, outside the authorized
paths. The app Drift output is missing. The read-only readiness diagnostic in
`03-generation-prerequisites.txt` exited 2 and printed:

    GENERATED_SOURCE packages/dart-sdk/lib/src/serializers.g.dart present=true
    GENERATED_SOURCE apps/flutter/lib/core/database/app_database.g.dart present=false
    AUTHORIZATION_BLOCKER: required packages/dart-sdk generation is outside allowed docs/evidence/** and apps/flutter/** paths.
    BUILD_AND_DEVICE_TESTS: NOT RUN; generation prerequisite not satisfied.

This is an explicit authorization/preflight diagnostic, not a Flutter compiler
error or a failed on-device test. No generator or build was invoked. Existing
SDK output was not treated as freshness evidence. No alternate/stale APK was
installed. To unblock, authorize canonical ignored-source generation under
`packages/dart-sdk/**` (including its build cache), or provide a new authorized
job with that prerequisite already freshly run and bound to the exact checkout.
Do not hand-edit generated code or bypass the prerequisite.

## Device facts (fresh observations, not historical results)

Raw evidence: `device-20261207/01-device-facts.txt` and
`device-20261207/04-device-final-state.txt`; every adb invocation names only
`DRGGAM2872506159`.

| Fact | Observed value |
| --- | --- |
| adb state, initial and final | `device` |
| Model | `Nokia 6.1 Plus` |
| Android / API | `10` / `29` |
| ABI | `arm64-v8a` |
| RAM | `MemTotal:        5870700 kB` |
| Logical CPUs | `8` |
| CPU hardware string | `Qualcomm Technologies, Inc SDM636` |
| Board platform / hardware property | `sdm660` / `qcom` (preserved as reported; not normalized to the CPU string) |
| /data capacity / used / available | `52625944` / `6257816` / `46220672` 1K-blocks, `12%` used |
| StrongBox advertised feature | `strongbox_keystore=false` |
| Hardware-keystore feature-name query | `hardware_keystore=false`; not a per-key security-level determination |
| Keystore / gatekeeper / StrongBox properties queried | `ro.hardware.keystore=`, `ro.hardware.gatekeeper=`, `ro.boot.strongbox=` (empty) |
| Other observed boot properties | `ro.boot.verifiedbootstate=orange`, `ro.boot.flash.locked=0`; no root inference or root probe |

Properties/features do not establish whether the actual storage key is TEE- or
StrongBox-backed. No per-key KeyInfo observation was obtained. In particular,
`secure_hardware_unspecified` in older reports is not a fresh result, and API
29's pre-31 probe cannot itself distinguish StrongBox from TEE
(`native_key_hardware.dart:16-18`). D4 remains NOT RUN.

Pinned tool check (`02-sdk.txt`, exit 0):

    Flutter 3.44.2 • channel [user-branch] • unknown source
    Tools • Dart 3.12.2 • DevTools 2.57.0

Only the exact full-path pinned Flutter version check ran; no other Flutter
command ran. No secret file, credential store or `.env` was read.

## Per-leg closing rules and execution disposition

Each item below records the source rule, permitted subset, command and result.
`command: NOT RUN` means no app/test command was executed, not a skipped test or
an exit-0 result. The common raw prerequisite output is
`device-20261207/03-generation-prerequisites.txt` (diagnostic exit 2).
`device-20261207/leg-results.json` is the machine-readable counterpart.
Device-tier rule text is quoted verbatim; flow rules describe the exact current
assertions, not an invented production journey. Rows are not closed by having
an exit-0 smoke harness alone.

### ADR-012 D1

Closing rule (docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md:540):

> After login, refresh, restart, background sync, process kill and logout, dump Keychain/Keystore, preferences, the Drift file, logcat/oslog and a crash report. Fail on any JWT-shaped string, a refresh token in a second place, or anything left after logout. One exemption only: the exact non-authorizing placeholder of section 3 (`refreshOnlyAccessPlaceholder`: header `alg: none`, payload `exp: 0`, empty signature) inside the designated entry. The same placeholder anywhere else, or any other JWT-shaped string in that entry, still fails (`NATIVE-SESSION-AC-001`, `BP-NATIVE-PROVIDER-CUSTODY-AC-001`, FR-022/023).

Can run now within limits: Allowed app-local custody phases after generation authorization; full independent/root and crash-report coverage is not available within these limits.

Command: NOT RUN. Exit code: none. Result: NOT RUN.
Raw output: `device-20261207/03-generation-prerequisites.txt` (shared blocker, not a test log).

Exact act still needed: Permit canonical ignored-source regeneration under packages/dart-sdk/**. Then run d1-login, d1-restart and d1-logout on this phone without the stock host_scan (which reads global logs and probes root). Supply an authorized dedicated lab device for independent extraction/crash evidence; never collect other apps’ logs.

### ADR-012 D2

Closing rule (docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md:541):

> Locked-device background sync, screen-lock removal and re-add, OS upgrade, app upgrade, kill between rotate and persist. Fail on plaintext fallback, crash loop, authenticated continuation without a valid key, deletion of queued intents, or (with O10) a queued intent not delivered after the same principal signs in again. Without O10, an undeliverable intent fails unless the profile's RPO counts it.

Can run now within limits: Only process-death/retention and unchanged-key verification subsets would be allowed after generation authorization. Locked-device, lock-change and OS-upgrade closing coverage cannot be completed now.

Command: NOT RUN. Exit code: none. Result: NOT RUN.
Raw output: `device-20261207/03-generation-prerequisites.txt` (shared blocker, not a test log).

Exact act still needed: Permit SDK generation; run d2-rotate-kill, d2-after-kill and d2-verify without lock changes. Separately authorize a dedicated-device reboot/unlock/background ceremony, lock removal/re-add and OS upgrade, and supply a representative app-upgrade pair. Complete O10 delivery with NestJS recheck (or a competent RPO disposition), not just retained rows.

### ADR-012 D3

Closing rule (docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md:542):

> iOS encrypted backup restored to a new device, Android device transfer, uninstall and reinstall. Fail if a session or database key survives or an earlier principal resumes.

Can run now within limits: A fresh-build uninstall/reinstall subset is allowed after generation authorization; backup/transfer needs additional hardware and owner acts.

Command: NOT RUN. Exit code: none. Result: NOT RUN.
Raw output: `device-20261207/03-generation-prerequisites.txt` (shared blocker, not a test log).

Exact act still needed: Permit SDK generation; run package-only fresh install/reinstall. Owner supplies a second Android device and explicitly approves the real transfer ceremony; an iPhone pair is needed for the iOS encrypted-backup leg. Do not reset, transfer or back up this owner phone now.

### ADR-012 D4

Closing rule (docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md:543):

> Low-end Android with and without secure hardware. Fail if a software-only device persists a refresh token against the owner decision. Report StrongBox or TEE.

Can run now within limits: The real per-key KeyInfo/O4 phase is allowed after generation authorization. A single hardware tier cannot close the with-and-without-secure-hardware rule.

Command: NOT RUN. Exit code: none. Result: NOT RUN.
Raw output: `device-20261207/03-generation-prerequisites.txt` (shared blocker, not a test log).

Exact act still needed: Permit SDK generation, then run phase d4 with BP_ADR012_SDK=29 and BP_ADR012_STRONGBOX=0 after confirming a fresh BrightPath install. Supply a second representative physical software-only Android tier for the other half; do not substitute fixed probe defines or an emulator.

### ADR-012 D5

Closing rule (docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md:544):

> Rooted device: show the refresh token is extractable, then revoke server-side. Fail if the token still works after one refresh attempt.

Can run now within limits: Same-UID synthetic extraction is an allowed subset after generation authorization. Full rooted-device extraction is prohibited; the existing runner has no live revoke-then-refresh leg.

Command: NOT RUN. Exit code: none. Result: NOT RUN.
Raw output: `device-20261207/03-generation-prerequisites.txt` (shared blocker, not a test log).

Exact act still needed: Permit SDK generation; run d1-login then d5-extract without root. Supply an already-rooted dedicated lab phone under separate authorization (never root this phone), and a reviewed local-provider server-side-revoke/one-refresh driver with approved synthetic credential injection. A fake provider rejection is not this proof.

### ADR-012 D6

Closing rule (docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md:545):

> User A offline with queued work; user B signs in. Fail if B sees or sends anything of A's, if A's work is deleted, or (with O10) if A's work is not delivered after A signs in again with the same scope. Without O10, fail unless the profile's RPO counts A's undeliverable work.

Can run now within limits: The synthetic A→B→A retention/isolation phases are allowed after generation authorization; they do not prove the complete O10 delivery rule.

Command: NOT RUN. Exit code: none. Result: NOT RUN.
Raw output: `device-20261207/03-generation-prerequisites.txt` (shared blocker, not a test log).

Exact act still needed: Permit SDK generation, then run d6-a-offline, d6-b-signin and d6-a-again one at a time while preserving phase state. The owning implementation lane must supply production O10 rebind/NestJS recheck and delivery proof; alternatively obtain the competent explicit RPO disposition the rule allows. Do not call isolation-only output full D6 PASS.

### ADR-012 D7

Closing rule (docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md:546):

> Dedicated test phone behind an intercepting proxy whose CA is a user CA (Android) or a full-trust profile (iOS); sign-in, refresh, sync, logout. Fail on Android if any NestJS or Supabase request succeeds through the proxy, or if the TLS failure signs the user out. On iOS the interception is expected and is recorded as the T8 residual. Fail on either platform if a credential reaches a host other than the NestJS or Supabase origin.

Can run now within limits: Not allowed: needs installing a user CA and an intercepting-proxy ceremony; also has a separate iOS leg.

Command: NOT RUN. Exit code: none. Result: NOT RUN.
Raw output: `device-20261207/03-generation-prerequisites.txt` (shared blocker, not a test log).

Exact act still needed: Owner authorizes and installs the interception CA on a dedicated Android test phone, approves the proxy ceremony, and supplies an iPhone with the full-trust profile for its residual-risk leg. No CA or other app is installed on this phone by this job.

### ADR-011 device 9

Closing rule (docs/architecture/ADR/ADR-011-NATIVE-OFFLINE-STORE-ENCRYPTION.md:373):

> Pull the app container (debug-signed for inspection, then a release build) and show that the three database files have no `SQLite format 3` header and that `sqlite3` cannot read them.

Can run now within limits: Debug inspection is package-scoped but needs generation and an installed build; the required release build/install is outside the debug/profile-only allowance.

Command: NOT RUN. Exit code: none. Result: NOT RUN.
Raw output: `device-20261207/03-generation-prerequisites.txt` (shared blocker, not a test log).

Exact act still needed: Permit SDK generation and package-only debug container inspection without exposing key values. Separately authorize a signed release artifact/install on a dedicated lab target; check main/WAL/SHM headers and sqlite3 refusal for both artifacts.

### ADR-011 device 10

Closing rule (docs/architecture/ADR/ADR-011-NATIVE-OFFLINE-STORE-ENCRYPTION.md:376):

> iOS: the three files report `isExcludedFromBackup = true` after open, after a WAL checkpoint and after a restart; an encrypted device backup restored to a second device has no database and no key, and the app takes the key-loss or first-install path.

Can run now within limits: iOS-only; not runnable on this Android phone.

Command: NOT RUN. Exit code: none. Result: NOT RUN.
Raw output: `device-20261207/03-generation-prerequisites.txt` (shared blocker, not a test log).

Exact act still needed: Supply two physical iOS devices and separately authorize the encrypted-backup/restore ceremony and file-attribute observations.

### ADR-011 device 11

Closing rule (docs/architecture/ADR/ADR-011-NATIVE-OFFLINE-STORE-ENCRYPTION.md:380):

> Android: `adb backup` and a cloud backup contain neither the database nor the key file; device-to-device transfer (API 31+) does not carry them.

Can run now within limits: Not allowed now: adb backup requires a phone confirmation; cloud backup/transfer are not authorized, and this phone is API 29 rather than the specified API 31+ transfer tier.

Command: NOT RUN. Exit code: none. Result: NOT RUN.
Raw output: `device-20261207/03-generation-prerequisites.txt` (shared blocker, not a test log).

Exact act still needed: Owner explicitly approves the package-only backup confirmation/cloud-backup ceremony and supplies a second API 31+ Android for real device transfer. Keep account and backup settings unchanged under this job.

### ADR-011 device 12

Closing rule (docs/architecture/ADR/ADR-011-NATIVE-OFFLINE-STORE-ENCRYPTION.md:382):

> Reboot, then a background sync before first unlock: the open is deferred, nothing is purged; after unlock the sync completes.

Can run now within limits: Not allowed now: reboot and first-unlock ceremony requires owner interaction beyond USB prompts.

Command: NOT RUN. Exit code: none. Result: NOT RUN.
Raw output: `device-20261207/03-generation-prerequisites.txt` (shared blocker, not a test log).

Exact act still needed: Owner explicitly approves reboot and first unlock on a dedicated phone, then permits pre-unlock and post-unlock background-sync observations. Permit SDK generation first.

### ADR-011 device 13

Closing rule (docs/architecture/ADR/ADR-011-NATIVE-OFFLINE-STORE-ENCRYPTION.md:384):

> Screen-lock removal or change on Android: behaviour is the key-loss path with the indeterminate notice, never a crash or a plaintext fallback.

Can run now within limits: Prohibited on the owner phone under this assignment.

Command: NOT RUN. Exit code: none. Result: NOT RUN.
Raw output: `device-20261207/03-generation-prerequisites.txt` (shared blocker, not a test log).

Exact act still needed: Owner separately authorizes screen-lock removal/change on a dedicated device without personal data; verify persistent indeterminate notice and no crash/plaintext fallback. Historical lock-change permission is not carried into this job.

### ADR-011 device 14

Closing rule (docs/architecture/ADR/ADR-011-NATIVE-OFFLINE-STORE-ENCRYPTION.md:386):

> The obtained Keystore security level (StrongBox or TEE) on each test device.

Can run now within limits: The D4 app-level probe is allowed after generation authorization; properties alone cannot establish the obtained key’s security level.

Command: NOT RUN. Exit code: none. Result: NOT RUN.
Raw output: `device-20261207/03-generation-prerequisites.txt` (shared blocker, not a test log).

Exact act still needed: Permit SDK generation and run the real D4 KeyInfo phase. Properties/pm feature names and FixedKeyHardwareProbe are not substitutes.

### ADR-011 device 15

Closing rule (docs/architecture/ADR/ADR-011-NATIVE-OFFLINE-STORE-ENCRYPTION.md:388):

> The performance metrics above, with the plaintext baseline.

Can run now within limits: Profile-mode supplementary measurements would be allowed after generation authorization; full rule requires release/plaintext-baseline artifacts and profile evidence.

Command: NOT RUN. Exit code: none. Result: NOT RUN.
Raw output: `device-20261207/03-generation-prerequisites.txt` (shared blocker, not a test log).

Exact act still needed: Permit SDK generation; supply an approved synthetic 50-learner workflow and plaintext baseline. Separately authorize the required release artifact, freeze the competent thresholds, and record all seven metrics over at least 10 runs, median/p95, on the same device; measure StrongBox/TEE separately where available.

### Flow attendance_flow_test.dart

Closing rule (apps/flutter/integration_test/attendance_flow_test.dart:94-149):

> Attendance and both Grade 5A/Grade 6B class labels render, Today header renders; marked class has Done; empty list remains renderable; tapping Grade 5A reaches attendance-mark-placeholder. The command must exit 0 and all file assertions must pass; this is a harness smoke rule, not a server-backed business-journey closing rule.

Can run now within limits: Allowed on-device smoke harness after generation authorization; fake providers/transport do not prove real server effects.

Command: NOT RUN. Exit code: none. Result: NOT RUN.
Raw output: `device-20261207/03-generation-prerequisites.txt` (shared blocker, not a test log).

Exact act still needed: Permit SDK generation, then run this file with the pinned Flutter path and -d DRGGAM2872506159, one at a time, capped at 600 seconds. Do not patch assertions or equate these fakes with real sign-in, 50-learner attendance or authoritative sync.

### Flow grade_entry_flow_test.dart

Closing rule (apps/flutter/integration_test/grade_entry_flow_test.dart:94-133):

> Enter Grades, back icon and Select a class and assessment to begin render; back reaches Grades; direct fake notifier.saveGrades returns true and records exactly one attempt. The command must exit 0 and all file assertions must pass; this is a harness smoke rule, not a server-backed business-journey closing rule.

Can run now within limits: Allowed on-device smoke harness after generation authorization; fake providers/transport do not prove real server effects.

Command: NOT RUN. Exit code: none. Result: NOT RUN.
Raw output: `device-20261207/03-generation-prerequisites.txt` (shared blocker, not a test log).

Exact act still needed: Permit SDK generation, then run this file with the pinned Flutter path and -d DRGGAM2872506159, one at a time, capped at 600 seconds. Do not patch assertions or equate these fakes with real sign-in, 50-learner attendance or authoritative sync.

### Flow offline_sync_flow_test.dart

Closing rule (apps/flutter/integration_test/offline_sync_flow_test.dart:94-191):

> Enqueued operation is pending with expected entity/status; new manager with the same fake storage retains it; allowlisted legacy sync processes both rows and records POST /sync/record/attendance; unallowlisted generic write sends nothing; duplicate entity/type leaves one pending row. The command must exit 0 and all file assertions must pass; this is a harness smoke rule, not a server-backed business-journey closing rule.

Can run now within limits: Allowed on-device smoke harness after generation authorization; fake providers/transport do not prove real server effects.

Command: NOT RUN. Exit code: none. Result: NOT RUN.
Raw output: `device-20261207/03-generation-prerequisites.txt` (shared blocker, not a test log).

Exact act still needed: Permit SDK generation, then run this file with the pinned Flutter path and -d DRGGAM2872506159, one at a time, capped at 600 seconds. Do not patch assertions or equate these fakes with real sign-in, 50-learner attendance or authoritative sync.

### G5.4

Closing rule (docs/evidence/preflight-v1-rows-20261130.json:656):

> Obtain the school attendance policy, then measure the 50-learner portal commit on the device (Q:61) and add the version-history list endpoint proof.

Can run now within limits: Not fully: portal measurements cannot be replaced by native fake-provider flows; no attended phone taps are allowed.

Command: NOT RUN. Exit code: none. Result: NOT RUN.
Raw output: `device-20261207/03-generation-prerequisites.txt` (shared blocker, not a test log).

Exact act still needed: Supply the approved attendance policy and current representative workflow; owner approves the device/network/start-end/percentile/data/error/memory/battery threshold set and an attended portal Chrome tracing or Lighthouse run. Keep native and portal evidence separate. Native supplementary performance first needs SDK generation authorization.

### G5.6

Closing rule (docs/evidence/preflight-v1-rows-20261130.json:691):

> A person runs screen reader (VoiceOver/TalkBack), 200% scaling/reflow, RTL, reduced-motion and keyboard passes on a real device for every enabled screen after the owner enumerates them (G5.1); record per screen.

Can run now within limits: Not allowed: attended assistive-input passes need interactions/settings beyond USB prompts.

Command: NOT RUN. Exit code: none. Result: NOT RUN.
Raw output: `device-20261207/03-generation-prerequisites.txt` (shared blocker, not a test log).

Exact act still needed: Owner enumerates enabled screens and approves attended TalkBack, 200% scaling/reflow, RTL, reduced-motion and keyboard/assistive-input ceremonies on real hardware.

### G5.7

Closing rule (docs/evidence/preflight-v1-rows-20261130.json:707):

> The owner approves thresholds, then a person runs the critical journeys (sign-in, 50-learner attendance) on the owner Android device and network with `lighthouse` or Chrome tracing and records device/OS/browser/network and the measured values.

Can run now within limits: Not fully: portal measurements cannot be replaced by native fake-provider flows; no attended phone taps are allowed.

Command: NOT RUN. Exit code: none. Result: NOT RUN.
Raw output: `device-20261207/03-generation-prerequisites.txt` (shared blocker, not a test log).

Exact act still needed: Supply the approved attendance policy and current representative workflow; owner approves the device/network/start-end/percentile/data/error/memory/battery threshold set and an attended portal Chrome tracing or Lighthouse run. Keep native and portal evidence separate. Native supplementary performance first needs SDK generation authorization.

### Native TLS lab

Closing rule (apps/flutter/integration_test/native_transport_trust_test.dart:19-55):

> For invalid-chain, wrong-host and expired-certificate endpoints, the real platform transport rejects each with typed unavailable/tlsUntrusted and mayMarkSynced=false; pinning stays disabled. Missing endpoints are skipped, never a passing TLS matrix.

Can run now within limits: Logic subsets would be allowed after generation authorization; complete target/lab evidence is not available under the current phone restrictions.

Command: NOT RUN. Exit code: none. Result: NOT RUN.
Raw output: `device-20261207/03-generation-prerequisites.txt` (shared blocker, not a test log).

Exact act still needed: Permit SDK generation and provide three authorized local lab HTTPS endpoints with their actual certificate faults reachable from the phone without a trust override. Do not invent defines or call absent-endpoint skips PASS.

### Native target/security matrix

Closing rule (apps/flutter/integration_test/native_target_artifact_matrix_test.dart:25-74):

> Biometric results preserve password and grant no server authority; integrity notices grant/deny no access or telemetry permission; actual lab root and wrong-signing/channel observations grant nothing; TLS failure never marks data synced or cache authoritative. Missing lab observations do not prove those cases.

Can run now within limits: Logic subsets would be allowed after generation authorization; complete target/lab evidence is not available under the current phone restrictions.

Command: NOT RUN. Exit code: none. Result: NOT RUN.
Raw output: `device-20261207/03-generation-prerequisites.txt` (shared blocker, not a test log).

Exact act still needed: Permit SDK generation and supply actual separately authorized rooted-device/store/signing lab observations. Do not root this phone or manufacture BP_LAB_* values.

## Harness boundaries and safe rerun order

The existing host runner is not safe to execute wholesale on this owner phone:
`adr012_device_tier.sh:57-60` probes root, `:70-73` reads global logcat/dropbox,
`:119-128` can change PIN settings, and `:135-143` requests a backup. Its Flutter
call at `:37` uses bare `flutter`, not the authorized full path. No invocation of
that script was made. Historical permission in
`nokia61plus-device-locks-20261130.md` does not override today's no-lock-change
instruction. No old pass is carried forward.

After the generation authorization is resolved, run the permitted subsets in
the requested order: fresh D4; safe app-local custody phases; attendance,
grade-entry and offline-sync smoke files; fresh D6 A→B→A; fresh D5 same-UID
subset; safe D2 process-death/unchanged-key subset. Preserve app data only
between phases that explicitly depend on it. Every Flutter invocation must use
`FLUTTER_SUPPRESS_ANALYTICS=true /Users/milto/development/flutter-3.44.2/bin/flutter`
and device `-d DRGGAM2872506159`. Bound each leg to 600 seconds, record the
started PID, and stop only that recorded job-owned PID if it hangs. Do not run
legs concurrently. Use local-only API/Auth build defines to avoid the app's
hosted defaults; inject any real synthetic credentials without printing them.
No commands in this paragraph were executed in this session.

The three named flow files use fakes. Attendance navigates to a placeholder,
grade entry directly calls a fake notifier, and offline sync records a legacy
route through an allowlist. None proves first real sign-in, 50 learners marked
and committed to NestJS, actual connectivity recovery, or production O10.
`intent_providers.dart:76-79` currently returns `IntentGenerationRebind.denied`.
The custody harness D6 asserts retained A rows, not successful O10 delivery;
D5 uses synthetic same-UID reads and the stock runner explicitly leaves the
server-side revoke leg NOT RUN (`adr012_device_tier.sh:171`). These are source
observations, not runtime results obtained here.

## Performance and network

| Requested measurement | Result | Missing act |
| --- | --- | --- |
| Profile cold start | NOT MEASURED | Resolve generation authorization; build/install the checkout profile APK; bind start/end and collect repeated cold starts. `am start -W` alone is not usable-screen time. |
| First sign-in to usable screen | NOT MEASURED | Supply an authorized live synthetic ceremony, platform-trusted local HTTPS route, and usable-screen endpoint/trace. No credentials were obtained and no sign-in attempted. |
| 50-learner attendance mark and submit | NOT MEASURED | Supply approved policy and real 50-learner journey; measure durable NestJS receipt, not the fake attendance route. G5.4's portal requirement needs separate portal evidence. |
| Our package memory high-water mark | NOT MEASURED | Install/start the new profile build and sample only its PID throughout the defined journey; an idle/post-test PSS sample is not a high-water mark. |

No backend request or `adb reverse` mutation was made. The allowed future route
is USB reverse to `https://bp-staging-b.localhost:19443` using
`adb -s DRGGAM2872506159 reverse tcp:19443 tcp:19443`; that would be a local
USB-reverse network, not an adverse mobile-network result. No throttle was
applied and no phone network/security setting changed. Hostname resolution
and platform trust from the phone were not tested; a port mapping alone would
not establish either. No CA failure is asserted without a request. Provide a
platform-trusted route without a certificate override; installing a user CA
alone is not proof the system-only Android app will trust it.

`UX_SPEC.md:235-252` rejects inherited numeric defaults and requires the exact
production-mode artifact to meet approved representative-profile thresholds.
The read source does not define a numeric throttle that can simply be applied
here. ADR-011 separately requires the same-device release/plaintext baseline,
at least 10 runs and median/p95 for database open, first interactive roster,
attendance author-through-commit, pull rows/s, database size, CPU/battery and
peak memory. Its 15%/300 ms numbers are explicitly proposals, not approved
floors. No threshold was changed and no performance budget PASS is claimed.

## Cleanup and retained outputs

Initial `pm list packages school.brightpath.brightpath` was empty and initial
`adb reverse --list` was empty (`01-device-facts.txt`). Nothing was installed,
started or uninstalled; no mapping was added, so no removal was needed.
`04-device-final-state.txt` reads back an empty BrightPath package block, empty
reverse list and final `device` state. No later leg depends on a retained build.
No lock, account, backup, developer or security setting was changed; no tap was
requested. This was read-only device discovery, not a phone-restoration claim
based on unobserved settings.

Raw command outputs, including exact command strings and exit codes:

- `device-20261207/00-baseline.txt` — branch/commit/initial status and path checks.
- `device-20261207/01-device-facts.txt` — model, OS, CPU/RAM/storage, properties, features, initial package and reverse state.
- `device-20261207/02-sdk.txt` — pinned Flutter/Dart version check.
- `device-20261207/03-generation-prerequisites.txt` — readiness diagnostic and explicit authorization blocker; exit 2 is not a device failure.
- `device-20261207/04-device-final-state.txt` — final package/reverse/device readback and feature-name queries.
- `device-20261207/commands.json` — index of those retained command outputs.
- `device-20261207/leg-results.json` — all leg dispositions and exact remaining acts.
- `device-20261207/05-evidence-validation.txt` — source-rule/report/JSON consistency assertions: 22 leg records, all NOT RUN, and 5 retained command headers/exit codes checked. This is document validation, not a device-test pass.
- `device-20261207/06-diff-check.txt` — local diff/status inspection; no product checks claimed.

No product build, test pass, release approval, adverse-network measurement or
roadmap closure is claimed. The next decision is permission for the mandatory
SDK generation prerequisite; stop before device execution until resolved.
