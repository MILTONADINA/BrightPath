# R124 evidence-driven engineering task progression

Recorded 2026-09-06 UTC. Continues the graph task-decomposition checkpoint.
The primary graph has now admitted actual scoped GRAPH-TASKS evidence and
selected GRAPH-ADMISSION. Full setup, product conformance, canonical recovery
and clean sweeps remain open.

## Implemented boundary

`graph_bootstrap.py` is a fixed GRAPH-TASKS-only engineering adapter. It retains
requests and immutable responses in the existing private evidence database.
Requests bind nonce, reviewer/owner, current handoff head/sequence, all retained
setup findings, graph/source binding, exact registered check attempts, four
criterion IDs and explicit authority exclusions. Response import pins both the
request and the actual independently authored artifact, then replays the current
checks, source and history. Pending/negative/stale/substituted/incomplete review
cannot unlock tasks. Later contrary findings invalidate admission.

This is operator-attested independent engineering review within the named local
OS/user/interpreter TCB, not authenticated reviewer identity, signed product
authority or canonical Blueprint/sweep evidence. The separate reviewer actually
inspected the source, retained receipts and handoff history and authored the
artifact; the implementing agent did not manufacture it.

The controller checks current prerequisites even if source hashes are unchanged,
excludes the scoped evidenced task from selection, and requests explicit release
of its existing coordination. It does not clear ownership or findings itself.

Independent review reproduced a renewal defect: a successor's required rebind
immediately invalidated its renewed prerequisite review. The corrected adapter
replays the whole post-request event chain and permits only same-task rebinds to
the exact reviewed graph/source and nonterminal release. Checkpoints, new
findings, missing history and unreviewed bindings still revoke evidence. The
regression now covers renewal, actual rebind, controller resume, and later
checkpoint revocation. Successor ownership is retained during prerequisite repair.

## Evidence

Six-module aggregate: **129 tests passed** in 36.262 seconds. Independent rerun:
**129 passed** in 36.457 seconds, with the reproduced defect addressed and no
additional blocking defect found in the reviewed delta.

Retained directory: `/private/tmp/brightpath-graph-evidence.dmRZWV`.

- `bootstrap-final-green.log`: full restored aggregate.
- `bootstrap-renew-rebind-red.log`: reproduced pre-fix renewal failure.
- `bootstrap-finding-inventory-mutant-red.log`: isolated-process suppression of
  retained findings made the successor-finding regression fail; source files
  were not mutated by this behavioural canary.
- `3f4457cf-e43a-40b9-b435-c1bb0d5cdd96/`: real projection receipt/log, 37 tests.
- `b526b31b-6f4a-44bb-b6d3-b92722bab9b1/`: real runtime receipt/log, 92 tests.
- `bootstrap-request.json`: actual retained review request.
- `bootstrap-independent-review.json`: separately authored four-criterion review.
- `bootstrap-admitted-next.json`: primary graph requests explicit release.
- `bootstrap-successor-next.json`, `bootstrap-successor-assigned.json`: real
  graph-selected GRAPH-ADMISSION handoff.
- `graph-admission-checkpoint.json`, `bootstrap-final-next.json`: checkpoint and
  fresh-process RESUME_HANDOFF.
- `bootstrap-final-status.json`: final current scoped engineering admission.

Graph digest: `f30adf73701575c53a53a97f77e762f726c7d8aa534667a3eb6e2c547a0cae45`.
Source binding: `4bfa9afc7d44f47b4ac38eef2f49960fa698072438ec432b5bb96d710885d31c`.
Review request: `a9c877ac-5f96-4dbf-b994-9e7a06f1bf33`.
Request digest: `9519e0051cdae0a127ceb0a1a400ca34a30c544fae9b9f5a479dfb1dca825326`.
Independent artifact SHA256:
`961ea41f87e36d3e224e09e25f9af9ca338c72eb542c0e4aa0e655a69ae1973f`.

The actual primary `bootstrap-record` command returned
CURRENT_ENGINEERING_EVIDENCE for GRAPH-TASKS only. After explicit coordination
release, `next` selected GRAPH-ADMISSION with implementation/completion authority
still false. Its durable handoff is `2850cdb0-219c-4163-804a-4ca40d114eec`, owner
`codex-main`, sequence **1**. A fresh process resumed it, with both broader parent
findings retained; bootstrap admission remained current after the successor's
ordinary checkpoint. The historical GRAPH-TASKS bootstrap finding remains in
retained history and is explained against scoped present evidence by the review,
not overwritten or silently deleted.

Lifecycle-contract, spec-traceability, gate-floor and scoped whitespace checks
passed. The complete CI/backend/Flutter/production batteries were not run for
this increment. Sixteen local attempts are retained, with no live process groups
at final check. Branch and HEAD remained `chore/masterpiece-r124` and
`1906d120d317b0ad9e0271e5b0ea7b8a270131cb`; no commit/push/deployment occurred.

## Graph-selected continuation

Resume GRAPH-ADMISSION from the retained directory. Implement exact reviewed
write ownership and admission with dirty-tree preservation, bounded inputs,
authority refusal and independent hostile/joined evidence. Distinguish actual
sandbox enforcement from preflight/post-change detection within the local TCB.
When source changes, preserve this successor while renewing affected GRAPH-TASKS
checks and review, then explicitly rebind. Do not discard it merely to refresh
a prerequisite. No bootstrap receipt can approve product scope, deployment,
Blueprint reconciliation or a zero/repeat sweep.
