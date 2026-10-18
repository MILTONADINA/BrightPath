# R124 assertion class/origin — current repair evidence

This records progress on INV-VERIFY-046 / REVIEW-0905-05 and the newly observed
native Flutter compatibility finding REVIEW-0905-09. It is not qualification,
finding closure, a clean sweep or application verification.

## Custom origin correction

The external builder now binds custom `test_file` and RED `location.file` to
the independently admitted repository root, allowing only exact absolute or
repository-root-relative paths. It rejects another checkout's matching suffix,
package-relative aliases, traversal, file URIs and conflicting toolchain roots.
The root is propagated through live logs, receipt/proof-set replay and final
decision catalogue admission. The existing Vitest root validation was extracted
unchanged into the shared `_admitted_proof_root` helper.

Independent read-only reviewer `protocol_admission_review_v2` found no defect
within this correction's scope. Reviewer hashes:

| Member | SHA-256 |
| --- | --- |
| reseal_builder.py | b7fa86aaf425bee8d74b8ed7b5d2aecf221a3a18382a2557d690d946cf8c4735 |
| test_reseal_builder.py | fc471b9c1e19844a2db45260056b8cb042e78b85f30af24e51eb488d5f8eba5c |

Current remaining member hashes: README.md
`a04e8a60c8889db494cfea39a330d932def6d15d3c490b7d426a984331c88aac`;
unchanged dispatch_reinspection.py
`8d598fdd01e86419d3abfcd9b1f887901dd5bae7eeb080a74dcaff3df3f44c2e`.
These are evidence identifiers, not an approved manifest. Main independently
rechecked the native capture hashes below against the retained files.

Author-run session 3834 TERMINAL exit 0: **4 methods PASS in 55.584s**:

- `test_custom_report_paths_bind_the_independent_execution_root`
- `test_custom_report_root_guard_removal_is_detected`
- `test_proof_receipts_resume_exactly_and_output_is_bounded`
- `test_vitest_four_role_receipts_bind_the_canonical_reporter`

Command prefix: `PYTHONDONTWRITEBYTECODE=1 python3 -B -m unittest -v`, each
method qualified by `test_reseal_builder.ResealContractTests`, in external
bundle `fail-closed-reseal-20260904T040307Z`. The mutation restores the old suffix
matcher and observes actual `Refusal not raised` failures, with no fixture
errors; restoring the real implementation passes. The integration tests cover
custom receipt replay and the unchanged Vitest four-role/final-decision path.

Log: `/tmp/brightpath-r124-pending-proof.MeXvL0/custom-root-binding-focused-20260905.log`
SHA-256: `c92ae38de655135ea6176b74e998f22619ce37ab2431aafe2978f41115ed49da`.

## Remaining class/origin findings

Independent read-only reviewer `protocol_proof_review_v2` found:

- Jest concatenates formatted failure messages and details, then searches for
  assertion words and any reviewed source-line token. Actual `failureDetails`
  contains `matcherResult` for standard matcher failures, but not an exact
  serialized Error class/name or raw stack. Native schema must drive the fix.
- Playwright's structured location can be contradicted while message/snippet/
  later-caller text satisfies the current parser. JSON does not retain
  `matcherResult` or expect-step categories. Even a stronger reporter's expect
  category alone is insufficient: matcher runtime errors use that step too.
- Deno JUnit's failure element does not prove class: pinned Deno 2.9.0 emits no
  assertion-specific `type`. Requiring an invented type would reject real runs.
- Flutter already rejects native ordinary runtime errors through result=error.
  Ignored `isFailure=false` is a coherence gap, not a demonstrated bypass of
  that native result guard. A genuine wrong-origin TestFailure can still pass
  when a later caller/message mentions the reviewed line. Valid direct fail()
  is also falsely rejected by the current requirement for assertion words.

These gaps remain OPEN. Text searching must not replace class/origin evidence.

## Native Jest diagnostic

Temporary fixture: `/private/tmp/brightpath-jest-assertion-origin.zCft22/proof.test.cjs`.
The installed Jest 30.4.2 was run with Node v26.3.0 using:

```sh
node /Users/milto/Projects/BrightPath/backend/node_modules/jest/bin/jest.js --runInBand --runTestsByPath /private/tmp/brightpath-jest-assertion-origin.zCft22/proof.test.cjs --config '{"rootDir":"/private/tmp/brightpath-jest-assertion-origin.zCft22","testMatch":["**/*.test.cjs"],"testEnvironment":"node","transform":{}}' --json --testLocationInResults --testFailureExitCode=1
```

