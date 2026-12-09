# Flutter lockfile repair — 2026-12-07, round 3

## Authority and scope

The round-3 CTO decision, continued by worker job `20261207-211849-codex-gate-deps-flutter-849-r3-c2`, supersedes the original dependency-update task: verify the already committed lockfile repair; do not attempt any #849 update or the generator migration. The accepted prior-round disposition is that #849's non-major changes cannot be resolved independently while retaining the app's Freezed 3 / analyzer 12 graph or the pinned Flutter SDK. That resolution finding is an owner-provided input here, not a solver experiment repeated in this round.

This evidence concerns local dependency reproducibility, generation, analysis and tests only. It does not establish CI-wide conformance, code convergence, native release readiness, a signed store build or production status. No GitHub issue/PR state is changed by this work.

## Bound inputs

- Repository: `/Users/milto/Projects/BrightPath-runtime/work/w-deps-flutter-849-1207`.
- Current branch: `chore/batch64-flutter-deps-20261207` (retained as explicitly assigned).
- Tested repair commit: `3dcd6ed27716adfee52cf67e246c5e3c79750f0c`.
- Baseline `origin/dev`: `d95aae0fe8b99130b51a79e6cb9e3adb2c2005b8`.
- Fetched #849 head: `0846a123bcc86732890131fe0a4b283cb0d2a9f0`, from `git fetch origin dependabot/pub/apps/flutter/dev/multi-ce7ec0663e`.
- Repaired app lock Git blob: `2945fdccf2a471fe3261d62d858d4e3c56b1ec74`; baseline app lock blob: `50f50d8101b50cd3562ca1d77250783e0a0ff30c`.
- Unchanged tracked mobile SDK lock Git blob: `d50d9d4422c29aef5515d921e1272cb0571e8468`.
- `packages/dart-sdk/pubspec.lock` is an existing ignored local library lock, not a committed dependency update. It is enforced during verification, and copied unchanged into the baseline to hold that package's test/generator environment constant.

Every Flutter/Dart invocation uses `/Users/milto/development/flutter-3.44.2/bin/flutter` or `/Users/milto/development/flutter-3.44.2/bin/dart` with `FLUTTER_SUPPRESS_ANALYTICS=true`. Tool output:

```text
Flutter 3.44.2 • channel [user-branch] • unknown source
Tools • Dart 3.12.2 • DevTools 2.57.0
Dart SDK version: 3.12.2 (stable) (Tue Jun 9 01:11:39 2026 -0700) on "macos_arm64"
```

The interrupted predecessor's raw logs remain at `/Users/milto/.hermes/cache/scratch/flutter-lockfile-repair-r3.GB5WHA/`. Continuation verification is independently rerun into `/Users/milto/.hermes/cache/scratch/flutter-lockfile-repair-r3-c2.miMR4O/`. These are local scratch logs, not permanent CI receipts. The command results quoted below are retained in this document and the worker's audited tool log. Historical attempt details are explicitly distinguished from the continuation's completed commands.

## Repair already committed before this round

`git diff origin/dev...3dcd6ed277 -- apps/flutter/pubspec.lock` contains only these seven tool-resolved corrections and their package hashes. No `pubspec.yaml` constraint or SDK pin changes.

| Package | origin/dev lock | Repaired lock | Relationship |
| --- | --- | --- | --- |
| intl | 0.20.3 | 0.20.2 | Direct runtime |
| matcher | 0.12.20 | 0.12.19 | Transitive |
| meta | 1.19.0 | 1.18.0 | Transitive |
| test | 1.31.1 | 1.31.0 | Direct development |
| test_api | 0.7.12 | 0.7.11 | Transitive |
| test_core | 0.6.18 | 0.6.17 | Transitive |
| vector_math | 2.4.4 | 2.2.0 | Transitive |

`git diff --exit-code origin/dev HEAD -- apps/flutter/pubspec.yaml packages/dart-sdk` returned:

```text
RESULT manifest and Dart SDK tracked diff against origin/dev exit=0
```

## Generation and lock enforcement

Canonical local generation from `docs/audit/VERIFICATION.md:65-70`, in dependency order, without suppressing conflicting outputs:

```sh
(cd packages/dart-sdk && FLUTTER_SUPPRESS_ANALYTICS=true /Users/milto/development/flutter-3.44.2/bin/dart run build_runner build)
(cd apps/flutter && FLUTTER_SUPPRESS_ANALYTICS=true /Users/milto/development/flutter-3.44.2/bin/dart run build_runner build)
```

