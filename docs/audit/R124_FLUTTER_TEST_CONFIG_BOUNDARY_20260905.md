# R124 Flutter test-configuration boundary

Component progress under INV-VERIFY-046 / REVIEW-0905-09. No completed runtime
admission, CLOSED finding, zero anchor, clean repeat or release claim.

## Implemented

`_flutter_test_config_absences` admits only the finite config-free host path.
It checks process-cwd `dart_test.yaml` and walks from the reviewed test's parent
to its real nearest pubspec, checking `flutter_test_config.dart` before each
pubspec stop sentinel, exactly as the installed Flutter lookup does. Nearer
pubspec absences are recorded too. Present files, empty files, directories and
dangling aliases refuse; no configuration is deleted or ignored to pass.

The source result retains searched directory identities, exact absence paths
and the stop manifest's bytes/identity. Final absence and metadata checks detect
changes during capture. A test-directory YAML that the native route does not
search, or a hook above its pubspec stop, is not falsely treated as an active
configuration.

`_flutter_private_test_config_boundary` recomputes source admission against its
pin, opens the retained owner-private root, and independently derives the
private search. Relative search shape, package selection and stop-manifest
bytes must match; private inode bindings remain separate. It derives the sole
global override as `DART_TEST_CONFIG=<private>/.brightpath-proof-global-test.yaml`
and requires that exact path to be absent. It does not inherit an ambient
`DART_TEST_CONFIG` value or rely on missing HOME to disable global config.

Cross-phase checks cover source, projection and global absence, then compare
metadata for both stop files and every searched source/private directory.
Checking only the private root would miss nested hook insertion; checking only
directory metadata would miss in-place stop-file rewrites. This gap was
identified during implementation and independent review and corrected before
the final test batch.

The result kind is `FLUTTER_PRIVATE_TEST_CONFIG_BOUNDARY`, explicitly qualified
as `REQUIRES_COMPLETE_RUNTIME_ADMISSION`. The returned environment override is
a component of the future closed environment, not a launch request or complete
environment policy. Execution integration remains pending.

## Verification

Final aggregate **40 methods PASS in 5.604s**, no skips/errors, session 52810
terminated with exit 0. This includes the previous 33 methods recorded in
`R124_FLUTTER_SOURCE_INVENTORY_20260905.md` and seven new methods, each under
`test_reseal_builder.ResealContractTests`:

- `test_flutter_test_config_absence_matches_nearest_search_and_cwd`
- `test_flutter_test_config_absence_refuses_present_inputs_and_late_insertion`
- `test_flutter_private_test_config_boundary_derives_override_and_preserves_pins`
- `test_flutter_private_test_config_boundary_refuses_substituted_context`
- `test_flutter_private_test_config_boundary_detects_final_capture_attacks`
- `test_flutter_test_config_boundary_guards_have_causal_mutation_controls`
- `test_flutter_installed_test_config_search_is_absent`

Command uses `PYTHONDONTWRITEBYTECODE=1 python3 -B`, unittest test-case discovery,
an assertion of exactly 40 selected names and `TextTestRunner(verbosity=2)` in
the external bundle. Log:
`/tmp/brightpath-r124-pending-proof.MeXvL0/flutter-test-config-boundary-final-focused-20260905.log`.
SHA `a93fa1c32ac36d6f9d7386c7f92d7947f4130f0e39f685446962ff190a465562`.

Hostile controls insert source/private hooks, global YAML and stop-manifest
changes after final projected capture or after the final global-absence check.
They assert those exact injection points were reached. Separate guard mutants
omit only the final searched-directory bracket or final stop-file metadata
guard; each causes exactly three intended `Refusal not raised` failures with no
fixture errors. The original function is restored after each mutant.

The installed-input check confirms the four actual searched absences for
`apps/flutter/test/main_test.dart`: application `dart_test.yaml`, test-level
hook and pubspec, and application-level hook. Ignored `l10n.yaml` remains present
source. This is filesystem/source-selection evidence, not native execution.
The previous 450-second complete inventory-copy test was not repeated: the
inventory and copying functions are unchanged, and no new whole-runtime claim
is made.

Independent read-only `protocol_proof_review_v2` review found the cross-phase
gap, rereviewed its correction, and reviewed the later-global injection and
mutation controls. No new finding remained within that bounded scope. The
reviewer did not execute tests or approve broader runtime qualification.

## Source identifiers and remaining work

These are source hashes, not an independently approved protocol manifest.

| Member | SHA-256 |
| --- | --- |
| README.md | e7dc93f903ca9e5f7a4bc37b71b70a15fa19dac81bce325d3e8d13d669fdfbf8 |
| reseal_builder.py | 16ea2a0c572f9d657a371191d47c19025d2817b299ad04d346c24732a2fe1bf3 |
| test_reseal_builder.py | 80338274df44aefa7284e557113b082aca949ee8a050900454b4ff9d57f2d577 |
| dispatch_reinspection.py | 8d598fdd01e86419d3abfcd9b1f887901dd5bae7eeb080a74dcaff3df3f44c2e |

Next: native-equivalent pubspec asset/font/shader and transformer admission,
warm SDK/Git environment and startup-write guards, then actual private role
execution, mutation mapping, interruption and final consumers. Existing
non-Flutter strong-producer repairs and full product verification remain open.
No commits, pushes, deployment, production-owner actions or expensive complete
bundle/backend/CI/S7 rerun occurred for this component.
