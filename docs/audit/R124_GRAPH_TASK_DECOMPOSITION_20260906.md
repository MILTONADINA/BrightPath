# R124 concrete graph task decomposition

Continues `R124_GRAPH_DURABLE_HANDOFF_20260906.md`. This is engineering graph
infrastructure, not full setup, product completion or qualified sweep evidence.

## Scope and implementation

The graph imports six concrete setup tasks from its version-controlled policy:
GRAPH-TASKS, GRAPH-ADMISSION, GRAPH-EXECUTION, GRAPH-COMPLETION,
GRAPH-INTEGRATION and GRAPH-TOOL-PARITY. GRAPH-SETUP requires all six. Explicit
child priorities preserve the user's graph-first direction. Prerequisites and
hierarchy remain distinct; children cannot require their parent's completion.

`graph_tasks.py` validates exact declaration fields, mandatory setup population,
parent authority, intended file paths and complete trace references. References
must name existing source text; actual bytes enter graph identity/invalidation
and are rechecked before publishing the graph. Future output paths remain
intent, not produced artifacts or active write scope. Approval flags, commands,
unknown handlers, missing scope, unsafe paths and broken dependencies are refused.
All original Blueprint candidates/register records remain imported.

The existing GRAPH-SETUP handoff was explicitly released nonterminally. Its
checkpoint and two open findings remain retained. The selected GRAPH-TASKS child
inherits ancestor findings; checkpoint omission cannot hide them and conflicting
rewrites are refused. Rebinding retains ancestor history rather than replacing
it with the newest relationship alone.

## Verification

- Full five-module graph suite: **103 tests passed** in 21.501 seconds.
- Independent read-only rerun: **103 passed** in 21.748 seconds. No blocking
  structural/import or current parent-to-child inheritance defect found.
- Removing the mandatory-scope guard: the targeted test failed all six removal
  cases. Removing ancestor-finding observation: the targeted inheritance test
  failed. Both guards restored; both targeted tests then passed.
- Real primary-command projection and runtime executions passed after restoration.
- Lifecycle contract, spec traceability, gate-floor checks and scoped diff
  whitespace checks passed. Full CI/backend/Flutter/production batteries were
  not run for this increment.

Evidence directory: `/private/tmp/brightpath-graph-evidence.dmRZWV`.

- `task-catalogue-restored-green.log` — full aggregate.
- `task-scope-removal-mutant-red.log`, `task-inherited-findings-mutant-red.log`.
- `403f093e-360e-4404-a2a7-fa6994ca9ec5/` — projection log/result.
- `818a7f27-142c-4e7e-877e-31d51b65b85d/` — runtime log/result.
- `task-catalogue-revalidation.json` — changed-source parent observation.
- `task-catalogue-selected.json`, `task-catalogue-assigned.json` — actual child selection/assignment.
- `graph-tasks-checkpoint.json`, `task-catalogue-final-next.json` — checkpoint
  and fresh-process resume, preserving inherited findings.
- `task-catalogue-final-execution-status.json` — current local receipts and
  retained attempt inventory.

Graph: `23d2b6b52085a5b1f09185cafe903cc1911428dc14341230ba06e3149d240673`.
Binding: `4120ae1f8d2c78565c3dc4def2d227b94caee17e6f6fb1ba3200d8f79120f078`.
Current handoff: `096badc3-5dd5-4a2f-9536-6b1c0919c910`, owner `codex-main`,
node `GRAPH-TASKS`, sequence **1**. Prior parent handoff
`75ed497f-fcbb-4cca-91fd-59cd4dac5dc8` remains retained at released sequence 2.

## Required next engineering work

Resume the retained graph-selected GRAPH-TASKS handoff. Its remaining admission
gap needs an explicit, independently reviewed engineering bootstrap that can
validate the exact task evidence. General GRAPH-ADMISSION/GRAPH-COMPLETION work
currently depends on GRAPH-TASKS; do not require an unbuilt completion adapter
as its own prerequisite or manufacture a done flag to break the dependency.
Define the named authority/TCB and replay boundary proportionately; graph-local
engineering evidence cannot approve Blueprint product requirements or sweeps.

The task catalogue is therefore not admitted task-completion evidence. Parent
setup and all downstream deliverables remain open. Canonical Blueprint
reconciliation and legacy ledger recovery blockers remain unchanged. No audit
state, repeat counter, production deployment or Git promotion was changed.