The predecessor's first SDK generator invocation hit the documented stale build-cache condition:

```text
../../runtime/bin/snapshot_utils.cc: 269: error: Failed to resolve symbol 'kDartIsolateSnapshotData'
RESULT head SDK generation exit=250
```

Per the assigned recovery rule, only `packages/dart-sdk/.dart_tool/build` was moved to a fresh scratch directory outside the repository, `/var/folders/s6/3_bslrcn07bbyv1133s8kfkw0000gn/T/flutter-sdk-build-cache-r3.Ys7OY6/build`. One retry rebuilt the SDK successfully:

```text
  Built with build_runner/aot in 41s; wrote 10384 outputs.
```

That predecessor retry's `tee` used an environment variable not retained from the failed shell, so its logging wrapper returned 1 (`tee: .../head-sdk-generation-retry.log: No such file or directory`). The generator itself completed; a subsequent correctly logged incremental invocation independently confirmed exit 0. This logging failure is not counted as a passing command.

```text
  Built with build_runner/aot in 1s; wrote 0 outputs.
RESULT head SDK generation exit=0
  Built with build_runner/aot in 36s; wrote 2783 outputs.
RESULT head app generation exit=0
```

After generation, run `FLUTTER_SUPPRESS_ANALYTICS=true /Users/milto/development/flutter-3.44.2/bin/flutter pub get --enforce-lockfile` separately from each package directory. The predecessor's results were:

```text
RESULT head packages/dart-sdk enforce-lockfile exit=0
RESULT head packages/dart-sdk/mobile enforce-lockfile exit=0
RESULT head apps/flutter enforce-lockfile exit=0
```

The continuation independently reran both canonical generation commands in order and all three lock-enforcement commands before its analysis/tests:

```text
  Built with build_runner/aot in 3s; wrote 0 outputs.
RESULT c2 head SDK generation exit=0
  Built with build_runner/aot in 2s; wrote 0 outputs.
RESULT c2 head app generation exit=0
RESULT c2 packages/dart-sdk enforce-lockfile exit=0
RESULT c2 packages/dart-sdk/mobile enforce-lockfile exit=0
RESULT c2 apps/flutter enforce-lockfile exit=0
```

The command also reports an already retracted `build_daemon 4.1.3` in the unchanged mobile SDK lock. This round neither changes that lock nor treats a successful pub resolution as an absence-of-advisories claim. The app retains analyzer 12.1.0 / Freezed 3.2.6-dev.1. The separate SDK packages already have independent analyzer graphs (the mobile tracked lock has analyzer 13.3.0; the ignored legacy library lock has analyzer 14.5.0); neither SDK graph is an app generator migration.

## Clean origin/dev comparison

A fresh continuation worktree was created under the allowed ignored app build directory, at `apps/flutter/build/lockfile-repair-c2-baseline.kuUQfc/origin-dev`, using `git worktree add --detach ... origin/dev`. Its initial tracked state was independently verified clean at the exact baseline SHA above. The predecessor's worktree at `apps/flutter/build/lockfile-repair-baseline.2tMtAZ/origin-dev` is retained, but is not substituted for this fresh comparison.

Before any baseline setup, the same pinned `flutter pub get --enforce-lockfile` from its `apps/flutter` directory reproduced the defect:

```text
Would change 7 dependencies.
Unable to satisfy `pubspec.yaml` using `pubspec.lock`.
Failed to update packages.
RESULT c2 fresh origin/dev baseline tracked state clean
RESULT c2 dev-original-enforce exit=65 expected=65
RESULT c2 failed enforcement preserved original baseline lock
```

For analysis/test comparison, an impossible enforced dependency graph cannot be executed. The baseline's original lock was saved intact; ordinary pinned `flutter pub get` (not `pub upgrade`) resolved its unchanged manifest. The resulting lock is byte-identical to the repaired app lock, with only the same seven corrections, not a #849 upgrade:

```text
RESULT c2 dev-app-compatible-get exit=0 expected=0
RESULT c2 baseline tool-resolved app lock matches repair byte-for-byte
```

Both baseline SDK packages also passed pinned lock enforcement. Canonical SDK generation then succeeded. The combined foreground setup reached its 600-second tool limit during app generation; that incomplete invocation is not a generation pass. After confirming no Dart/build_runner process from it remained, the app generation was rerun as a tracked background process and completed before baseline analysis or SDK tests started:

