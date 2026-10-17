# R124 Flutter proof context and native parser

Progress on REVIEW-0905-09 and Flutter's portion of REVIEW-0905-05, under
INV-VERIFY-046. This is not full Flutter loader qualification, a CLOSED finding,
a native four-role proof receipt, a clean sweep or shipping evidence.

## Implemented component changes

The external builder derives the nearest real in-repository pubspec package
from the exact test. Attestation `cwd` remains the repository authority;
`process_cwd` separately binds the package child context. The executor derives
that path itself rather than executing a receipt-supplied directory. Canonical
Flutter argv uses `--no-version-check test --no-pub --machine`, an anchored
literal full-name selector and package-relative test path. The reviewed
`flutter_identity` has exact ancestry and full_name; the leaf remains bound to
the existing source declaration quote.

The native parser pairs loading visibility from testDone, validates hidden/
skipped metadata, exact suite and selected-test paths, and the full test name.
RED requires exact boolean isFailure=true. Error text supplies only the
reviewed marker, never assertion origin. The separate friendly stack consumes
only matcher expect with optional explicit Flutter expect wrapper, or matcher
fail, followed immediately by the reviewed source frame. Later callers or
source-looking diagnostic text cannot rescue another origin. Direct fail()
therefore no longer needs invented assertion-class words in its message.

The fixed environment remains explicit and contains no HOME or application
environment. A direct diagnostic in the disposable package confirms that it
can run Flutter successfully. Its original streams are retained under
`/private/tmp/brightpath-flutter-origin-review.EMOjyN/fixed-env.stdout` and
`fixed-env.stderr`; the RED exit is intentional. This does not establish that
absent HOME means absent global configuration (see open boundary below).

## Tests and independent review

The native regression constructs a disposable nested package with real loader
configuration, calls the canonical argv builder, and executes the actual
Flutter command through `_run_proof_command_streams` with restricted environment
and derived package cwd. It covers seven real cases: GREEN, assertion RED,
helper-origin rejection, runtime-error rejection, direct fail(), async assertion
RED, and a nested full name containing regex metacharacters.

Every case checks exact exit and empty stderr. The two negatives check the
intended native error, isFailure value, paired result and sentinel. Changing
only the helper's reviewed assertion line from its caller at 6 to its real
origin at 2 must admit the same unchanged output. Positive assertion output
also drives wrong-type class and contradictory-origin controls. Two in-memory
mutations—removing the class guard and selecting a later caller instead of the
origin—must make those regressions fail with `Refusal not raised`, not fixture
errors. No source files are edited to create those mutants.

Independent reviewer `protocol_proof_review_v2` found no additional concrete
code defect within the changed parser/context scope. It caught the initial
negative tests' lack of explicit native-cause assertions; the corrected controls
were separately rereviewed. That source review does not validate earlier-snapshot
test results retroactively.

Commands use `PYTHONDONTWRITEBYTECODE=1 python3 -B -m unittest -v` in external
bundle `fail-closed-reseal-20260904T040307Z`, with methods qualified by
`test_reseal_builder.ResealContractTests`:

- `test_flutter_package_cwd_and_full_identity_are_derived`
- `test_flutter_native_package_context_and_assertion_origins`
- `test_flutter_native_class_and_origin_guard_mutations_are_detected`
- `test_jest_deno_and_flutter_machine_reports_reject_hostile_shapes`
- `test_proof_runner_accepts_exact_supported_framework_command_shapes`
- `test_vitest_four_role_receipts_bind_the_canonical_reporter`

The six-method batch completed: session 4498 TERMINAL exit 0, **6 methods PASS
in 143.490s**. Its test snapshot precedes the final negative-control refinement.
The corrected native
and mutation methods separately passed: session 29801 TERMINAL exit 0,
**2 methods PASS in 31.871s**. Raw logs are under
`/tmp/brightpath-r124-pending-proof.MeXvL0/`, respectively
`flutter-context-parser-final-focused-20260905.log` and
`flutter-native-controls-corrected-20260905.log`.

| Evidence | SHA-256 |
| --- | --- |
| Six-method batch log | c90b866969645b4ba863ebf1c57b7c7ab44330dee8aa15fa03d9b44da2974549 |
| Corrected native controls log | 3064b0d0f1a325e30440d8d5f977685cd18e8e6fef9480684b5c178c711a4d80 |
| Current external README.md | e14e1a1dc233222438ab8bae2db3864d3a37a1ec7f8b8c83beab9eeb44666ac2 |
| Current reseal_builder.py | 38f1ff16b3f1a70e8a2a2274b33a01fea6898bf74b19fd02e6e02777d921ba52 |
| Current test_reseal_builder.py | 84070e3bfde2738e5ad83bf2ce5c83485817d8ae0bb7f15d23a954d0f1aefd78 |
| Unchanged dispatch_reinspection.py | 8d598fdd01e86419d3abfcd9b1f887901dd5bae7eeb080a74dcaff3df3f44c2e |

Source identifiers are not an approved bundle manifest. There are no qualifying
Flutter receipts from these tests, and no unexecuted whole-suite claim.

Earlier component checks: two synthetic framework methods PASS84.896s; first
six-case native probe PASS9.680s; first guard mutations PASS18.466s. These are
historical increments, not results for every subsequent source revision.

## Complete native loader qualification remains OPEN

Independent admission review inspected installed Flutter 3.44.2 and its selected
test_core 0.6.17. It found these real inputs/state transitions that the current
package-file binding draft does not fully model:

- Package-config lookup walks all ancestors, not just the nearest pubspec.
  Bind the selected config, sibling package_graph, lower candidate absences,
  and resolved rootUri/packageUri code targets. A package-local config requirement
  alone does not implement legitimate workspace-root configuration.
- `flutter_test_config.dart` is found by walking from the test to a pubspec
  sentinel; both the selected input and search-stop absences matter.
- `dart_test.yaml` includes may reference other relative or absolute files.
  Hashing only the main YAML does not bind its include closure.
- With no HOME, test_core may read literal package-relative
  `null/.dart_test.yaml`; Flutter may read `.flutter_settings` or
  `.config/flutter/settings`. Settings may move build-dir through relative
  traversal. These inputs must be bound/refused and outputs contained.
- Persistent `build/test_cache` kernel state initializes the compiler and is
  rewritten by it. `.dart_tool/hooks_runner` and generated plugin registrants
  also contain executable state. They cannot all be exempted as disposable
  outputs without proving a fresh, controlled production path.
- Every normal SDK launcher invocation calls update_engine_version.sh, replacing
  engine.stamp and writing engine.realm. Whole-SDK exact identity/mtime snapshots
  therefore do not remain unchanged even with no-version-check/no-pub.

Producer references: Flutter `src/dart/package_map.dart:25`,
`src/test/test_config.dart:17`, `src/test/test_compiler.dart:124`,
`src/build_info.dart:920`, `src/base/config.dart:190`; SDK
`bin/internal/shared.sh:122` and `update_engine_version.sh:69`; test_core
`src/executable.dart:26` and `src/runner/configuration/load.dart:104`;
hooks_runner package_layout.dart:115. These are installed source inspections,
not an exhaustive Flutter loader audit.

Do not claim native recipe qualification from successful direct invocation,
native parsing, or synthetic four-role tests. The next task is a reviewed,
falsifiable loader/config/cache/SDK-state contract and implementation. Widget
exception reporting and alternate stack configurations are also not qualified
by the current direct-test cases. No broad cache/source exclusion is authorized
by this record. Other framework class/origin repairs, full settled verification,
Blueprint/product coverage, R122 roll-forward and zero plus two unchanged
qualified sweeps remain required.
