# R124 baseline-bound graph change proposals

Recorded 2026-09-06. Continues the retained GRAPH-ADMISSION handoff. This is
proposal preparation and conformance detection, **not** implementation admission,
full graph setup, product completion or a clean sweep.

## Implemented boundary — INV-VERIFY-052

The primary `scope-propose` command derives exact intended paths from the active
engineering task, checks handoff owner/sequence and execution exclusivity, and
returns a content-bound workspace baseline plus prospective before/after images.
It writes neither source nor the evidence database. An allowed dirty filename
is not permission to erase existing work: the proposed delta remains exact and
carries a separate independent-preservation-review requirement.

The baseline captures Git/root/common/index identity, HEAD, branch, local
configuration, ignore inputs, tracked files regardless of status flags and
non-ignored untracked files. Comparison retains outside additions/deletions,
unexpected in-scope content, index changes and visibility-control changes.
Case/Unicode aliases, symlink/hardlink write targets, ignored paths, generated
hand-edit targets and product/owner scope are refused. Global Git configuration
and exclusions are disabled for this explicitly bounded observer.

Independent review reproduced hidden `.gitignore` laundering, followed by the
case-insensitive macOS `.GITIGNORE` variant. Both now have retained failing and
passing regressions. All repository-local ignore controls are independently
enumerated even when ignored; noncanonical case variants are refused. Actual
repository execution also exposed ignored embedded-repository directory markers;
they are no longer mistaken for ignore files. Read-only hardlinked controls are
fingerprinted, while hardlinked write targets remain prohibited.

This is persistent Git-visible change detection inside the local OS/user/Git
trust boundary, not an OS sandbox. Ignored/outside files, transient reverted
changes, network effects and semantic damage in a reviewed delta are not proven
absent. Independent scope/preservation review and immutable activation are still
required; no proposal or comparison grants implementation/completion authority.

## Evidence

Eight-module graph suite: **163 tests passed in 70.457 seconds**. The independent
reviewer reran both proposal modules: **34 tests passed in 32.908 seconds**,
retested the retained uppercase-control reproduction, and found no remaining
concrete defect in the three corrected ignore-control/portability cases.
This bounded review is not approval of the unfinished admission adapter.

Retained evidence: `/private/tmp/brightpath-graph-evidence.dmRZWV`.

- `admission-ignore-red.log` / `admission-ignore-green.log`: original laundering
  regression before and after the fix.
- `admission-portability-red.log` / `admission-portability-green.log`: uppercase
  ignore control, ignored embedded repository and read-only hardlink regressions.
- `admission-full-tests-v3.log`: full 163-test passing run. Earlier failed and
  intermediate runs remain retained rather than overwritten.
- `admission-actual-proposal-v3.json`: successful actual primary-command proposal
  against 14,216 visible files, 1,026 dirty paths and 17 ignore-control files.
  These are baseline inventory counts, not completion percentages.
- `admission-proposal-input.json` / `admission-candidate-test.py`: prospective
  invalid-base64 negative test used by that proposal. It was **not applied**.

The real proposal names `scripts/masterpiece/test_graph_admission.py`, marks its
dirty-preservation review as required and returns both implementation and
completion authority as false. It remains historical evidence of the captured
baseline, not a reusable permission after subsequent source/workspace changes.

The obsolete projection assertion that treated newly implemented
`graph_admission.py` as a future file was changed to the still-future
`graph_execution.py`; future task output still does not count as an artifact.
Gate 41 includes all eight graph modules with a 163-test shrink floor. No full
backend/Flutter/production battery, commit, push or deployment was performed for
this graph-only increment.

The primary graph then selected and admitted fresh registered checks on the
settled source: projection attempt `09885243-b088-4fa6-acde-db0b35158e29`
(37 tests) and runtime attempt `46194362-2ed1-47d7-be28-bb52ffddcca7`
(126 tests in 66.299 seconds). Replay reported VERIFIED_LOCAL_CHECK for both
and no live process groups. Source binding:
`e3006accf5a608a16d6468544885296c5738cf654bf99a7d9a061882d96c57e7`.
Graph digest:
`85af527fde4d548a693658a8291d5eba099be386cc31a41b5642edb14317318c`.
Lifecycle verification (26 tests plus contract validator), spec traceability
(30 self-tests plus validator), gate-floor validation and scoped whitespace
checks also passed. None substitutes for canonical product evidence.

## Retained continuation

GRAPH-ADMISSION remains assigned to `codex-main`, handoff
`2850cdb0-219c-4163-804a-4ca40d114eec`. Preserve its history and parent findings.
Source changes require prerequisite evidence renewal and explicit rebind, not
discarding this successor or treating its old GRAPH-TASKS review as current.

That renewal was performed for this checkpoint: request
`8dbd15ea-d972-4b81-9d33-990edc551f36` retained the successor at sequence 2 and
all four historical setup findings. The separate reviewer authored
`admission-renewal-independent-review.json`, SHA256
`89bdba4ce39146d83a43a5cbb9f3b8de6d07fb76283bff52d74df303421a5eba`.
The primary command imported it as CURRENT_ENGINEERING_EVIDENCE for GRAPH-TASKS
only. Explicit same-task rebind advanced the preserved GRAPH-ADMISSION handoff
to sequence **3**, without implementation or completion authority. This review
does not complete the task whose proposal mechanism was implemented here.

Next implement actual independent proposal/preservation review import and a
durable exact-scope activation record, with negative/stale/overlap/crash evidence.
Then complete general task evidence, bounded execution, joined integration and
tool parity. A read-only proposal is not a completed GRAPH-ADMISSION task. Keep
GRAPH-TASKS bootstrap authority fixed; do not silently extend it to certify the
remaining setup, product scope, canonical Blueprint review or repeat sweeps.