```text
RESULT c2 dev-packages-dart-sdk-enforce exit=0 expected=0
RESULT c2 dev-packages-dart-sdk-mobile-enforce exit=0 expected=0
RESULT c2 dev-sdk-generation exit=0 expected=0
  Built with build_runner/aot in 313s; wrote 10384 outputs.
  Built with build_runner/aot in 74s; wrote 2783 outputs.
RESULT c2 dev-app-generation-complete exit=0
RESULT c2 dev-app-analyze exit=0
No issues found! (ran in 29.6s)
RESULT c2 baseline app and SDK tracked source unchanged
```

The repaired checkout and baseline each have **0 analyzer issues; therefore 0 new issues**. Comparisons hold compatible dependencies constant and compare unchanged origin/dev application source; they cannot claim that origin/dev's impossible original lock is executable. The baseline's only tracked working-tree change is the seven-package tool-resolved app lock. The original lock is retained unchanged in the continuation scratch log directory as `dev-app-pubspec.lock.original`; no lockfile was manually edited or restored with hand-written contents.

## Analysis and test results

Continuation, repaired checkout: `FLUTTER_SUPPRESS_ANALYTICS=true /Users/milto/development/flutter-3.44.2/bin/flutter analyze` in `apps/flutter`:

```text
No issues found! (ran in 9.6s)
RESULT c2 head analyze exit=0
```

The predecessor had interrupted test attempts and then a completed 4,764-pass app run. None substitutes for the continuation's independent complete run below. The continuation used a tracked background process (no foreground timeout), explicit absolute log paths and bounded concurrency 2:

```sh
cd apps/flutter
FLUTTER_SUPPRESS_ANALYTICS=true /Users/milto/development/flutter-3.44.2/bin/flutter test --concurrency=2 --reporter=expanded --file-reporter=json:/Users/milto/.hermes/cache/scratch/flutter-lockfile-repair-r3-c2.miMR4O/head-app-tests.jsonl
```

```text
06:41 +4764: All tests passed!
RESULT c2 head app full tests exit=0
RESULT head-app-tests: passed=4764 failed=0 skipped=0 errors=0 success=True
DONE {"success":true,"time":404173,"type":"done"}
```

The JSON reporter independently contains 4,764 successful, non-hidden, non-skipped `testDone` events, zero skipped events, zero failure/error results and zero error events. Thus the completed app suite is **4,764 passed / 0 failed / 0 skipped**, above the unchanged gate `[40]` floor of 2,916. No failed app test requires a baseline rerun.

### Dart SDK: completed, not green; all nine failures reproduced on origin/dev

The legacy SDK is a pure Dart package. Its package tests use the pinned `dart test`, as in gate `[27]`, rather than inventing a Flutter dependency for that library. Run from `packages/dart-sdk`:

```sh
FLUTTER_SUPPRESS_ANALYTICS=true /Users/milto/development/flutter-3.44.2/bin/dart test --concurrency=2 --reporter=expanded --file-reporter=json:/Users/milto/.hermes/cache/scratch/flutter-lockfile-repair-r3-c2.miMR4O/head-sdk-tests.jsonl
```

```text
07:10 +2012 -9: Some tests failed.
RESULT c2 head SDK full tests exit=1
RESULT head-sdk-tests: passed=2012 failed=9 skipped=0 errors=9 success=False
DONE {"success":false,"time":436124,"type":"done"}
```

The exact result is **2,012 passed / 9 failed-to-load files / 0 skipped**. The nine error events correspond to those same nine loader failures, not nine additional failed test cases. No passing full-SDK-suite claim is made.

After successful canonical generation in the fresh baseline, run the same nine files from its `packages/dart-sdk` directory:

```sh
FLUTTER_SUPPRESS_ANALYTICS=true /Users/milto/development/flutter-3.44.2/bin/dart test --concurrency=2 --reporter=expanded --file-reporter=json:/Users/milto/.hermes/cache/scratch/flutter-lockfile-repair-r3-c2.miMR4O/dev-sdk-failures.jsonl test/allocate_bed_dto_test.dart test/borrow_book_dto_test.dart test/create_event_dto_test.dart test/create_leave_request_dto_test.dart test/notification_controller_notify_grade_release200_response_test.dart test/register_for_event_dto_test.dart test/reject_exeat_dto_test.dart test/update_event_dto_test.dart test/waive_fine_dto_test.dart
```

