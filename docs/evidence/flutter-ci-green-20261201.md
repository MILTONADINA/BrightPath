# Flutter CI green — evidence, 2026-12-01

Status: GREEN on the CI-pinned SDK 3.44.2 and on the default SDK 3.47.4 at
commit 9b11d6476a (see Resolution below). The reproduction recorded below is the
state at c454277c1e and is kept unchanged. Open items 1 and 2 are resolved.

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
   matches the pinned reproduction above. (Still open.)

## Resolution (fix/flutter-ci-green-20261201)

Commits, in order (no push, no merge):

- 0da832a602 Decision 3: pubspec.lock resolved by the pinned SDK 3.44.2.
  Changed (7): intl 0.20.3->0.20.2, matcher 0.12.20->0.12.19,
  meta 1.19.0->1.18.0, test 1.31.1->1.31.0, test_api 0.7.12->0.7.11,
  test_core 0.6.18->0.6.17, vector_math 2.4.3->2.2.0. pubspec.yaml unchanged.
- dd77daf65b Decision 1: redirect handling in the authenticated transport.
- 81103818a6 Decision 1 follow-up (see the defects below).
- 79c470576a Decision 2: Arabic-Indic digits for the attendance date.
- 9b11d6476a Analyzer infos (trailing commas) in the Decision 1 files.

### Decision 1 (failure 1): Bearer on a cross-host redirect

Cause: the authenticated Dio let dart:io follow redirects. On SDK 3.44.2 dart:io
forwards Authorization to a subdomain of the API host; on 3.47.4 it does not.

Fix:
- lib/core/api/auth_interceptor.dart:47 sets followRedirects=false on every
  request through the authenticated transport; lib/core/api/api_client.dart:40
  sets it in the base options.
- lib/core/api/auth_interceptor.dart:65 (onResponse) and :72 (onError) route a
  3xx through lib/core/network/authenticated_redirect_follow.dart.
- lib/core/network/authenticated_redirect_follow.dart:61
  followAuthenticatedRedirect: a same-origin target is re-issued through the
  authenticated Dio (the interceptor re-attaches the Bearer; a copied
  Authorization header is dropped, :79-84); any other origin is re-issued by a
  bare Dio that shares only the HTTP adapter (:91), sends only content-type and
  accept, and strips userinfo from the URL.
- lib/core/network/authenticated_redirect_policy.dart (pure): isSameOrigin
  :16 (scheme, host, effective port; exact); decideAuthenticatedRedirect :52;
  hop limit 5 :75; loop stop :78.

