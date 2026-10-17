# R124 Flutter configuration selection and projection

Component progress under INV-VERIFY-046 / REVIEW-0905-09. No finding closure,
private execution seal, qualifying proof receipt, clean sweep or shipping claim.

## Implemented

The toolchain attestation now independently selects the first package config
from package cwd through the repository root and binds its sibling graph.
Pubspec boundaries do not truncate that search. Lower candidate absences and
their ancestor identities are retained; transient metadata and final exact
absence checks detect insertion during capture, including the second scan.
Selected files are recaptured. Attestation recomputation detects later changes.

A separate configuration-projection helper resolves the installed Dart format's
directory semantics against independently supplied disjoint workspace, SDK and
pub-cache roots. It derives only private namespace paths, preserves non-path
metadata/order, and binds exact original/transformed bytes and directory
identities. Validation recomputes both the binding and entire transformed JSON;
an internally rehashed substituted dependency does not pass. This helper is
not yet connected to role execution and creates no workspace files.

The finite contract is
`docs/architecture/specs/FLUTTER_PROOF_WORKSPACE_SPEC.md`. It deliberately
refuses symlinked config targets until explicit alias relocation is proved.

## Native input corrected the draft specification

The first actual installed-config probe refused the missing directory
`cupertino_icons-1.0.9/lib`. Inspection showed an asset-only package with fonts,
not a missing installation. Installed `package_config-2.2.0` resolves and checks
URI containment, not existence of every packageUri directory
(`package_config_impl.dart:247–265`). Its JSON resolver appends a directory slash
before resolving packageUri (`package_config_json.dart:147–156`).

The corrected contract requires existing package roots but permits absent
packageUri directories beneath them. It binds/rechecks absence and nearest
real ancestor identity; staging must preserve absence, not fabricate lib/.
The second direct diagnostic successfully projected and revalidated all **214
packages / 430 distinct directory references**, including four absent lib/
directories: cupertino_icons, flutter_plugin_android_lifecycle,
flutter_secure_storage_darwin and flutter_secure_storage_linux. Original config
SHA-256: `7668f58355dd052f00069c0f1c92fc9375b21311f48fa81141a0a9119e77243c`.
That diagnostic ran in memory and touched no shared source/cache inputs.

## Independent review and regression scope

Reviewer `protocol_admission_review_v2` found two defects in the draft:
percent-encoded control characters and a nearer config inserted during the
second scan. Both were corrected and source-rereviewed. Matching control-named
directories prevent missing-path refusal from making the URI tests vacuous.
Insertion attacks now target file-capture calls 1, 3, 5 and 7.

The reviewer found no new concrete defect in the bounded correction rereview.
It did not run tests, independently reproduce the installed smoke, or approve
staging/execution qualification. Reviewed builder SHA:
`5de0e8c7eb2f49f724338766c312f41a6bbda1fafb18d70cace49028caae3f34`;
tests SHA: `54d31ac9075f3e5f554c782bf8ddcd29223a2896de698f726176c0a77ad28fe0`.

Five focused methods passed in 0.051s before adding the permanent installed
configuration regression and guard-mutation method. The later nine-method
batch is recorded below only after terminal completion. It includes exact
projection positives/negatives, appeared-directory and inode substitution,
two in-memory guard bypasses, real installed configuration, prior package-cwd
regression, supported-framework attestation shapes and Vitest four-role replay.
These last two are integration regressions, not native private Flutter roles.

Terminal session 97195: **9 methods PASS in 99.830s**, exit 0, no skips/errors.
Command: `PYTHONDONTWRITEBYTECODE=1 python3 -B -m unittest -v`, from the external
bundle, with `test_reseal_builder.ResealContractTests.` prefixed to each method:

- `test_flutter_config_selection_binds_ancestor_and_nearer_absence`
- `test_flutter_config_selection_rechecks_insertion_during_capture`
- `test_flutter_package_config_projection_resolves_directories_exactly`
- `test_flutter_package_config_projection_refuses_hostile_inputs`
- `test_flutter_config_projection_guard_mutations_are_detected`
- `test_flutter_installed_package_config_projection`
- `test_flutter_package_cwd_and_full_identity_are_derived`
- `test_proof_runner_accepts_exact_supported_framework_command_shapes`
- `test_vitest_four_role_receipts_bind_the_canonical_reporter`

Original combined log:
`/tmp/brightpath-r124-pending-proof.MeXvL0/flutter-config-projection-focused-20260905.log`.
SHA-256: `4ab18f31acd5a15e5d3c95251650095ffb29489651e980890f6d70987d36853f`.
README SHA after its documentation-only addition:
`95f4a4c081f5a56167e85922d0b5185d4cd675937a705ed97a22289ef271af8f`;
unchanged dispatcher SHA:
`8d598fdd01e86419d3abfcd9b1f887901dd5bae7eeb080a74dcaff3df3f44c2e`.
These identifiers are not an approved four-member manifest.

## Remaining boundary

Fresh workspace/source staging, private SDK handling, all additional loader
configuration, executable caches and generated state, exact allowed startup
writes, independent source-to-report mapping, interruption and final-consumer
integration remain OPEN. No whole-bundle/B3/CI/S7 run is claimed by this change.