```text
RESULT c2 origin/dev matching SDK tests exit=1
RESULT dev-sdk-failures: passed=0 failed=9 skipped=0 errors=9 success=False
DONE {"success":false,"time":21553,"type":"done"}
RESULT c2 SDK load-failure comparison: same_failed_files=9 identical_error_messages=9 introduced_failures=0
RESULT c2 analyzer comparison: origin/dev=0 repaired=0 new=0
RESULT c2 head and baseline all three package locks byte-identical
```

Each row failed on both source versions with byte-identical compiler error messages: `Error: Method not found: '<type>Builder'.` and `Error: Undefined name '<type>'.` They are **pre-existing**, not introduced by this app lock repair:

| SDK file (under `test/`) | Missing type (and its Builder) | Classification |
| --- | --- | --- |
| allocate_bed_dto_test.dart | AllocateBedDto | Pre-existing |
| borrow_book_dto_test.dart | BorrowBookDto | Pre-existing |
| create_event_dto_test.dart | CreateEventDto | Pre-existing |
| create_leave_request_dto_test.dart | CreateLeaveRequestDto | Pre-existing |
| notification_controller_notify_grade_release200_response_test.dart | NotificationControllerNotifyGradeRelease200Response | Pre-existing |
| register_for_event_dto_test.dart | RegisterForEventDto | Pre-existing |
| reject_exeat_dto_test.dart | RejectExeatDto | Pre-existing |
| update_event_dto_test.dart | UpdateEventDto | Pre-existing |
| waive_fine_dto_test.dart | WaiveFineDto | Pre-existing |

For example, both runs emit exactly:

```text
test/allocate_bed_dto_test.dart:6:20: Error: Method not found: 'AllocateBedDtoBuilder'.
test/allocate_bed_dto_test.dart:9:9: Error: Undefined name 'AllocateBedDto'.
```

The assertion-bearing canonical contract-routing suite was also run separately in the repaired SDK with `FLUTTER_SUPPRESS_ANALYTICS=true /Users/milto/development/flutter-3.44.2/bin/dart test test/generated_contract_routing_test.dart --concurrency=2 --reporter=expanded`:

```text
00:14 +7: All tests passed!
RESULT c2 SDK contract routing exit=0
```

Those seven passes are already included in the full SDK count, not added to it. The full suite's numerical successes do not establish coverage, and the focused routing pass does not erase its nine load failures. Repairing those existing SDK tests is separate work; this verification does not hand-edit generated sources or suppress any failure.

### Counting and source binding

Counts come from complete JSON reporter streams with exactly one final `done` event. Count successful non-hidden/non-skipped `testDone` events as passes; count non-success `testDone` events, including hidden loader failures, as failures. Check error events separately to avoid dropping compilation failures. SDK failure classification compares the full failed-loader-name-to-error-message maps, not just matching totals. The analyzer comparison reads both completed logs and computes the issue-count difference. Local counting/comparison helpers are retained under the ignored `apps/flutter/build/lockfile-repair-*.py` paths; the pinned test commands above regenerate the underlying evidence.

Final tracked-source checks leave the repaired application lock unchanged from `3dcd6ed277`, leave the SDK and app manifests/SDK pin unchanged from origin/dev, and leave no generated tracked diff. Completion here is **local verification of the lock repair with disclosed pre-existing SDK findings**, not an all-green SDK battery, code convergence or release approval.

After all tests, serial pinned `flutter pub get --enforce-lockfile` was repeated in all three package directories, followed by unchanged-source checks:

```text
RESULT c2 final apps/flutter enforce-lockfile exit=0
RESULT c2 final packages/dart-sdk enforce-lockfile exit=0
RESULT c2 final packages/dart-sdk/mobile enforce-lockfile exit=0
RESULT c2 final lock enforcement: passed=3 failed=0
RESULT c2 final tracked app/SDK changes since repair=0; manifest and SDK pin changes since dev=0
```

## Dart/pub supply-chain section applicability

The supply-chain section of `scripts/ci-local-gates.sh`, gates `[75]` through `[81]` (lines 2456-2625), declares web/pnpm/backend SBOM, provenance, container and IaC checks. Inspection of the entire section found no Dart/pub-specific command:

```text
RESULT supply-chain gates [75]-[81]: Dart/pub-specific command lines=0
```

