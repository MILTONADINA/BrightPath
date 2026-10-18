# R124 graph-controlled durable review handoff

Recorded 2026-09-06 UTC. Continues the primary-control checkpoint; this is not
end-to-end setup completion, product approval or a clean sweep.

## Implemented boundary

The primary graph now retains review/decomposition ownership and checkpoints in
the existing private evidence database. Assignment revalidates the selected node,
source binding and prerequisites under the execution lease. Mutations require
the exact owner, handoff ID and event sequence. Hash-linked history retains
findings across checkpoints, release and reassignment. Neither checkpoint text
nor release can mark a task complete. Source changes preserve ownership/history
and require explicit prerequisite review and rebinding.

The adapter has an empty write scope: review coordination is not product
implementation permission. It operates inside the private local evidence trust
boundary, not as authentication or a distributed job service.

Independent review reproduced a concurrent-read defect: a release between cursor
and record reads could produce a false corruption report. Explicit SQLite read
transactions now provide a consistent snapshot. Initialization also rejects
partial schemas/missing cursors and creates fresh schema within one transaction.
The three boundary regressions failed before their fixes and passed afterward.

## Evidence

All five graph test modules passed: **90 tests, no failures/errors/skips** in
12.003 seconds. The read-only reviewer independently reran all 90 successfully
in 11.873 seconds, confirmed the reproduced defects were addressed, and found
no additional concrete blocking issue in this bounded integration.

Retained evidence directory: `/private/tmp/brightpath-graph-evidence.dmRZWV`.

- `handoff-boundaries-red.log`: pre-fix boundary regressions.
- `handoff-restored-green.log`: restored full 90-test aggregate.
- `cbab136b-337f-4098-942d-4208735a6bc1/`: real primary-command projection receipt/log.
- `b4659a26-2741-492b-ac16-97fb89e2afd7/`: real primary-command runtime receipt/log.
- `graph-setup-checkpoint.json`: checkpoint submitted through the primary command.
- `handoff-final-next.json`: fresh-process `RESUME_HANDOFF` with retained checkpoint.
- `handoff-final-execution-status.json`: both local checks verified, ten attempts
  retained, no live process groups. The additive upgrade preserved old attempts.

Graph hash: `35292b6734ddc713ea68691679b6d079cd1c799e481a64d1e27cd730ded3476d`.
Source binding: `1d359cb4d4840f21e90d1916de26d0ddb68b530e9871d6abfa1dcc3d877e41ff`.
Active node: `GRAPH-SETUP`; owner: `codex-main`.
Handoff: `75ed497f-fcbb-4cca-91fd-59cd4dac5dc8`; checkpoint sequence: **1**.

These local receipts supersede prior graph-local checkpoints for this source
binding only. Temporary evidence must be retained/archived before reuse.
The complete CI, backend, Flutter and production batteries were not run here.

## Graph-selected continuation and remaining gates

Run `engineering_graph.py next --evidence-dir` with the directory above and
resume the retained handoff. Review/specify concrete implementation admission,
write scopes, validated completion adapters and a joined end-to-end graph path.
Distinguish owner-approved engineering workflow changes from unapproved imported
product requirements; do not manufacture approval to make scheduling progress.

Blueprint reconciliation remains INCOMPLETE. Canonical convergence validation
still rejects legacy ledger keys (missing `bootstrap`, extra `migration`).
Those governed recovery tasks remain visible; this increment changes neither
canonical audit state nor sweep counters. Product implementation dispatch and
full setup remain OPEN. No production or Git promotion was performed.
