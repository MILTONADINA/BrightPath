# Flutter store loss, release define and attendance chooser — bounded evidence

Base: 63fd42fbbc838dca07fa69c922eed210e3ab95d2, feature/flutter-custody-chooser-20261221.
Scope: native implementation only; no release admission, catalogue change, generated contract change, migration or hosted service. BP-OFFLINE-REPAIR-001 stays disabled and is not implemented here.

## Confirmed gaps before implementation

- Key loss: apps/flutter/lib/core/database/local_store_key.dart:142-151 throws for absent key with existing files; apps/flutter/lib/core/database/app_database.dart:141-164 refuses missing/rejected keys. apps/flutter/lib/core/database/local_store_errors.dart:25-29 explicitly says the notice/purge/resync half is not implemented. apps/flutter/lib/main.dart:36-47 opens directly, with no recovery notice. Conduct draft purge and message custody classification do not repair a database they cannot open (conduct_draft_custody.dart:23-45; message_custody_recovery.dart:32-57).
- Release define: native_custody_activation.dart:19-30 reads BP_NATIVE_CUSTODY_PROFILE but approves no values. .github/workflows/flutter-release.yml:127-141 and scripts/build-android-release.sh:63-83,114,130 invoke builds without it. These existing callers are outside this lane; deliver an in-lane release entry point plus exact caller handoff, never edit those callers here.
- Chooser: attendance_configured_roster.dart:123-134 refuses multiple sessions and tells the teacher to use the web portal. attendance_marking_loader.dart:81-87 supplies no choice. attendance_configured_session.dart:86-105 can resolve a requested id but has no UI; attendance_capture_custody.dart:40-54 is custody policy, not a chooser.

## Chooser states / wireframe (written before coding)

All states occupy the native marking surface, before roster open/save. Title: Choose attendance session. No automatic first-session guess; one session also requires an explicit tap.

- loading: title and accessible progress indicator; no selection/open/save action.
- none: published policy has zero sessions or no published policy; explain school configuration is needed; retry only; no POST.
- one: one labelled session button; explicit tap continues to that session.
- several: scrollable labelled session buttons, in policy order; explicit tap continues to selected id.
- offline: reconnect notice and retry; no cached guess and no POST; no offline-save claim.
- refused: policy unavailable/unauthorized/malformed; generic refusal (no raw server error), retry only; no POST.

Selection is validated again against current policy before opening. A changed/removed selection refuses. Connectivity and principal/session changes invalidate in-flight chooser results; disposed results cannot select/open. No new backend endpoint or arbitrary mutation queue.

## Recovery contract / trace

ADR-011 decisions 5-7 and key-loss/unsynced writes section; CLAUDE.md rules 3 and 6; INV-SEC-072 and INV-CONC-014. Distinguish permanent key loss from locked/unavailable storage, missing cipher, busy/I/O errors. Only typed permanent loss authorizes recovery. Persist a non-identifying indeterminate notice before destructive work; delete and verify the key before deleting/confirming main, WAL and SHM; interrupted purge resumes before admission. Fresh store has no read caches or pull cursors, so authenticated journey loaders/pull use server truth/full pulls, not guessed intents. No automatic replay/reconstruction of unreadable work. Notice survives restart and blocks the foreground application until acknowledged. Do not claim all server data has already resynced while offline. Background opens stay fail-closed rather than erasing an active foreground store.

Release profile approved values remain empty. Supplying an empty or unapproved build define does not enable custody or release eligibility. Real-device storage, low-end/network and signed artifact proof remain unrun, not inferred from host tests.

## Proposed general clause (no new id)

Native startup recovery after permanent encrypted-store key loss must durably record an identity-free indeterminate warning before erasure, resume interrupted erasure before admitting a new store, and retain the warning until acknowledgement. Transient locked/unavailable storage must not authorize erasure. A fresh store must reload through existing authorized server projections without reconstructing or replaying possibly-sent intent.

## Owner handoff

