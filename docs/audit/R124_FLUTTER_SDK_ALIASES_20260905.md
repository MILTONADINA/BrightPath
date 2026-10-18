# R124 Flutter SDK alias staging

Component progress under INV-VERIFY-046 / REVIEW-0905-09. No complete SDK
inventory, native proof receipt, CLOSED finding, clean sweep or shipping claim.

## Implemented

The reachable-closure helper can export its exact ordered rows on explicit
request. Default bindings remain unchanged; exported count and digest must
match the existing canonical binding. `_flutter_alias_catalogue` captures
literal source links, identities, real targets and reachable subtrees.

Intermediate directory aliases discovered while resolving a file become new
seeds until subtree enumeration reaches a fixed point. Merely recording that
edge would miss the target directory's other descendants. Non-convergence
beyond 128 expansion passes refuses. Missing/external/special targets and
symlink-resolution loops refuse; ordinary directory traversal cycles remain
finite graph edges.

The catalogued stager now accepts an internal `source_aliases` tuple. Every
reachable target file and directory must belong to the copying catalogue.
Private links are exclusively created through retained parent handles with
derived relative targets. They can flatten original chains, while preserving
both original and projected edges in the mapping. They never point back to
the shared source namespaces.

A staging-only graph validator checks physical entries and exact alias text,
identities and resolved targets. Later alias rereads and transient directory
metadata checks detect substitution after the graph scan. The existing generic
publication-tree validator is unchanged and continues to refuse symlinks.

## Real installed evidence

Read-only inspection found **17 SDK symlinks**: 15 Darwin framework links,
`.claude/skills` and one web_ui test-file link. The native-input regression
captures all 17 with the actual resolver, then copies the complete target
subtree of one **92 MB Darwin framework**, including its five file/directory
aliases. Copied links resolve beneath the private root, file bytes and directory
entries agree with the original resolved targets, and the original selected
source graph remains unchanged afterward.

This tests filesystem resolution, not Flutter engine/framework loading or
arbitrary consumers of literal `readlink` text. Full native-loader compatibility
must still be demonstrated using the complete staged runtime.

## Verification

Final batch session **75032 TERMINAL0: 25 methods PASS in 1.761s**, no skips or
errors. Original log:
`/tmp/brightpath-r124-pending-proof.MeXvL0/flutter-sdk-alias-final-focused-20260905.log`.
SHA-256: `e4dac11702f96a2ab5daab6e91b7c3865c77662f4b573a291a928247ec5606d4`.

Command: `PYTHONDONTWRITEBYTECODE=1 python3 -B -m unittest -v` from the external
bundle `fail-closed-reseal-20260904T040307Z`. It runs all 15 methods listed in
`R124_FLUTTER_INPUT_STAGING_20260905.md`, plus the following methods, each
qualified by `test_reseal_builder.ResealContractTests.`:

- `test_flutter_alias_staging_preserves_chains_and_real_target_subtrees`
- `test_flutter_alias_staging_refuses_incomplete_targets_and_unsafe_aliases`
- `test_flutter_alias_staging_rejects_original_private_and_late_alias_swaps`
- `test_flutter_installed_sdk_alias_graph_and_framework_staging`
- `test_flutter_alias_target_coverage_guard_mutation_is_detected`
- `test_flutter_alias_directory_cycles_are_finite_without_resolution_loops`
- `test_loader_graph_binds_transitive_targets_and_rejects_unsafe_edges`
- `test_loader_graph_resolves_dotdot_after_alias_and_binds_optional_absence`
- `test_loader_graph_accepts_real_darwin_aliases_without_unbinding_targets`
- `test_loader_optional_absence_binds_its_parent_identity`

The target-coverage mutant removes only the required target-file admission
guard. The incomplete-intermediate-subtree regression then fails with `Refusal
not raised`, with no fixture errors. Its fixture deliberately includes the
needed directories and omits only the descendant file. An earlier fixture
omitted a directory too and failed its expected-error regex; that draft was
corrected, not counted as a code defect. The earlier native-input method passed
even in that two-method diagnostic, but only the final aggregate is claimed
for the settled component source.

Independent read-only policy/implementation review by
`protocol_admission_review_v2` found no additional concrete code defect within
the alias scope, including fixed-point expansion. It clarified resolution loops
versus directory traversal cycles and corrected documentation about creation
checks versus the post-population metadata bracket. The reviewer did not run
the tests or approve complete inventory/runtime qualification. Subsequent
causal fixture, cycle and guard-mutation test additions are author-verified.

Current builder SHA:
`567fc351c628667bdcbee9a32fa0f030d0b54b8f656c6041ded8986963d9cc25`.
Tests SHA:
`7163712b8b02d2347da47f86ed80241452494f11e532e07950469abe1b5f1771`.
Unchanged dispatcher SHA:
`8d598fdd01e86419d3abfcd9b1f887901dd5bae7eeb080a74dcaff3df3f44c2e`.
These are source identifiers, not an approved protocol manifest.

## Next required work

Derive the complete trusted workspace/dependency/SDK inventory, including
ignored generated source, selected loader configuration and include closure,
without importing application compiler/hook/native-asset caches. Stage the
complete warm runtime; prove exact permitted startup writes and native loader
compatibility. Then integrate reviewed private mutations, source-to-report
mapping, process interruption and final receipt consumers. No expensive full
bundle/B3/CI/S7 run, commit, push, deployment, zero anchor or repeat is claimed.
