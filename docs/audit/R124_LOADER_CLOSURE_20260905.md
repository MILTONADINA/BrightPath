# R124 reachable loader closure — focused evidence

This records an author-run repair of REVIEW-0905-06 under INV-VERIFY-046.
It is not bundle approval, a qualifying launch receipt, a closed finding,
application verification, a clean sweep or shipping readiness.

## Change and independent review

The existing external builder now traverses reachable loader graphs, retaining
literal symlink edges and resolved target identities/bytes within independently
admitted roots. Missing/external/special inputs and true resolution loops
refuse. Ordinary package cycles and shared targets remain supported. Explicit
optional-root absence retains its parent's identity. Fixed Darwin aliases
accept relative and absolute target spellings while retaining literal evidence.

Exact mutation paths derive from all validated authored/reviewed plan groups.
They do not derive from receipt/toolchain claims. Every catalogue file retains
original bytes and stable inode/type/mode/link-count/ownership. Only these
reviewed in-place targets omit volatile size/mtime/ctime identity comparisons;
size is still measured during byte capture. Only the current RED mechanism may
have its reviewed unique old/new byte change. All inactive members retain
committed bytes. Closure is checked after mutation before the child, and after
exit before restoration; original bytes and retained inode must then return.

Independent read-only reviewer `protocol_admission_review_v2` identified two
draft defects: per-group timestamp normalization falsely invalidated later
groups, and literal-only Darwin alias comparison rejected this host's relative
aliases. The catalogue correction and normalized fixed-alias comparison were
rereviewed without another concrete defect in that bounded scope. A subsequent
small delta binds an absent optional root's parent identity and was separately
rereviewed with no concrete defect found. None of these
reviews is an exhaustive external-bundle certification.

## Focused verification

All commands run in external bundle directory
`/Users/milto/.Codex/projects/-Users-milto-Projects-BrightPath/masterpiece/r124-evidence-20260824/adjudication/fail-closed-reseal-20260904T040307Z/`
with `PYTHONDONTWRITEBYTECODE=1 python3 -B -m unittest -v` and the following
`test_reseal_builder.ResealContractTests` methods:

- `test_loader_graph_binds_transitive_targets_and_rejects_unsafe_edges`
- `test_loader_graph_resolves_dotdot_after_alias_and_binds_optional_absence`
- `test_loader_graph_accepts_real_darwin_aliases_without_unbinding_targets`
- `test_loader_optional_absence_binds_its_parent_identity`
- `test_linked_loader_two_group_plan_preserves_bytes_across_restoration`
- `test_loader_post_child_check_catches_changes_hidden_by_restoration`
- `test_loader_pre_child_check_refuses_before_running_substituted_source`
- `test_loader_window_guard_removal_mutations_are_detected`
- `test_proof_mutation_restores_only_the_admitted_inode_after_name_replacement`
- `test_vitest_four_role_receipts_bind_the_canonical_reporter`
- `test_deno_canonical_wrapper_binds_inputs_and_exact_runtime`
- `test_proof_receipts_resume_exactly_and_output_is_bounded`

Final focused batch: session 7859 TERMINAL exit 0, **12 tests PASS in 199.291s**,
with no failures, errors or skips. All four external member hashes were checked
again after completion and match the launch values below.
Raw output: `/tmp/brightpath-r124-pending-proof.MeXvL0/closure-final-focused-batch-20260905.log`.
Log SHA-256: `f93b646053664b249bdfe8884c515e96f19a5edc6e26e3220658fa6f277f8c5e`.

Earlier incremental results: linked single-group/final-decision path 1 PASS in
27.184s; two-group/post-child/inode tests 3 PASS in 66.957s; pre-child/guard-removal
tests 2 PASS in 68.300s; Deno/custom-receipt replay 2 PASS in 36.157s.
The first guard-removal run failed because the attack fixture also rewrote
later GREEN roles. The corrected attack rewrites only the deliberately
substituted input, isolating the pre-execution guard; both guard removals then
produce the expected `Refusal not raised` regression failures. The production
checks are restored throughout normal runs. Failed draft log is retained as
`closure-window-mutations-20260905.log`; corrected incremental output is
`closure-window-mutations-v2-20260905.log` in the same temporary log directory.

The two-group fixture executes eight real child processes with synthetic
framework-shaped reports, then revalidates the full proof set. It also rejects
an inactive catalogue file's byte change and an extra forged exemption path.
This is protocol integration evidence, not eight native Vitest assertions.
The single-group path separately exercises downstream FIXED_AT_HEAD decision
admission. Existing real native Vitest evidence remains separately documented.

## Exact source at final focused-batch launch

| External member | SHA-256 |
| --- | --- |
| README.md | 7a16c4ce883c1fa358ca9528c06e99cba7545089ae33c3659e492b7fc0e7d081 |
| reseal_builder.py | b543c4a803306e5d496cbb38e6dca0c4860cbf9b6ff55ed9c6d92a9970ff71aa |
| dispatch_reinspection.py | 8d598fdd01e86419d3abfcd9b1f887901dd5bae7eeb080a74dcaff3df3f44c2e |
| test_reseal_builder.py | 3a8aa25543f7cdb8212b717f7b2e6efe75c5c4935e0ad5c98fc36cbda154adf4 |

These hashes identify inputs, not an approved manifest. Direct unit imports
exercise source; they are not the committed `launch-protocol-tool` admission
route required for qualifying transition work.

## Remaining work

Finish clause-wide assertion-class review/repair for other supported frameworks
(REVIEW-0905-05) and native interruption/late-process coverage, then run the
settled external bundle's full battery and obtain proper source/bundle admission.
Actual installed workspace-graph scale/performance is not proved by these tiny
fixtures. Current-tree central B3/CI verification, complete Blueprint/register/
country-institution workflow reconciliation, R122 roll-forward, a fixed zero
anchor and two unchanged qualified repeats remain required. No application
scope reduction, commit, push, deployment or production-owner action occurred.