Method rules, and one deliberate deviation from the CTO text. The spec says
301/302 on POST become GET and 307/308 keep the method. The unchanged control
test (adr012_native_session_wiring_verification_test.dart, "a 302 or 307 on the
POST is not followed at all") requires a POST 302/307 not to be followed, and
dart:io (SDK source, _HttpClientResponse.isRedirect) follows only 303 for POST.
The implementation therefore follows, for GET/HEAD, 301/302/303/307/308 keeping
the method (303 -> GET); for every other method, only 303 -> GET; everything
else is returned unchanged. Open question for the CTO (below).

Capability-only transport (lib/core/auth/native_session_binding.dart:31): unchanged.
It sets followRedirects=false, has no interceptor and no Bearer, and does not
follow redirects. Existing 302/303/307 revoke tests cover it; no new test added.

Tests:
- Verification file: the required table is unchanged. The parent-domain
  ('example.test') and other-port ('8081') cases were already in the table
  (lines 52-57). New case: an http->https same-host redirect
  (adr012_native_session_wiring_verification_test.dart:289).
- test/core/network/authenticated_redirect_policy_test.dart: 15 tests (exact
  origin, method rules, stop cases, loop, 5-hop limit, 6th hop stops).

Defects found and fixed during the work (both on the branch, both in commits above):
- removeWhere on Dio's case-insensitive header map corrupts it on SDK 3.47.4:
  the next insert throws "type 'List<dynamic>' is not a subtype of type
  'String' of 'key1'". Reproduced in a scratch test on 3.47.4 (throws) and
  3.44.2 (ok). Headers are now filtered into new maps (follow.dart:84, :126).
- The same-origin re-issue copied the original Authorization header. The
  mutation below exposed it. Now dropped (follow.dart:79-84).
- Re-issue after a body-dropping 303 copied Content-Length; dropped with the body.

Mutation proof (policy treats a subdomain as same-origin; mutation applied only
to lib/core/network/authenticated_redirect_policy.dart, then restored):

- Before the Authorization-drop fix, expected failing run, 3.44.2:
  `subdomain of the API host: (authorization: Bearer eyJhbG...sig, cookie: null, host: evil.api.example.test, method: GET, path: /landing)`
  and `00:00 +31 -1: Some tests failed.` (the Bearer reached the subdomain).
- The same mutation, before the fix, on 3.47.4: the same subdomain line and
  `00:00 +31 -1: Some tests failed.`
- After the fix (current code), mutation applied, 3.44.2: `00:00 +32: All tests passed!`
  and 3.47.4: `00:00 +32: All tests passed!`. The exact-origin check in
  AuthInterceptor._isNestTransport (auth_interceptor.dart:181) is an independent
  second layer that keeps the Bearer off a subdomain even when the policy is wrong.
- Restored: the same files on both SDKs pass (see run totals).

### Decision 2 (failure 2): Arabic digits

Cause: intl 0.20.2 and 0.20.3 have no ZERODIGIT for plain `ar` (only `ar_EG`),
so digit substitution falls back to ASCII. On 3.44.2 DateFormat.yMMMd('ar')
printed "14 أغسطس 2026"; on 3.47.4 it printed the Arabic-Indic form. Checked on
3.44.2: DateFormat.useNativeDigitsByDefaultFor('ar', true) does not change the
output (before and after the flag: "14 أغسطس 2026").

Fix (deviation from the CTO text: the intl API does not produce the digits on
this data, so they are mapped explicitly): lib/features/attendance/screens/
attendance_models.dart:45 formatAttendanceDate maps ASCII digits to U+0660-U+0669
when the language is `ar`; helper at :55. The test is unchanged.

### Decision 3 (lockfile): see commit 0da832a602 above.

### Gate 27 (legacy Dart SDK freshness)

Not reproduced. On this tree with the default PATH, gate 27 printed
`SECTION [27]: PASS` and the lines `PASS: legacy Dart SDK runtime surface has 191
APIs, 5183 models, and 5385 generated sources for 3189 OpenAPI operations`,
`PASS: mobile Dart SDK matches backend/openapi.json`, and
`PASS (13/13, floor 10)`, `PASS (7/7, floor 7)`. The earlier FAIL lines (16 missing
models, uncovered generated part, VM snapshot crash) did not recur. Cause not
isolated; I did not change any generator input.

### Run totals (final tree 9b11d6476a)

Commands: `flutter test --no-pub --reporter expanded --concurrency=3` (the
concurrency cap is the shared-host rule), from apps/flutter.
- Pinned 3.44.2, run 1: `06:23 +4702: All tests passed!` (0 `[E]` lines)
- Pinned 3.44.2, run 2: `06:32 +4702: All tests passed!`
- Pinned 3.44.2, run 3: `04:30 +4702: All tests passed!`
- Default 3.47.4, run 1: `05:00 +4702: All tests passed!`
Pre-fix baseline (c454277c1e) had 2 failures on 3.44.2 (`+4684 -2`).

Analyze (`flutter analyze`, current tree):
- Pinned 3.44.2: `No issues found! (ran in 9.3s)`
- Default 3.47.4: `No issues found! (ran in 24.7s)`
Dev (origin/dev 0bfa145a72 from git archive; the ignored generated lib files were
copied in, 10 files, because the archive lacks them; the archive is not used for
the working tree):
- Pinned 3.44.2: `No issues found! (ran in 9.8s)`
- Default 3.47.4: `No issues found! (ran in 10.2s)`

Gate sections (`run-gate-section-v1.py`, default PATH, from the repo root):
- `SECTION [4]: PASS`, `SECTION [10]: PASS`, `SECTION [14]: PASS`,
  `SECTION [22]: PASS`, `SECTION [27]: PASS`

Secret scan: `gitleaks git --redact --log-opts "origin/dev..HEAD"` reports
`no leaks found`.

### Working-tree note

Running `flutter analyze` (or `flutter pub get`) on the default SDK rewrites
apps/flutter/pubspec.lock to the 3.47.4 resolution. Each rewrite was reverted
to the committed pinned lock before commit; the lock in the final tree is the
pinned resolution. The pinned SDK must run `pub get` before pinned test runs,
because the default SDK's analyze leaves .dart_tool pointing at the host SDK
(a pinned run then compiles against /opt/homebrew, and fails at load).

### Open questions

1. CTO: method rule. The spec's 301/302 POST -> GET and 307/308 POST same-method
   rules conflict with the unchanged control test. Implemented: only 303 is
   followed for non-GET/HEAD. Confirm or change the test.
2. Host SDK state: the default-SDK analyze rewrote the lock each time; decide
   whether CI or the runner needs a pub-get step per SDK.
3. CI log for run 45959837922 still not retrieved (item 4 above).
