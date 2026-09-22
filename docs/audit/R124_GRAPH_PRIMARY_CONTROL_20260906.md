# R124 primary graph controller and canonical authority adapters

This continues `R124_ENGINEERING_GRAPH_RUNTIME_20260906.md`. Owner direction:
**the graph must drive everything**, not coexist as an advisory side tool.
End-to-end setup is still OPEN; this checkpoint does not claim otherwise.

## What changed

`scripts/masterpiece/engineering_graph.py` is now the primary entry point:
`next` selects registered verification, failed-check repair, existing-execution
observation or graph-eligible review/decomposition; `init`, `run` and
`execution-status` delegate to bounded local execution. `GRAPH-SETUP` explicitly
prioritizes the owner's current workstream. Owner nodes and generic gate nodes
are excluded from ordinary handoff selection. Review selection never grants
implementation or completion authority; `next` is not a reservation.

`graph_authorities.py` calls the existing canonical validators. Blueprint
admission requires current-source process replay, followed by anchor-mode
reconciliation using only the replay-derived receipt digest. Convergence
requires canonical state/history replay, current clean audit-input equality and
current qualification validation when repeats exist. Each admitted authority's
full source fingerprint is checked again before publishing results, including
bound source files not represented by graph document nodes. Historical evidence
cannot certify a changed checkout. No state transition or reviewer launch occurs.

Authority evidence with unresolved graph predecessors remains
`EVIDENCED_WITH_GRAPH_GAPS`; it cannot silently mark predecessors complete.
The primary controller itself is a source dependency of every work node, so
changing its selection logic invalidates downstream work.

The shared agent adapters require graph selection at coherent work boundaries.
Existing checks, repair loops and canonical sweep tools are subordinate
executors, not alternative global work planners.

## Verified evidence

The focused aggregate ran **67 tests successfully**:

```sh
PYTHONDONTWRITEBYTECODE=1 python3 -B -m unittest scripts.masterpiece.test_engineering_graph scripts.masterpiece.test_engineering_graph_runtime scripts.masterpiece.test_graph_authorities scripts.masterpiece.test_graph_controller
```

The read-only reviewer independently reran all 67 successfully and found no
additional blocking issue in the reviewed deltas. Positive canonical-authority
fixtures test delegation only; they are not real approval or convergence.

Actual primary-entry execution followed the graph's emitted selection:

```sh
python3 -B scripts/masterpiece/engineering_graph.py next --evidence-dir /private/tmp/brightpath-graph-evidence.dmRZWV
python3 -B scripts/masterpiece/engineering_graph.py run --evidence-dir /private/tmp/brightpath-graph-evidence.dmRZWV --task GRAPH-PROJECTION
python3 -B scripts/masterpiece/engineering_graph.py next --evidence-dir /private/tmp/brightpath-graph-evidence.dmRZWV
python3 -B scripts/masterpiece/engineering_graph.py run --evidence-dir /private/tmp/brightpath-graph-evidence.dmRZWV --task GRAPH-RUNTIME
python3 -B scripts/masterpiece/engineering_graph.py next --evidence-dir /private/tmp/brightpath-graph-evidence.dmRZWV
```

Final selection: `GRAPH-SETUP`, `REVIEW_OR_DECOMPOSE`, no implementation or
completion authority inferred. Both local checks are currently verified;
eight attempts are retained and no live process groups are reported.

Final local binding:
`3d5ed75e3cb4be4ca2192106185292b291b77c1aad31ae0862b06163adfe0e31`.
Retained directory: `/private/tmp/brightpath-graph-evidence.dmRZWV`:

- Projection: `3eb2e4d3-9792-4138-92b2-46076f20cdc9/output.log` and `result.json`.
- Runtime/authority/controller: `d763bad1-f9c1-4f33-bfc9-be1e50fee26a/output.log`
  and `result.json`.
- Primary selection and receipt revalidation: `primary-final-next.json`,
  `primary-final-status.json`.
- Removing current-input equality produced the expected failing historical-zero
  regression: `authority-current-input-mutation-red.log`; restored 59-test
  intermediate aggregate: `authority-restored-green.log`.
- The primary-controller impact regression failed before its missing consumer
  edges were added: `primary-controller-impact-red.log`; corrected 67-test
  aggregate: `primary-controller-restored-green.log`.

`node scripts/check-masterpiece-lifecycle.mjs`,
`node scripts/check-spec-traceability.mjs`,
`node scripts/check-gate-floors.mjs` and scoped `git diff --check` passed.
The complete CI/backend/Flutter/product batteries were not run in this increment.

## Real authority blockers, not simulated passes

The actual `authority-status` returned nonzero with no admitted evidence:

- Blueprint reconciliation remains INCOMPLETE, so semantic review and the
  ordinary detector sweep are not admitted.
- Canonical audit ledger validation reports missing `bootstrap` and extra
  `migration` keys. This is the existing governed ledger-recovery work, not
  permission to hand-edit the ledger into a passing shape.

Neither local checks nor graph migration advances a zero anchor or repeat.
The temporary evidence directory must be retained/archived before later reuse.

## Immediate graph-selected continuation

Stay on `GRAPH-SETUP`. Implement durable product-task handoff, checkpoint and
resumption with explicit inputs, write scope, authority and admitted completion
evidence. Preserve failed/interrupted findings. Decompose the remaining setup
into executable graph tasks and connect concrete product requirements/tests/
signals/recovery without fabricating missing links. Then exercise a complete
representative work path through existing canonical authorities and obtain a
fresh integration review. Until then, not every workstream is operationally
graph-controlled, and setup MUST NOT be called complete.

Preserve the all-country/institution/Blueprint scope and the original R122 →
current-tree recovery → full central battery → zero anchor → two unchanged
qualified repeats goal. No commit, push, deployment or production-owner action
was performed. Product BFF work remains paused at its previously recorded
unverified final wrapper checkpoint.