OUT-OF-LANE: .github/workflows/flutter-release.yml:127,136, .github/workflows/flutter-ci.yml:242, .github/workflows/ios-build.yml:104 and scripts/build-android-release.sh:114,130 must call apps/flutter/tool/build_release.sh (or explicitly forward --dart-define=BP_NATIVE_CUSTODY_PROFILE from the same build environment) for their release invocations. This lane cannot edit workflows, scripts, release catalogue, pins, baselines, generated files or gates. CI's debug APK builds do not need the release wrapper. The wrapper's input is not an approval; the approved profile set remains empty.

catalogue_entries_needed: none (existing policy/open/roster operations only).
regen_needed: no contract regeneration; canonical ignored build_runner outputs required locally.
baseline_changes_needed: none.

## Implementation result

Verdict: PARTIAL overall: in-lane recovery, chooser and release argument handoff are implemented; existing release callers still require the owner-controlled wiring above. Nothing is release-admitted or production-complete.

- Store loss: foreground-only LocalStoreRecovery journals phase/cause/time before erasing. Permanent loss removes/verifies the secure entry and all SQLite companions, creates a fresh verified key via the existing opener, and retains an indeterminate notice across restart. Interrupted erasure retries; unavailable/locked storage, missing SQLCipher and busy/I/O remain non-destructive. Low-level/background open behavior is unchanged. The warning is acknowledged before the foreground starts queues/business UI, and its journal is cleared only after startup succeeds. The small-phone warning is scrollable.
- Resync: no new broad repair or sync operation is admitted. The new database contains no cached records, descriptors, intents or pull cursors; existing authenticated loaders reload server truth. The transport-stub test exercises a full pull without a cursor using real SQLCipher/Drift checkpoint storage, closes/reopens it and reads back server progress. This is host functional evidence, not enabled-profile/device evidence; the production denying sink and profile gates are unchanged.
- Chooser: both inline and full-screen marking surfaces mount AttendanceSessionGate. The six specified states precede selection. The selected id flows into the existing roster open after policy revalidation. Stale/disposed policy reads cannot select; going offline during editing does not discard marks. Policy ids are the display fallback because the current PolicySessionDto publishes only an id.
- Release: bash apps/flutter/tool/build_release.sh appbundle|apk|ios passes the exact environment value as one argument, including an empty define. Caller arguments are preserved. Development/build-mode overrides refuse. No profile approval, credential representation, pin, catalogue or generated contract is changed.
- Copy uses the current source-English fallback; no other locale is activated. Before admitting another locale, the owner must put reviewed translations into the canonical generated localization pack. No generated pack is hand-edited here.

## Executed evidence

All Flutter commands below ran in apps/flutter with FLUTTER_SUPPRESS_ANALYTICS=true, after locked workspace installation and canonical ignored-source generation. Heavy commands were preceded by the job's mem-guard and prefixed with nice. No Docker, browser, device, port 8080 server, hosted-service call or whole suite was used.

Dependency command: CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline
Result line: Done in 41.3s

Generation: (cd packages/dart-sdk && nice -n 10 dart run build_runner build) && (cd apps/flutter && nice -n 15 dart run build_runner build --delete-conflicting-outputs)
Result line: Built with build_runner/aot in 49s; wrote 2808 outputs.
The requested legacy flag warned that it was removed/ignored. The final generation used no flag and returned: Built with build_runner/aot in 13s; wrote 1328 outputs.
The installed SDK also warned: W SDK language version 3.14.0 is newer than `analyzer` language version 3.13.0. Run `flutter packages upgrade`.
No package pin was changed; the final Flutter analyzer itself succeeded.

Primary command (recorded once, with execution phases):
nice -n 10 flutter test --no-pub --concurrency=2 --reporter=expanded test/core/database/local_store_recovery_test.dart test/tool/build_release_test.dart test/features/attendance/attendance_session_chooser_test.dart

Failing-first, before implementation: 00:00 +0 -3: Some tests failed.
Each part was red: main lacked openStartupLocalStore(), the release entry point did not exist, and neither attendance entry surface used a chooser.
Last line:   /Users/milton/Projects/BrightPath-runtime/work/w-bld-flutter-custody-chooser-1221/apps/flutter/test/tool/build_release_test.dart: release entry point passes the exact custody profile to Flutter

