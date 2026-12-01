# Flutter CI green — evidence, 2026-12-01

Status: NOT GREEN. Two unit/widget tests fail on the CI-pinned Flutter SDK
(3.44.2, `apps/flutter/.fvmrc`). No product or test code was changed. Root
causes are recorded below; the fixes need decisions listed under Open items.

Branch: fix/flutter-ci-green-20261201 (clean copy of dev 0bfa145a72).

## Toolchains used

- Pinned: Flutter 3.44.2 (tag cloned to a scratch dir; framework revision
  c9a6c48423). Used for all "pinned" runs. Matches `.fvmrc`.
- Default: the host's Flutter, reporting `Flutter 3.47.4 • channel stable`
  (revision 9584c6713b). Used for the "default" runs.

## CI failure reproduction

CI step `Run unit & widget tests` runs `flutter test --no-pub`
(`.github/workflows/android-build.yml:80`) after `flutter pub get` and
`dart run build_runner build`. The CI job log could not be retrieved
(`gh api .../jobs/<id>/logs` returned no log text), so the reproduction below
is by command, not by CI log.

- Default SDK, `flutter test --reporter expanded` (local TZ): `03:52 +4686: All tests passed!`
- Default SDK, `TZ=UTC flutter test --no-pub --reporter expanded`: `02:50 +4686: All tests passed!`
- Pinned SDK, `flutter test --no-pub --reporter expanded` (3 runs): every run
  `Some tests failed.` with 2 failing tests:

  Run 1: `03:35 +4684 -2: Some tests failed.`
  Run 2: `03:37 +4684 -2: Some tests failed.`
  Run 3: `03:06 +4684 -2: Some tests failed.`

Pinned run failures (identical in all 3 runs):

1. `test/core/auth/adr012_native_session_wiring_verification_test.dart`, test
   "a NestJS 303 on bind and on logout to the subdomain of the API host
   reaches it without the Bearer over the real dart:io client" (group at
   lines 193-275; assertion `expect(_bearer(hit), isFalse, ...)` at line 282).
   Failure: `Expected: false` / `Actual: <true>`; the hit was
   `(authorization: Bearer eyJhbG...sig, cookie: null, host: evil.api.example.test, method: GET, path: /landing)`.
2. `test/features/attendance/screens/attendance_header_test.dart:80-97`, test
   "renders an Arabic date inside the RTL attendance header". Failure:
   `Expected: exactly one matching candidate` /
   `Actual: _TextWidgetFinder:<Found 0 widgets with text "١٤ أغسطس ٢٠٢٦": []>`
   (`attendance_header_test.dart:91`).

The "UnimplementedError: appDatabaseProvider must be overridden" and
"Error: no route to host" lines named in the task appear in the pinned and
default logs as printed, non-fatal output. They do not fail any test:
- `appDatabaseProvider` text comes from `[Conduct] Draft purge failed (non-fatal)`
  logs in `auth_hydration_locked_entry_test.dart` and the ADR-012 logout tests.
- `no route to host` is the `error:` string of a fake `DioException` in
  `test/features/attendance/screens/attendance_marking_body_coverage_test.dart:497`
  (`_FakeApiClient`, no socket).

## Root cause analysis

### Failure 1 — Bearer forwarded on a cross-host redirect (pinned SDK only)

- The authenticated transport (`ApiClient` / `AuthInterceptor`) follows
  redirects through `dart:io`. The test's control case
  ("a same-origin 303 keeps the Bearer") requires same-origin redirects to keep
  the Bearer, so redirect following cannot simply be turned off.
- On the pinned SDK, `dart:io` forwards `Authorization` to
  `evil.api.example.test` (a subdomain of the API host). On the default SDK the
  same test passes. The other four foreign-host cases pass on both SDKs.
- Dio and the Dart `intl` lock are unchanged between the two runs for this
  path; the difference is the Dart SDK's redirect header handling.
