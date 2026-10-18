# R124 graph construction order and verification scope

Continues GRAPH-ADMISSION handoff
`2850cdb0-219c-4163-804a-4ca40d114eec`, starting at sequence 7.
This is a reviewed engineering-control construction correction under the
owner's graph-setup direction, not a graph-issued product implementation scope.
The prior exact two-file activation remains closed and is not reapplied.

## Findings and correction — INV-VERIFY-052

- `GRAPH-WORKFLOW-COMPLETION-ORDER`: equal priorities selected admission again
  while the completion consumer needed to finish it remained unbuilt. The
  catalogue now gives completion construction priority 150, versus admission
  149. Selection still preserves active handoff ownership and requires explicit
  coordination release; no completion receipt or transfer is manufactured.
- `GRAPH-WORKFLOW-TASK-SCOPE-COMPLETENESS`: each of the six setup children now
  declares finite supporting specification, test, primary CLI, worker, CI and
  verification paths. Independent review additionally identified the bounded
  runner as a necessary exact supporting path for measured budget maintenance.
  The runner's timeout is unchanged. Future repair/completion/execution modules
  remain intended work, not existing artifacts or evidence.
- Registration proof must use runtime-executable handlers. Independent review
  found that collecting all worker handlers allowed a module moved into an
  unreachable handler to appear covered. A retained outer canary reproduced
  that false green; collection must instead follow the runtime-admitted graph
  registry and refuse both removed and unreachable registrations.

The two original regressions failed before the catalogue correction. Their
output is `workflow-construction-red.log` in the retained private evidence
store `/private/tmp/brightpath-graph-evidence.dmRZWV`. The independent discovery
counterexample is retained as `workflow-orphan-discovery-red.log`.
The CI test shrink floor rises from 194 to 197; no test or assertion was removed
to obtain green. The normative clause and graph construction contract were
updated with the change.

Independent follow-up confirmed that the exact orphan-handler counterexample
now fails and all four focused correction tests pass (0.416 seconds in the
reviewer's run). The correction collects only runtime-admitted check IDs and
tests removal plus unreachable-handler relocation for every existing declared
test module. Root's corresponding four-test output is retained as
`workflow-orphan-discovery-green.log`.

An intermediate catalogue edit duplicated an existing runner path. The primary
command refused it before launching an attempt; the duplicate was corrected,
not suppressed. The completed intermediate registered runs
`abc4bca2-dc39-432a-b5ba-9c535aed983d` (39 tests) and
`eb62452c-e693-4679-8e9d-518262fb6644` (158 tests, 169.311 seconds) preceded
the orphan-handler correction and are historical, not current-source proof.

Spec traceability passed with 238 clauses and 66 gates, including 30 validator
self-tests; the unenforced count remained 24. Gate-floor, lifecycle-contract,
shell-syntax and scoped whitespace checks passed. No general task completion
was admitted by these results.

After the independent discovery correction review, the current registered
projection `643773d5-0410-44c9-bfdf-3158426a4306` passed 39 tests and runtime
`0be86151-e6ca-4a02-982f-2b14f2545c9b` passed 158 tests in 169.579 seconds:
197 tests total. The lifecycle hostile suite additionally passed all 26 tests.
These are engineering-check receipts, not independent completion admission,
canonical product verification or a qualifying sweep. Future source changes
invalidate them normally.

## Boundary and remaining work

This does not implement general task completion or failed-change repair.
`GRAPH-WORKFLOW-REPAIR-REACHABILITY` remains the next substantive correction:
ordinary admission still requires resumable green prerequisites and cannot
authorize the change needed to repair a failing approved change. Preserve its
accepted original scope, exact baseline, current owner and retained failed
attempt; require a separately reviewed repair capsule and diagnosis. Missing
origin, unexplained outside drift and unauthorized scope expansion must refuse.
Only fresh passing verification may unlock completion. The general completion
consumer must verify its own independent evidence without requiring itself
already complete; the fixed GRAPH-TASKS bootstrap must not expand to cover it.

Independent repair-design review identified two required implementation cases:
repair-mode validation must cover request, review import and every observation,
not just scope creation (ordinary eligibility during replay would restore the
deadlock). A malformed test-module discovery can terminate without result.json
and is currently recorded INDETERMINATE while the verifier remains healthy.
Handle diagnosable terminated attempts explicitly; do not equate them with a
live/unverifiable process group or promise that an unchanged retry repairs code.
The OS/interpreter/executing verifier remain the declared local TCB. Missing
origin or destroyed authority requires explicit recovery, not fabricated PASS.

The completed independent design review further requires:

- An immutable root/parent repair lineage. A second repair names the immediately
  preceding accepted, closed scope and retains all failures; it must not pick
  an arbitrary historical after-image or restore the root's obsolete baseline.
- Original task paths are only an inherited ceiling. Intersect with current
  declarations, and independently authorize each repair delta against its
  diagnosed criterion; an unrelated feature cannot borrow repair permission.
- Validate retained failures as failures, including selected/latest attempt,
  source/check identity and report/diagnostic bytes. Never apply the success-only
  validator or infer causation from a FAILED label. New attempts/findings revoke
  a pending repair witness.
- For legacy origins, locate the exact originating graph hash among validated
  handoff base/rebind snapshots, not merely the latest handoff graph. Absence
  requires explicit recovery refusal.
- Invalid graph construction can fail before the runner creates any attempt.
  Either add a separately bounded retained-authority recovery observation with
  raw workspace/error evidence, or explicitly report this unsupported recovery
  boundary. A FAILED-only adapter cannot claim complete end-to-end recovery.

Closing tests must include two successive failed repairs, identical predicate
replay through request/import/observe, failure provenance and scope-expansion
refusals, missing-result discovery failure and invalid-graph/no-attempt recovery.

Bounded execution, both joined success/recovery paths, tool parity, all six
independently evidenced children, product conformance, canonical verification,
zero anchor and two qualifying unchanged repeats remain open. No production
action, branch mutation, sweep-counter change or product verification is claimed.
