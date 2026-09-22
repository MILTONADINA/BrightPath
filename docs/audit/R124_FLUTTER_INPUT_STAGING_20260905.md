# R124 Flutter catalogued-input staging

Progress under INV-VERIFY-046 / REVIEW-0905-09. This verifies an internal copying
component, not full inventory selection, a native execution receipt, a CLOSED
finding, a clean sweep or shipping readiness.

## Implemented

`_stage_flutter_catalogued_inputs` allocates a new unpredictable owner-private
root for each of the four proof roles through an admitted parent. It copies
an internal file/directory catalogue into disjoint workspace, SDK and pub-cache
namespaces. It has no public CLI, exclusion-file input or execution-success
field. Its result kind is `FLUTTER_CATALOGUED_INPUT_STAGING`.

`_flutter_copy_catalogued_file` streams a pinned source descriptor to an
exclusively created independent inode, checks source identity/bytes before and
after, and limits reads to the admitted size plus a sentinel byte. Growth
refuses before excess data is written. Destination executable mode and mtime
are preserved, preventing copy order from changing SDK bootstrap decisions.
Only independently recomputed package-config projections replace source bytes.

Directory creation uses retained handles; every root/child directory retains
its initial identity, owner and 0700 mode, including empty directories. Source
and projection revalidation precede final exact output checks. Transient full
directory metadata brackets the final tree/file rehashes, detecting late entry
insertion without pretending directory timestamps are immutable runtime state.

Interruption retains unsealed private residue and leaves originals unchanged.
The next call allocates a different root; there is no resume path. Symlink and
special-node inputs remain refused at this copying layer. Full SDK alias
support is still required before complete private runtime qualification.

## Evidence-driven inventory findings (not yet implemented as a selector)

The independent read-only inventory review identified constraints recorded in
`FLUTTER_PROOF_WORKSPACE_SPEC.md`:

- Git-only selection is invalid: ignored `.g.dart` parts are required by Drift
  database/DAO and generated SDK serializers. Test wrappers import integration
  test helpers outside the selected test file.
- Host tests read Android Gradle/manifests and iOS Runner/Xcode/Podfile/privacy
  source. Platform source cannot be omitted wholesale, while Pods, ephemeral
  output and signing credentials must not be imported as source.
- Dependency packages supply assets, fonts, shaders, native and hook source;
  default test asset building includes dev-dependency assets.
- SDK bin/cache contains required runtime/tool snapshots, engine artifacts and
  sky_engine source. Application-cache exclusions do not apply to it.
- The host Flutter-tester Dart registrant derives from package maps/graphs and
  dependency pubspecs. Omitting ambient `.flutter-plugins-dependencies` still
  needs native host-path proof and must not be generalized to device tooling.

Installed source references inspected by the reviewer include
`flutter_tools/lib/src/commands/test.dart:789`,
`flutter_tools/lib/src/test/test_compiler.dart:227`,
`flutter_tools/lib/src/flutter_plugins.dart:106`, and
`bin/internal/shared.sh:133` / `:273`. This is a bounded source investigation,
not a complete SDK audit or runtime demonstration.

## Tests and independent corrections

Final batch: **15 methods PASS in 0.745s**, exit 0, no skips/errors. Original log:
`/tmp/brightpath-r124-pending-proof.MeXvL0/flutter-catalogued-staging-focused-20260905.log`.
SHA-256: `24d97aa9dcde8e6fe85b84dd9df1eb555725531c23afe77ab19130958fe16159`.

Command in external bundle `fail-closed-reseal-20260904T040307Z`:
`PYTHONDONTWRITEBYTECODE=1 python3 -B -m unittest -v`, each method prefixed with
`test_reseal_builder.ResealContractTests.`:

- `test_flutter_catalogued_staging_is_fresh_and_preserves_exact_inputs`
- `test_flutter_catalogued_staging_rejects_source_and_destination_substitution`
- `test_flutter_catalogued_staging_rechecks_late_outputs`
- `test_flutter_catalogued_staging_detects_entries_added_during_final_rehash`
- `test_flutter_copy_refuses_growth_before_writing_beyond_the_pin`
- `test_flutter_catalogued_staging_interrupt_preserves_originals_and_cannot_resume`
- `test_flutter_copy_uses_retained_identity_and_refuses_aliases_and_overwrites`
- `test_flutter_catalogued_staging_guard_mutations_are_detected`
- `test_flutter_catalogued_staging_copies_real_sdk_and_generated_source`
- `test_flutter_config_selection_binds_ancestor_and_nearer_absence`
- `test_flutter_config_selection_rechecks_insertion_during_capture`
- `test_flutter_package_config_projection_resolves_directories_exactly`
- `test_flutter_package_config_projection_refuses_hostile_inputs`
- `test_flutter_config_projection_guard_mutations_are_detected`
- `test_flutter_installed_package_config_projection`

The real-source copy regression uses installed Flutter launcher/shared script,
Flutter-tools manifest/lock and BrightPath's generated app_database.g.dart.
It proves exact copied bytes, new inodes, permissions and preserved manifest/
lock time ordering, while original bindings remain unchanged. It does not run
that partial SDK copy. Four-role freshness tests likewise create four input
trees, not four completed native proof processes.

Three deliberately omitted staging guards (exact entries, source revalidation,
transient directory bracket) make the causal regressions fail with `Refusal
not raised`, not unrelated fixture errors. Existing two configuration guard
mutants are included separately. The first fixture draft used an invalid role
name; attack-reached assertions caught it, and it was corrected before the
passing runs. It is not counted as a copier defect.

Independent reviewer `protocol_admission_review_v2` found missing directory
mode/identity retention, unbounded growth and late-output windows. Corrections
and specific hostile tests were rereviewed. The final source-only delta review
found no new defect; the reviewer did not run this batch. No atomic filesystem
snapshot or complete runtime approval is inferred from that review.

Current source identifiers (not an approved manifest):

| Member | SHA-256 |
| --- | --- |
| README.md | 9e95c1c883b7fbeb145a28fac7c09d7a3d0b8a697133f9c88e76491e28712be7 |
| reseal_builder.py | c6a5f0f4d6ed1924b0f8bff0a27ac4b0e540b7834e461a00c83bb834905df9bf |
| test_reseal_builder.py | 9b10659f4218ce7184f17eb94df1976fc53880b485aaacca017be6d29d7bd62b |
| dispatch_reinspection.py | 8d598fdd01e86419d3abfcd9b1f887901dd5bae7eeb080a74dcaff3df3f44c2e |

## Next required work

Derive the complete inventory from trusted source/loader configuration, support
and prove admitted SDK aliases, stage the complete warm private runtime, and
enforce exact permitted startup writes. Then integrate reviewed per-role source
mutation, source-to-execution report mapping, process-group interruption and
final receipt consumption. No whole-bundle/B3/CI/S7 verification, commit, push,
deployment, zero anchor or repeat is claimed by this component.