Mutation phase: change the recovery catch from permanent loss to transient unavailable; omit the release define; remove selected-id membership validation. Runtime assertions rejected all three mutations.
Exact diagnostic lines:
  LocalStoreKeyLoss(no key entry while database files exist)
    Actual: ['build', 'appbundle', '--release']
     Which: threw TestFailure:<must not post>
Summary: 00:01 +16 -8: Some tests failed.
Last line:   ... and 4 more

Restored phase (all three mutations restored):
Last line: 00:01 +24: All tests passed!
Includes real encrypted missing/wrong/malformed-key opens, restart and interrupted purge, non-destructive transient errors, durable checkpoints/full-pull wire fields, explicit warning acknowledgement, six chooser states, stale result fencing, preserved editing state, selected open wire fields and spawned Flutter argument capture for Android and iOS. No assertion was removed.

Additional chooser-only compile-fix confirmation:
nice -n 10 flutter test --no-pub --concurrency=2 --reporter=expanded test/features/attendance/attendance_session_chooser_test.dart
Last line: 00:00 +10: All tests passed!

Regression command:
nice -n 10 flutter test --no-pub --concurrency=2 --reporter=expanded test/core/database/local_store_recovery_test.dart test/tool/build_release_test.dart test/features/attendance/attendance_session_chooser_test.dart test/startup_recovery_test.dart test/features/attendance/us_01_2_attendance_capture_test.dart test/features/attendance/fr_017_test.dart
This run was RED, not a pass: the new chooser test had duplicate `_` callback parameters under the package language version. Exact error: test/features/attendance/attendance_session_chooser_test.dart:150:19: Error: '_' is already declared in this scope.
The original startup/attendance tests in that run emitted success progress; no blanket regression-suite pass is claimed. Named parameters fixed the new compile error; the independent chooser run and restored aggregate above passed.

Small-phone command:
nice -n 10 flutter test --no-pub --concurrency=2 --reporter=expanded test/core/database/local_store_recovery_test.dart --plain-name 'recovery notice fits a small phone and its action stays reachable'
Without the scroll fix:   Actual: FlutterError:<A RenderFlex overflowed by 68 pixels on the bottom.>
After adding the scroll boundary, last line: 00:00 +1: All tests passed!

Analyzer command:
nice -n 10 flutter analyze --no-pub lib/core/database/local_store_errors.dart lib/core/database/local_store_recovery.dart lib/core/database/local_store_recovery_notice.dart lib/features/attendance/data/attendance_configured_roster.dart lib/features/attendance/data/attendance_session_options.dart lib/features/attendance/screens/attendance_detail_panels.dart lib/features/attendance/screens/attendance_marking_body.dart lib/features/attendance/screens/attendance_marking_loader.dart lib/features/attendance/screens/attendance_session_chooser.dart lib/features/attendance/screens/attendance_session_gate.dart lib/main.dart lib/startup_recovery.dart test/core/database/local_store_recovery_test.dart test/features/attendance/attendance_session_chooser_test.dart test/tool/build_release_test.dart
An initial run caught required trailing commas and an unused import: 68 issues found. (ran in 9.5s)
After syntax-only fixes: No issues found! (ran in 26.0s)
Final post-layout last line: No issues found! (ran in 16.0s)

Existing entry-surface fixture compatibility:
nice -n 10 flutter test --no-pub --concurrency=2 --reporter=expanded test/features/attendance/screens/attendance_detail_panels_coverage_test.dart
Before updating its fixture to exercise the explicit chooser, the run rejected the obsolete immediate-editor assumption:
  Actual: _TypeWidgetFinder:<Found 0 widgets with type "AttendanceMarkingBody": []>