Therefore no Dart/pub command from that supply-chain section exists to run. The package enforcement, generation, analysis and tests above are the applicable Dart checks requested for this bounded task, not a claim that the entire local CI mirror or any vulnerability scan passed. Full OpenAPI regeneration/freshness, store builds and unrelated backend/web gates are not claimed.

## Deferred #849 updates

These are #849's direct manifest changes; every one remains deferred. The old `test` manifest constraint is `^1.31.0`, whereas origin/dev had locked 1.31.1 and this repair locks 1.31.0.

| Package | Manifest from | #849 to | Change | Use | Disposition |
| --- | --- | --- | --- | --- | --- |
| flutter_riverpod | ^3.3.2 | ^3.5.0 | Minor | Runtime | Coupled Riverpod/generator graph; accepted Freezed 3 / analyzer 12 blocker |
| riverpod_annotation | ^4.0.3 | ^4.0.8 | Patch | Runtime | Same coupled Riverpod/generator graph |
| drift | ^2.34.3 | ^2.35.4 | Minor | Runtime | Coupled Drift generator/analyzer migration |
| drift_dev | ^2.34.0 | ^2.35.3 | Minor | Development | Coupled Drift generator/analyzer migration |
| test | ^1.31.0 | ^1.32.0 | Minor | Development | Pinned Flutter 3.44.2 test graph; stays deferred |
| freezed | ^3.2.6-dev.1 | ^4.0.1 | Major | Development | Major generator migration not authorized |
| riverpod_generator | ^4.0.4 | ^4.0.10 | Patch | Development | Coupled Riverpod/analyzer migration |

The PR's other major lock changes are `analyzer 12.1.0 -> 13.3.0` and `_fe_analyzer_shared 99.0.0 -> 103.0.0`, both transitive generator dependencies. They also stay out. To take these majors, first authorize a coordinated generator migration, prove builder API compatibility across Freezed, Drift, Riverpod and JSON serialization, regenerate without manual generated edits, inspect all generated differences, enforce all relevant locks and pass analysis/tests including persistence and serialization regressions. A successful Dependabot grouped lock is not proof of compatibility with this pinned SDK.

The other #849 lock changes are deferred with their owning graphs, not cherry-picked: `clock 1.1.2 -> 1.1.3`, `dart_style 3.1.8 -> 3.1.14`, `riverpod 3.3.2 -> 3.5.0`, `riverpod_analyzer_utils 1.0.0-dev.10 -> 1.0.0`, `sqlparser 0.44.5 -> 0.45.1`, `stack_trace 1.12.1 -> 1.12.2`, `test_api 0.7.12 -> 0.7.14`, `test_core 0.6.18 -> 0.6.20`; additions `cupertino_ui 1.1.7`, `listen 1.0.1`, `material_ui 1.12.0`, `yaml_edit 2.2.4`; removals `code_builder 4.11.1`, `mockito 5.6.4`. These are all transitive in the PR lock. The table and list derive from complete Git blobs, not a truncated lockfile display.

## Exact proposed closing text for #849

Closing #849 without merging. Per the accepted dependency-resolution triage, flutter_riverpod 3.5.0, riverpod_annotation 4.0.8, drift 2.35.4, drift_dev 2.35.3 and riverpod_generator 4.0.10 cannot be taken independently while retaining the app's Freezed 3 / analyzer 12 generator graph. test 1.32.0 and its test_api/test_core updates are deferred by the pinned Flutter 3.44.2 test graph. Freezed 4.0.1, analyzer 13.3.0 and _fe_analyzer_shared 103.0.0 are major upgrades requiring a separately authorized coordinated generator migration. No #849 update was applied; the separate lockfile repair only restores compatibility with the existing pinned SDK. SDK-pinned packages stay deferred, and generator migration is a later task.

## Later generator-migration task scope (not authorized here)

Authorize and solve a coordinated Freezed 4 / analyzer 13 app generator graph with compatible Drift runtime/development and Riverpod runtime/annotation/generator versions, reviewing JSON serialization/build tooling and their transitive closure as needed. Use pinned generation only, review the complete generated diff, preserve wire types and offline database/SQLCipher behavior, and prove lock enforcement in all affected packages, clean analysis, complete app and SDK tests with failure comparisons, and applicable canonical generated-contract freshness checks. Do not silently change Flutter 3.44.2 or unpin SDK-bound test/intl/matcher/meta/vector_math packages; an SDK change requires its own explicit authorization and compatibility evidence.