- Consequence: the Bearer's protection against cross-host redirects depends on
  the SDK version. This is a security defect in the transport, not a test
  artifact. Fixing it means handling redirects explicitly on the authenticated
  transport (same-origin re-issue with the Bearer, cross-host stop), which is a
  design change for the ADR-012 transport. Not made in this job.

### Failure 2 — Arabic-Indic digits in the attendance date (pinned SDK only)

- `formatAttendanceDate` (`lib/features/attendance/screens/attendance_models.dart:40`)
  is `DateFormat.yMMMd(locale.toLanguageTag()).format(date)`.
- Probe under the pinned SDK inside `flutter test`, with the widget's own
  locale: `PROBE tag=ar texts=[Grade 5A, 14 أغسطس 2026, حاضر 28, غائب 4, Not marked 0]`
  — Latin digits. Under the default SDK the same probe prints
  `PROBE tag=ar texts=[Grade 5A, ١٤ أغسطس ٢٠٢٦, حاضر 28, غائب 4, Not marked 0]`
  — Arabic-Indic digits. (Both from scratch copies of the test, removed afterwards.)
- The toolchains also resolve different packages: the pinned SDK's
  `flutter_localizations` pins `intl: 0.20.2` exactly, while the committed
  `apps/flutter/pubspec.lock` has `intl 0.20.3` and `matcher 0.12.20`. A
  pinned-SDK `flutter pub get` changes the lock to `intl 0.20.2` and
  `matcher 0.12.19`. CI runs `flutter pub get` with the pinned SDK, so CI uses
  the pinned resolution.
- Plain Dart (outside `flutter test`) gives Latin digits for `ar` under both
  intl 0.20.2 and 0.20.3, so the in-test difference is not explained by intl
  alone. The exact mechanism was not isolated. Open item below.

## Analyze

- Pinned SDK, `flutter analyze`: `No issues found! (ran in 13.2s)`
- Default SDK analyze was not run separately. The tree is dev plus evidence
  file only, so the dev baseline is the same tree.

## Gate sections (`run-gate-section-v1.py`)

Pinned-SDK tree, default PATH for gates 14 and 27 (see note):

- Gate 4: `SECTION [4]: PASS (script ...)`
- Gate 10: `SECTION [10]: PASS (script ...)`
- Gate 14: first run `SECTION [14]: FAIL (script ...)` because the gate's own
  child Python wrote `scripts/__pycache__/` and `scripts/masterpiece/__pycache__/`
  (`FAIL: ignored path(s) inside a source tree`). Those two directories were
  removed and gate 14 rerun on the default SDK: `SECTION [14]: PASS (script ...)`.
- Gate 22: `SECTION [22]: PASS (script ...)`
- Gate 27: `SECTION [27]: FAIL (script ...)`. Fails on the pinned SDK with
  `FAIL: legacy Dart SDK contract freshness (exit 1)` and
  `FAIL: generated Dart SDK build_runner (exit 250)` (Dart VM snapshot error
  `Failed to resolve symbol 'kDartIsolateSnapshotData'`), and on the default
  SDK with `FAIL: legacy Dart SDK contract freshness (exit 1)` and
  `FAIL: uncovered generated Dart part: lib/src/model/learner_onboard_membership_dto.g.dart`.
  The `PASS (13/13, floor 10)` and `PASS (7/7, floor 7)` sections pass.
  Gate 27 is not caused by the pinned SDK. The roadmap lists it as already red.

## Open items (not done here)

1. Fix Failure 1 (authenticated transport redirect handling). Needs an
   ADR-012 design decision and security review before code changes.
2. Fix Failure 2. Decide whether Arabic-Indic digits are a product requirement
   on every toolchain (then format digits explicitly) or whether the test
   should depend on locale tag `ar-EG`. Also decide whether the lock should
   match the pinned SDK (`intl 0.20.2`) or the committed `intl 0.20.3`.
3. Gate 27: legacy Dart SDK freshness, `uncovered generated Dart part`, and the
   pinned-SDK VM snapshot crash. Needs a generator-run investigation outside
   this job.
4. Obtain the CI job log for run 45959837922 to confirm the CI failure set
   matches the pinned reproduction above.