Raw streams redirected separately to `native-v2.json` and `native-v2.stderr` in
that directory. Exit 1 is intentional: three failing diagnostic tests. The first
attempt used `/tmp` instead of canonical `/private/tmp` test spelling, found no
tests and produced empty JSON; it is retained as `native.json/native.stderr`,
not counted as the successful diagnostic.

Standard expect failure at line 3 and helper-origin expect at line 1 both have
`failureDetails=[{matcherResult:{actual,expected,message,name,pass}}]`. Ordinary
Error containing assertion words has `failureDetails=[{}]`. The helper failure
retains its real origin at line 1 followed by the test caller at line 5.
Messages include human-formatted stacks; a robust stronger contract still needs
to prevent diagnostic/message text from supplying a fabricated first frame.
This diagnostic is not a canonical one-selected-test proof run.

| File | SHA-256 |
| --- | --- |
| proof.test.cjs | fd6ca5b1eded3a2d6b0e03f8871dccb742a728331146f0e0de5dae1f62296bc3 |
| native-v2.json | 98a1e43d1030e0388492c907100faf7117f108240685fec8efb150942d30a6dd |
| native-v2.stderr | 920651ba1450cd137cbeaee07b5fb1316cf68f99164f0ffa93649e825e380eb9 |

## Native Dart/Flutter diagnostic

Independent reviewer used disposable fixtures under
`/private/tmp/brightpath-flutter-origin-review.EMOjyN`, installed Flutter 3.44.2 /
Dart 3.12.2 and existing package configuration. Exact commands, environment
limits and provenance are in that directory's `CAPTURE-PROVENANCE.md`.
Both four-test runs intentionally exit 1; Flutter reporter elapsed time 2.628s.

The preserved `.capture-from-tool.txt` files reconstruct the returned tool
output strings verbatim. They are not original redirected streams; separate
stderr and empty stderr are NOT attested. They are diagnostic evidence only.

| File | SHA-256 |
| --- | --- |
| dart.capture-from-tool.txt | ecaa8095153708ef6f530fa30856b2c64135db18aabfd2d7ec2f75ce4e93eb17 |
| flutter.capture-from-tool.txt | 33161a782dbb349cb2d42b5b04b2f422a4f9027ca612ccc20d21e595e367a34b |
| CAPTURE-PROVENANCE.md | 09ca4fe063c5c1f3936d9bcf2273a7f4de775f06201ce9886be618e510667a6a |

Actual synchronous expect emits `isFailure=true`, result=failure, and separate
friendly-format stack frames: folded `package:matcher ... expect`, the Flutter
`package:flutter_test/src/widget_tester.dart ... expect` wrapper, then the user
origin. Helper failure originates at line 4, not its later reviewed caller at
line 12. Direct fail emits only the marker as error text, with a matcher fail
prefix and user origin at line 18. Ordinary StateError containing assertion
words emits `isFailure=false` and result=error.

Only explicit pinned framework-leading sequences may be consumed before the
immediately following user origin; arbitrary package/application frames or
later callers cannot be skipped. Relative frames require the actual admitted
process cwd. Async assertions, widget-test exception handling and alternative
stack configurations are not qualified by these synchronous diagnostics.

## Newly verified Flutter workflow mismatch (REVIEW-0905-09)

The external `_canonical_test_argv` selects Flutter directly, while
`_run_proof_command_streams` always uses repository-root cwd. BrightPath has
`apps/flutter/pubspec.yaml`, not a root pubspec. A non-pub diagnostic run from
the repository root reproduced the failure without executing a test:

```sh
flutter --no-version-check test --no-pub --machine --name=^proof_context_probe$ apps/flutter/test/main_test.dart
```

Exit 1, empty stdout, stderr states no pubspec and requires the Flutter project
root. Streams are `/tmp/brightpath-r124-pending-proof.MeXvL0/flutter-repo-root-probe-20260905.stdout`
(SHA `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`)
and `.stderr` (SHA `0ca5215c0e0b1152008d37f2ee10f67fae9d794a5bbaff83df4c7fdc8dbc407b`).

Additionally, the actual loading testStart has no hidden flag; the paired
testDone supplies `hidden=true`. The current parser reads hidden from testStart,
so even correctly located native runs are incompatible with its synthetic
fixture. Repair package cwd, loader inputs, native lifecycle projection, class
and origin together, and verify the actual invocation before accepting recipes.

No full expensive bundle/B3/CI/S7 rerun, commit, push, deployment, owner action,
zero anchor or clean repeat occurred. The full product scope remains unchanged.