Summary: 00:01 +8 -2: Some tests failed.
The fixture now resolves only the policy request in-process and rejects every other request before transport. Both tests explicitly tap the configured session, retaining every original editor/error assertion and adding assertions that the editor is absent before selection.
Restored bounded regression command:
nice -n 10 flutter test --no-pub --concurrency=2 --reporter=expanded test/features/attendance/screens/attendance_detail_panels_coverage_test.dart test/features/attendance/screens/attendance_detail_panels_test.dart
Last line: 00:03 +21: All tests passed!
The intentionally exercised editor error paths log the fixture's missing appDatabaseProvider; those are expected error-surface tests, not persistence proof.
Additional changed-file analyzer command:
nice -n 10 flutter analyze --no-pub test/features/attendance/screens/attendance_detail_panels_coverage_test.dart
Last line: No issues found! (ran in 28.1s)

Required bounded governance checks:
nice -n 10 node scripts/check-backend-jest-mount-scope.mjs
Last line: PASS: 7056 backend jest specs read only inside backend/ (INV-VERIFY-097)
nice -n 10 node --test --test-concurrency=2 scripts/script-tests-registered.test.mjs
Result line: ℹ pass 15
Last line: ℹ duration_ms 78.044125
bash -n apps/flutter/tool/build_release.sh && printf '%s\n' 'PASS: release shell syntax' && git diff --check && printf '%s\n' 'PASS: git diff --check'
Result lines: PASS: release shell syntax / PASS: git diff --check

## Unrun / owner follow-ups

- Existing release caller integration: apply the Owner handoff, then run the owner-controlled workflow/build guards whose source/pins bind those callers. No gate or pin is edited in this lane.
- Unsigned iOS build, not run: cd apps/flutter && BP_NATIVE_CUSTODY_PROFILE=profile-1 bash tool/build_release.sh ios --no-codesign --no-pub
- Android build, not run (requires build/signing prerequisite ownership; no signing here): cd apps/flutter && BP_NATIVE_CUSTODY_PROFILE=profile-1 bash tool/build_release.sh appbundle --no-pub
- Device existing attendance journey, not run: cd apps/flutter && flutter test integration_test/attendance_flow_test.dart -d "$BP_ANDROID_SERIAL" --concurrency=2
- ADR-011 OS/Keystore invalidation, restored-backup exclusion, actual process death, concurrent foreground/background engines, low-end/adverse-network envelope and signed artifact evidence remain owner/device work. Host tests do not settle them or authorize enablement.
- catalogue_entries_needed: []; regen_needed: no API/SDK regeneration; baseline_changes_needed: []. Canonical ignored Dart source generation was run. Proposed clause above goes to the invariant owner without assigning an id.

## LESSONS

- Duplicate callback `_` parameters | named path/body parameters | package language constraint apps/flutter/pubspec.yaml:20 | compile/analyzer catches incompatible syntax before acceptance | exact duplicate-name compiler error, then chooser +10 and restored +24 pass.
- Missing trailing commas / unused import | added commas and removed the genuinely unused import | apps/flutter/analysis_options.yaml:8,25-34 | changed-file Flutter analyze, no suppression | 68 issues before, zero after.
- Recovery copy overflow on a small phone | scrollable critical-recovery content | apps/flutter/lib/startup_recovery.dart recovery layout | small-phone widget test exercises reachable acknowledgement | overflow by 68 pixels before, +1 pass after.
- Existing entry fixture assumed immediate editor | fake policy transport plus explicit taps, all original assertions retained | apps/flutter/test/features/attendance/screens/attendance_detail_panels_coverage_test.dart:98-116,179-190 on the base | both actual entry surfaces now prove no editor before selection and editor after selection | two missing-editor assertion failures before, restored bounded regression +21 pass.
- Generated-source command drift | final generation omits obsolete flag; no pin upgrade | job's inherited generation recipe versus installed build_runner | canonical generation output explicitly inspected before analyzer | removed/ignored flag warning retained; no flag in final successful generation.
- Ambiguous edit context / evicted execution state | unique patch contexts and self-contained diagnostic scripts | tool refusals and runtime kernel-eviction messages | tools refused ambiguous edits without modifying files; formatting/analyzer check current source | final changed-file analyzer is the acceptance check, not an assumed successful edit.
