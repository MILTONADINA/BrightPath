# Graph-driven engineering contract

Owner direction: use graph engineering, not a repeating loop as the primary
work planner. This extends MASTERPIECE_WORKFLOW; it does not replace approved
requirements, Blueprint reconciliation or the existing qualification authority.

The graph MUST drive every engineering workstream, including its own setup,
specification challenges, product implementation, review, verification, recovery,
central validation, sweeps and release handoff. Executors and repair loops are
subordinates. The primary entry point is `engineering_graph.py`; a helper's
successful run cannot select unrelated next work or grant additional authority.
Use `next --evidence-dir ...` at each coherent work boundary. It must derive
selection from current evidence and prerequisites, expose repair/retry work,
and keep owner actions non-dispatchable. A review/decomposition handoff does
not authorize implementing an unapproved requirement.

### Completion-driven graph execution (INV-VERIFY-052)

The owner's explicit completion-driven timing decision supersedes every earlier
elapsed completion cap for graph work, including the historical numeric caps
recorded below. `GRAPH-PROJECTION` has no elapsed execution deadline.
`GRAPH-RUNTIME` has no elapsed execution deadline. Production graph processes
wait for completion, actual failure or explicit cancellation; elapsed time alone
must never abort a worker, module, publication, collector, renderer startup,
toolchain inspection, Git/census probe, generated operation or protocol/detector
child. The closed Python worker registry and current protocol timeout metadata
use `None` (JSON `null`), with no implicit numeric fallback. Historical numeric
receipts remain historical and cannot stand in for current-policy evidence.

Retain output/file/inventory limits, fixed concurrency, polling, complete-result
validation, source/control freshness, independent review and visible live/stale
state. Explicit cancellation and actual errors still trigger owned-process
cleanup; cleanup grace periods and HTTP/UI responsiveness assertions are separate
contracts and remain enforced. Never admit partial work, silently retry failure,
or infer health or success solely from process presence. Tests must prove that
crossing the former deadline does not cancel healthy work and that explicit
cancellation still rejects late results and preserves process fencing.

For this pre-anchor correction, TASKS owns the exact combined implementation of
its already declared parser/history/runtime/worker/execution support paths,
their existing declared tests, this normative amendment and the finite DASHBOARD
supporting-path additions in `engineering-graph.json`. This prospectively amends
the earlier declaration-only TASKS purpose for this correction; it does not grant
directory-wide writes, change task order or complete any task. DASHBOARD separately
owns the remaining declared dashboard, publication, protocol, generated-operation
and probe supervisors and their tests. Each actual implementation still requires
its exact independent scope review and current joined checks. Reviewed pure
history/syntax reuse retains the exact-input and fresh-current-evidence boundaries
specified below; this timing amendment does not broaden cache authority.


## Graph and execution semantics

- Nodes represent source artifacts, Blueprint candidates, requirements,
  acceptance criteria, engineering tasks and gates. Preserve the complete
  canonical candidate/register populations, including unapproved legacy profile
  labels; importing a label never approves a smaller shipping scope.
- `requires` edges point from dependent work to its prerequisite and form a DAG.
  Reject duplicates, dangling endpoints and cycles before selecting work.
  `derived_from`, `implements`, `verifies`, `observes` and `recovers` are typed
  traceability relations, not implicit completion or scheduling permission.
- Source availability only proves bytes can be read. It never proves a
  requirement, test, artifact or production deployment is correct. A ready
  requirement is ready for review, not automatically approved for implementation.
- Work is eligible only when its declared prerequisites are satisfied and its
  authority is in scope. Owner-gated work stays visible but cannot be dispatched.
  Missing trace links and undecomposed package dependencies remain explicit gaps;
  absence must not be interpreted as independence or permission to execute.
- Fingerprint each node's payload, outgoing relations and source bindings.
  Changes invalidate that node and every dependent/consumer reachable through
  the declared relations; cycles in traceability are allowed and traversed with
  a visited set. Scheduling cycles are not. Structural changes/removals use both
  the old and new graph so deleting an edge cannot erase its previous impact.
- Local DETECT → CLASSIFY → SPECIFY → FIX → VERIFY → RECORD loops repair a
  selected node and its affected class. The graph determines the next eligible
  work and propagates changed evidence. Unknown effort means no critical-path
  duration/percentage estimate, not zero remaining work.
- Do not introduce a second `done` flag or accept a JSON `PASS` as proof. Durable
  completion adapters must revalidate existing source-bound independent receipts.
  The product planner admits only source availability, no product completion.
  `REVIEWED_SCOPED_EXECUTION` admits the separately reviewed setup, Blueprint
  documentation and closed typed product paths specified below. D1 document
  preparation may precede semantic approval under its exact specification
  contract; product implementation requires current canonical semantic evidence.
  Neither scope admission nor a registered local check supplies deployment,
  semantic approval, release or sweep authority.

## Current implementation boundary

`scripts/masterpiece/engineering_graph.py` imports the full current Blueprint
candidate manifest, product register and declared delivery packages. It validates
typed links/DAG structure, reports an ordered frontier and owner/dependency/gap
blockers, emits a content-addressed graph and computes change impact against a
previous snapshot. Package prerequisites describe completion order. Static
workflow setup uses the version-controlled `engineering-graph.json` catalogue;
Blueprint reconciliation uses its separately version-controlled, deterministic
generated catalogue. Both must be decomposed into reviewed vertical tasks before
automated dispatch, so the coarse D1 → D3 relationship must not prevent
authorized independent review.
The planner does not run arbitrary commands, mutate the audit ledger, invent
country/institution mappings, approve source prose, or advance sweep counters.

```sh
PYTHONDONTWRITEBYTECODE=1 python3 -B scripts/masterpiece/engineering_graph.py status
PYTHONDONTWRITEBYTECODE=1 python3 -B scripts/masterpiece/engineering_graph.py snapshot
PYTHONDONTWRITEBYTECODE=1 python3 -B scripts/masterpiece/engineering_graph.py impact --previous /absolute/path/to/prior-snapshot.json
PYTHONDONTWRITEBYTECODE=1 python3 -B scripts/masterpiece/engineering_graph.py authority-status --review-round /absolute/path/to/canonical-review-round
PYTHONDONTWRITEBYTECODE=1 python3 -B -m unittest scripts.masterpiece.test_engineering_graph scripts.masterpiece.test_engineering_graph_runtime scripts.masterpiece.test_graph_authorities scripts.masterpiece.test_graph_controller scripts.masterpiece.test_graph_handoffs scripts.masterpiece.test_graph_bootstrap scripts.masterpiece.test_graph_workspace scripts.masterpiece.test_graph_admission scripts.masterpiece.test_graph_scopes scripts.masterpiece.test_graph_feature_semantics scripts.masterpiece.test_graph_reservations scripts.masterpiece.test_graph_completion scripts.masterpiece.test_graph_dashboard scripts.masterpiece.test_graph_execution scripts.masterpiece.test_graph_integration scripts.masterpiece.test_graph_product_tasks scripts.masterpiece.test_graph_product_declarations scripts.masterpiece.test_graph_product_execution scripts.masterpiece.test_graph_blueprint_capture scripts.masterpiece.test_graph_blueprint_initial scripts.masterpiece.test_graph_product_compact scripts.masterpiece.test_graph_product_generated scripts.masterpiece.test_graph_generated scripts.masterpiece.test_graph_agent_topology scripts.masterpiece.test_graph_agent_execution scripts.masterpiece.test_graph_ge_bridge scripts.masterpiece.test_graph_git_publication scripts.masterpiece.test_control_plane scripts.masterpiece.test_detector_contract
```

Snapshot output is explicit JSON on stdout; no state is silently written.
Malformed/missing sources fail nonzero. A valid but incomplete graph reports
its gaps and cannot be used as release or code-convergence evidence.
`authority-status` is read-only and returns nonzero when either canonical
authority cannot be admitted. Omitting `--review-round` does not invent a review
location or approval. An admitted review covers only `BLUEPRINT-SEMANTICS`;
convergence receipts remain attached to their exact ZERO/REPEAT nodes, with any
unresolved graph predecessors still visible. The local runtime's second check
also executes these adapter tests. Positive authority fixtures test delegation
only; they are never described as real qualifying evidence.

### Run and resume registered local checks

Create a private directory with `mktemp -d` outside the repository, then use its
printed absolute, symlink-resolved path as `--evidence-dir`. Retain that path
across sessions; do not initialize a new directory merely because a command
takes time. Initialization refuses to overwrite an existing attempt database.

That private directory MUST live on a location that survives reboots and is
never subject to operating-system temporary-file cleaning; on macOS it MUST NOT
be under `/private/tmp` or `$TMPDIR`, and a directory under
`~/Library/Application Support/<project>/` with mode `0700` satisfies this. The
store's storage identity is the attempt database file's canonical path and
inode, so a copied or re-created store is not adoptable: losing the directory
loses all retained evidence, and no later command can reconstruct it. Its
recorded `device` number is observation history only and is never compared:
macOS assigns device numbers when a volume is mounted, so they change across
the reboots this store must survive. Execution-lease identities retained in
capture and generation records follow the same rule when a later process reads
them back: they match the current `execution.lock` by inode and owning uid, and
a replaced or re-created lock refuses. A consistent
forensic copy (SQLite online backup plus a copy of the retained artifacts)
SHOULD be taken after each recorded milestone; such a copy is history only and
is never a live store. See also the private evidence directory described under
the registered local check's trusted computing base below.

```sh
python3 -B scripts/masterpiece/engineering_graph.py init --evidence-dir /absolute/private/graph-evidence
python3 -B scripts/masterpiece/engineering_graph.py next --evidence-dir /absolute/private/graph-evidence
python3 -B scripts/masterpiece/engineering_graph.py run --evidence-dir /absolute/private/graph-evidence
python3 -B scripts/masterpiece/engineering_graph.py execution-status --evidence-dir /absolute/private/graph-evidence
```

`next` selects registered verification, existing-execution observation, failed-
check repair, or eligible review/decomposition work. The owner's current
priority is graph-driven product development alongside completion of graph
capabilities. The staged two-team contract below supersedes the earlier
setup-first work-order instruction without treating its declarations as
implemented authority. Generic review handoffs never authorize implementation
or completion. Durable review
ownership and checkpoints are implemented by the explicit handoff commands
below. The Blueprint documentation lane and the closed typed specification,
backend, web, native and multi-surface recipes are independently admitted only
when their declared prerequisites and applicable authority have current evidence.

`run` selects the next eligible registered check from the graph. Repeat it to
run the next check, not to increment any sweep. `execution-status` revalidates prior
receipts and does not write state. An explicit `--task GRAPH-PROJECTION` reuses
its verified unchanged receipt; a failed or indeterminate attempt requires
`run --task GRAPH-PROJECTION --retry`. All prior attempts/logs remain retained.
No eligible local check is an explicit refusal, not a claim that product work
is finished. `GRAPH-PROJECTION` → `GRAPH-RUNTIME` tests the local execution path;
neither closes D1–D5, H1/H2, CENTRAL, ZERO, repeats or release work.

## Admission contracts and remaining integration

### Concrete task declarations (INV-VERIFY-052)

Delivery packages MUST be decomposed through a version-controlled task
catalogue, not through an agent's private todo list. Static setup uses
`engineering-graph.json`; Blueprint reconciliation uses its deterministic
source-bound generated catalogue. PRIMARY BUILD also loads the closed product
catalogues `docs/product/PRODUCT_DEVELOPMENT_TASKS.json` and
`docs/product/PRODUCT_TASK_BOUNDARIES.json` through the canonical, source-bound
`graph_product_declarations.py`. Missing files bind explicit absence and leave
D1–D5 decomposition gaps; present malformed files refuse even when their
counterpart is absent. No task is projected from an unpaired catalogue.

Product declarations are review inputs. Their closed v1 envelopes carry exact
D1–D5 engineering boundaries, requirement/AC allocation, source hashes and unique
anchors, explicit inputs/writes and prerequisites. Children preserve every
boundary prerequisite (GRAPH-TOOL-PARITY on the reviewed core route; GRAPH-SETUP
and BLUEPRINT-SEMANTICS on the legacy route); original
package prerequisites and priorities remain intact. The closed code-owned recipe
vocabulary reserves backend, specification, web, native and multi-surface names
and their exact source inputs, with no command or caller arguments. Declaration
does not register execution or establish suitability: admission must refuse a
missing implemented runner. D1 alone may declare specification-only changes to
the five existing Blueprint documentation paths using CANONICAL-SPECIFICATION-V1;
it cannot mix that lane with application writes or grant another package access.
Unapproved requirements may be projected without a semantic receipt. TASKS
setup needs no future product semantic approval to install this projection.
Semantic approval remains mandatory before any product implementation admission.

Runtime binding rederives canonical declaration inputs from current files and
the pre-product graph, refusing substituted/stale projected bindings. It covers
both catalogues, the schema module, boundary sources, every input/intended write,
trace/AC references and fixed recipe sources, including exact modes and absent
targets. Terminal rereads refuse concurrent source changes. Input discovery is
read-only and cannot grant scope, completion or release authority.

Each task declares its parent package, explicit prerequisites, intended exact
write paths and source-addressed outcome, acceptance, decision, verification,
operational signal and recovery references. A reference includes an exact
nonempty text anchor found in the named source. Referenced source bytes enter
the graph and change-impact calculation. Proposed write paths are not a lease;
they grant no permission to edit, execute arbitrary commands or deploy.

Packages require every declared child. Children MUST NOT require completion of
their parent; prerequisites express actual handoffs, not hierarchy. Task IDs,
parent existence/authority, references and paths are checked before selection.
Empty/duplicate lists, extra approval/completion/command fields, broad paths,
traversal and symlinks are refused. A structurally complete declaration still
has semantic-admission and independently validated completion gaps. Do not
infer a child's approval or completion from package membership or local checks.

When a selected coarse package is decomposed, retain its history, explicitly
release its coordination and assign the selected child. Parent findings remain
visible to child handoffs; inheritance does not resolve or rewrite them.

The setup deliverables are finite and conjunctive:

| ID | Acceptance boundary | Required evidence and recovery |
| --- | --- | --- |
| GRAPH-TASKS | Complete, source-bound task declarations drive package dependencies and next selection without granting approval. | Hostile declaration tests and a real selected child; read-only graph errors identify malformed inputs, which are corrected without resetting evidence. |
| GRAPH-ADMISSION | Reviewed authority and exact write ownership admit implementation, preserving pre-existing changes and refusing owner/product-scope escalation. | Positive scoped admission plus stale/overlapping/unsafe/unapproved refusal tests; stop and retain the rejected admission and checkpoint. |
| GRAPH-EXECUTION | Admitted implementation/check work survives interruption with durable identity and bounded execution. | A real joined attempt, crash/lost-ack/duplicate recovery tests and retained logs; observe/reconcile before retry, never blindly restart. |
| GRAPH-COMPLETION | Independently validated, exact-source evidence unlocks only its named task and criteria; changed inputs revoke it. | Positive and mutated completion replay with downstream invalidation; preserve stale receipts and return to the earliest affected node. |
| GRAPH-INTEGRATION | One real spec-to-task-to-change-to-independent-evidence path drives the next eligible task through the primary command. | Joined primary-command evidence plus missing/stale/failed evidence refusal; checkpoint and resume the last nonterminal node. |
| GRAPH-TOOL-PARITY | Codex, Claude Code, Cursor and CI consume the same graph and cannot redefine scope, completion or sweep authority. | Adapter/CI checks and graph-controlled handoff rehearsal; fix the divergent adapter, retain findings, then rerun the common contract. |
| GRAPH-DASHBOARD | Read-only local browser observation of the existing graph, work, blockers and evidence. | Actual HTTP/browser rendering and read-only/privacy/freshness checks; stop the viewer without changing engineering state. |

These rows specify engineering-workflow behaviour, not product approval.
Verification of task-catalogue mechanics alone does not satisfy the other rows.

### Two-team feature delivery contract (INV-VERIFY-052)

The owner requires product development from corrected, independently reviewed
feature specifications while graph integration continues. Inaccurate Blueprint
text is a controlled input to reconcile, not authority to reproduce an error.
Retain stable requirement/AC identities, contrary findings, applicable country
and institution policy, operational recovery and exact source references. An
owner decision on product behaviour, security, custody or publication remains
separate from an engineering review.

GRAPH-TASKS first reserves exact supporting paths for a later independently
admitted GRAPH-ADMISSION implementation. This declaration stage does not change
current task dependencies, grant feature semantic authority, create a workspace
reservation, or replace the single active integration handoff. Until the
replacement producer and every consumer enforce this contract, the current
global semantic and ownership guards remain in force. Unimplemented or partly
installed feature/reservation records MUST refuse; they cannot fall back to a
weaker legacy approval path.

The prospective core prerequisite is GRAPH-TOOL-PARITY, whose actual prerequisite
closure includes TASKS, ADMISSION, EXECUTION, COMPLETION, INTEGRATION and the
registered Projection/Runtime checks. A later coherent, reviewed transition
must update declarations and consumers together. GRAPH-SETUP remains the
conjunction of every setup child; reducing an execution prerequisite does not
mark dashboard, coding-agent launch, detector compatibility or PR publication
complete. Actual provider dispatch, calibrated detector evidence and publication
continue to require their own applicable capabilities. Preserve complete
registered checks, source invalidation and global convergence/release gates.

Product reachability (owner decisions D1, 2026-10-07, and D8, 2026-10-08;
INV-VERIFY-052). With no retained owner, `next` selects an admissible product
task before every higher-priority node outside its prerequisite closure: the
BP-RECON chapter tasks, BP-REVIEW-CAPTURE, PREPARE_BLUEPRINT_MATRIX,
GRAPH-DASHBOARD, GRAPH-AGENT-LAUNCH, GRAPH-PR-PUBLICATION, GRAPH-DETECTOR-COMPAT
and lifecycle or owner-gate routes such as GIT-AUTHORITY. Admissible means its
declared prerequisites are current, its fixed verification recipe derives, and,
for a non-specification task on the reviewed core route (no BLUEPRINT-SEMANTICS
among its declared prerequisites), every referenced requirement carries a
disposition that feature admission accepts: APPROVED_REQUIREMENT, ACCEPTED,
IMPLEMENTED or PENDING_INDEPENDENT_SEMANTIC_REVIEW. Selection and
`feature_authority` apply that disposition predicate through one function,
`graph_admission.refused_requirement_dispositions`; specification tasks and
declarations that still require BLUEPRINT-SEMANTICS take other admission routes
and are not filtered by it. Per owner decision D8 the precedence holds before the
task's feature receipt exists, because the receipt can only be produced after
selection. A declaration that fails the recipe or the disposition test is never
selected, assigned or rebound, because admission would refuse it. When it is
eligible (its prerequisites are current) it is reported with its refusal reason
in the `recipe_blockers` or `disposition_blockers` field of the primary
REVIEW_OR_DECOMPOSE and BLOCKED results (a REVALIDATE_HANDOFF result nests such a
decision as its `prerequisite_action`); no other `next` action and no
reservation-lane selection carries a report, and a declaration failing both tests
appears under both fields. A handoff already retained on such a task is resumed
as before and needs an explicit release. A non-specification product on the core
route without a current feature receipt is selected as a REVIEW_OR_DECOMPOSE
result with the feature-prepare adapter, `feature_review_required` true and false
`implementation_approval` and `completion_authority`; the handoff that `assign`
persists from it has an empty `write_scope`, which an exact feature-reference
rebind leaves empty, and the declaration's `write_paths` appear only as the
result's inputs. Its receipt is prepared through the product reservation lane's
PREPARE_FEATURE_REVIEW, RESERVE_TASK follows once the receipt exists, and the
receipt, the native task start and the independent scope review remain required
before any write. A retained handoff is resumed, never preempted, and needs an
explicit nonterminal release before another task is assigned. Ordering grants no
scope, receipt or completion and adds nothing to graph availability.
BLUEPRINT-SEMANTICS remains the exhaustive project gate before D1 parent
completion, CENTRAL, convergence and release, and GRAPH-SETUP remains the
conjunction of all ten setup children.

Feature semantic authority is a separately produced, independently reviewed
receipt for one exact feature boundary. It must bind the corrected specification
bytes and unique anchors, the exhaustive in-scope requirement and AC sets,
explicit dependencies and exclusions, policy/owner decisions, material shared
contracts and cross-feature conflict review, independent reviewer/process
identity, immutable source/declaration identity, supersession history and
retained findings. Omitted ACs, unresolved
in-scope semantic findings, stale references, substituted source, self-review,
unsupported policy or another feature's receipt MUST refuse. A declared task,
model response, local check or private candidate is never such a receipt.

A current feature receipt may eventually admit only the corresponding reviewed
product effect; it cannot approve unrelated requirements or stand in for global
Blueprint reconciliation, D1 parent completion, CODE-CONVERGED receipts, ledger CLOSE conditions,
release or deployment. Preserve historical receipt bytes and source-bound S0/S1
continuation for an already admitted exact effect, while changed feature inputs
revoke new admission and affected dependents. The D1 specification-only lane
remains document preparation, never product-behaviour acceptance. Missing
feature approval remains an explicit blocker after incremental delivery exists.

The primary scheduler must own two implementation reservation slots, with at
most one active graph reservation and one active product reservation, each with its own
selected eligible task, isolated symlink-resolved workspace, exact source and
baseline, declared write ceiling, distinct independent reviewer and private
retained evidence. A reservation is issued from current primary observations,
not from a caller-selected arbitrary task, a second scheduler, a copied receipt
or a hand-edited ledger. Task/source/prerequisite drift, overlapping workspace
identity, duplicated ownership and unknown surviving workers MUST refuse or
enter explicit recovery. One writer per workspace remains mandatory.

Canonical integration is serialized through the retained integration owner,
current source and exact independently reviewed capsule. Reservation output is
only a candidate until that admission, execution, joined verification and
per-AC completion succeed. Preserve every queued candidate, rejected review,
process identity, interruption and reconciliation outcome; never silently retry
an uncertain effect. Releasing a reservation cannot release production, settle
another task, overwrite other work or erase failure history. The existing
single-owner implementation remains active until this path is fully installed.

GRAPH-ADMISSION owns the prospective graph_feature_semantics.py and
graph_reservations.py helpers and their named tests. Its supporting changes to
graph_authorities.py, graph_review_reference.py, test_graph_authorities.py and
test_graph_integration.py are limited to producing, consuming and challenging
these exact authorities and reservations through the primary scheduler.
This path reservation grants no current implementation scope or authority.
The ordinary TASKS-only catalogue publication boundary remains unchanged.
The subsequent implementation order is explicit:

1. TASKS publishes the coherent prerequisite/catalogue transition, including
   the deterministic reconciliation generator, catalogue, product declarations,
   boundaries and dependency projection with their direct tests. TASKS changes
   graph_completion.py only for the actual declared core projection predicate.
   Missing ADMISSION capabilities remain blocking; catalogue presence is not
   permission to dispatch product work or reservations.
2. ADMISSION installs the complete feature-receipt and reservation producers,
   primary selection/admission consumers, migration and hostile refusal tests
   under its own independently reviewed exact scope. It cannot publish TASKS
   catalogues. AGENT then installs its independently reviewed private GE bridge,
   project configuration and exact supporting control paths.
3. The final combined source must have complete current joined checks and
   independent TASKS, ADMISSION and remaining core evidence before the primary
   scheduler dispatches a newly enabled product effect or reservation. Historical
   prerequisite passes, helper existence and declared nodes are not activation.

A single prospective `GRAPH_SETUP_CONTINUATION_V1` transaction may install this
finite TASKS → ADMISSION → AGENT sequence without intermediate whole batteries.
It begins only after the accepted TASKS amendment installing this contract has
been executed and closed with exact `MATCHES_PROPOSAL` evidence. Its original
Projection/Runtime pair binds the actual pre-amendment source; the accepted
amendment and full outside/Git/index preservation bind the installed origin.
Those historical passes never become current checks or completion evidence.

`ordered-setup-prepare` captures the three exact stage inputs, chained original
and prospective bytes/modes/blobs, full workspace, current graph, recovery epoch,
owner and retained origin. `ordered-setup-record` retains an independent review
of that finite plan. Each stage still requires `ordered-setup-bind`,
`ordered-setup-propose`, `ordered-setup-request`, and the ordinary independent
scope review, `scope-record`, `scope-execute`, and `scope-close`. The binding
adapter uses the existing same-task rebind or nonterminal release/primary assign;
it cannot substitute a caller-selected task, borrow another owner or widen paths.
`ordered-setup-advance` accepts only the exact successful terminal, sealed,
closed stage. Every actual stage request binds current source/graph/ownership
and dirty-preservation evidence. Neither the plan nor a previous stage review
approves another stage's current scope. Source, index, authority, generation,
partial-publication or review refusal stops progression; recovery remains the
separate existing explicit protocol, never a continuation shortcut.

While pending, this transaction fences ordinary implementation and product
selection. Before an actual scope exists, only its validated primary command
holds a transient stage capability. Afterwards fresh workers independently
replay the exact retained transaction/stage/scope reference, including after
intent persistence; the existing all-table execution fence remains active.
Later stage images must preserve this adapter and the exact previously reviewed
control changes. They cannot overwrite them with stale whole-file candidates.

After the final closed AGENT stage, the ordinary joined `execution-check`
Projection then Runtime commands validate that one unchanged combined source.
`ordered-setup-finish` requires both actual current admitted checks linked to the
final execution and releases only the installation fence. Ordinary independent
current bootstrap/core completion renewals remain mandatory before dispatch.
No setup transaction grants product implementation, semantic approval, task
completion, convergence, publication or production authority. All source-bound
roadmap/contract reconciliation must precede the final pair; private status
notes are not a reason to mutate the verified source afterwards.

A definite failed final joined check does not finish setup. After every stage
is applied, closed and advanced, explicit `ordered-setup-recover` may append one
immutable recovery disposition binding the actual latest failed attempt, its
retained report/log, final source, generation, workspace and same owner/head.
Open, partial, unknown, live or unresolved work refuses this transition. The
original accepted plan, three stage proofs, failed attempt and unfinished status
remain intact. Historical replay stops at that original final stage. Recovery
releases only the ordered scheduling/publication fence so ordinary primary
selection can require an independently reviewed exact repair scope and its own
current joined checks. It supplies no write-path expansion, passing receipt or
completion authority; a recovered transaction cannot later claim
`ORDERED_SETUP_VERIFIED`. Installing this command is itself a reviewed source
change, not permission to treat an old failed source as the installed source.
A separately reviewed source-repair bootstrap may bind an exact immutable
prepared-request ID/hash and producer hash into this disposition before writing.
That pending reference continues to fence primary selection and publication,
including after producer interruption, until its exact independently reviewed
`CHECK_SOURCE_REPAIRED` proof is retained. The public recovery command does not
accept this bootstrap reference or grant source installation authority.

A later failed or indeterminate joined check on that repaired source uses the
same retained source-repair chain. The current owner may prepare a subsequent
request only from the exact newest completed repair snapshot and latest adverse
attempt in its current check segment. An indeterminate attempt may lack a result;
its actual absence and retained log hash remain explicit failure evidence. Each
request requires a new independent acceptance of the exact changed images,
predecessor proof, owner/handoff/sequence, source/generation, unchanged outside
files, raw Git index and pinned publisher/observer. The closed repair ceiling is
the original five control paths plus graph_check_worker.py, test_graph_controller.py,
test_engineering_graph_runtime.py and test_graph_blueprint_capture.py under
scripts/masterpiece; each capsule includes only its reviewed changed subset.

Before publication, source_repair_begin appends CHECK_SOURCE_REPAIR_PENDING to
the existing execution event chain. It grants no scope or product authority.
Primary selection, ordinary publication and joined checks remain fenced until
the matching CHECK_SOURCE_REPAIRED event authenticates the fresh installed
observer receipt. An identical pending begin may be replayed solely for explicit
reconciliation of the retained publication journal; unrelated control changes,
unknown/torn prefixes, changed approval and live workers refuse continuation.
Older installed code also refuses the unknown pending event, so a crash before
new parser installation cannot remove the fence. No ordered recovery disposition
is rewritten and no second ordered-setup-recover or ordered-setup-finish is used.

Every prior stage, repair, failed attempt and check link remains immutable.
Only the newest source-repair segment supplies current joined checks: its complete
Projection and Runtime inventories must pass on the same current source. Earlier
failures remain failures; partial module successes and receipts from a prior
source cannot replace the newest pair. A later accepted repair may supersede an
adverse segment, but never manufactures a pass for it or inherits its successes.

The transition must retain feature-specific approval as a separate closed
prerequisite for each affected product task while retaining global
BLUEPRINT-SEMANTICS as the exhaustive project gate. It must refuse unsupported
or partly deployed feature schemas, missing producers, stale/superseded receipts,
and changed owner/source/prerequisite evidence. No catalogue edit supplies
semantic authority; no admission implementation may publish the catalogues.

The owner's portal Sentry SDK compatibility repair is included in the product
roadmap, but the existing task catalogue owns neither
apps/portal/src/lib/monitoring/errorReporting/reporter.ts nor its corresponding
apps/portal/src/tests/lib/monitoring/portal-sentry-sdk-contract.test.ts. A subsequent
TASKS-owned catalogue publication must declare a bounded reviewed maintenance
task, complete requirement/AC allocation, source references and exact path
ownership before product admission. TASKS may publish only the exact new supporting
specification docs/product/PORTAL_SENTRY_SDK_COMPAT_SPEC.md through a later
independent scope. Its separately admitted catalogue publication also reserves
docs/product/PRODUCT_REQUIREMENT_REGISTER.csv for the exact reviewed new
requirement/AC rows and docs/architecture/BLUEPRINT_RECONCILIATION.json solely
for consequent catalogue/register byte-pin and manifest_id refresh. This
permits one atomic declaration/register/manifest/generated-catalogue change;
it does not permit TASKS to change existing candidate dispositions, approved
outcomes, Blueprint bytes, independent reviews or owner decisions. Every
generated companion must still come from the canonical generator. These
prospective leaves cannot authorize writes in their declaring capsule. This
does not open neighbouring docs/product paths or grant
ADMISSION that publication authority. The existing errorReporting.test.ts is
preserved; the new contract test requires its own product write ownership.
That publication has occurred: GRAPH-TASKS scope d5d0d693 (independent scope
review ACCEPT, no findings) published
docs/product/PORTAL_SENTRY_SDK_COMPAT_SPEC.md,
docs/product/PRODUCT_DEVELOPMENT_TASKS.json,
docs/product/PRODUCT_TASK_BOUNDARIES.json,
docs/product/PRODUCT_REQUIREMENT_REGISTER.csv,
docs/architecture/BLUEPRINT_RECONCILIATION.json and
docs/product/BLUEPRINT_RECONCILIATION_TASKS.json, and the current bytes of those
six files equal that scope's after-images. PRODUCT-D3-PORTAL-SENTRY-SDK-COMPAT is
therefore a declared task (it requires GRAPH-TOOL-PARITY, uses the
CANONICAL-WEB-V1 recipe and owns exactly the two paths named above), which the
primary scheduler selects for review only, as the review/decomposition handoff
described under product reachability, once GRAPH-TOOL-PARITY is current. It is
not admitted: admission still requires its exact current feature receipt, a
native task start and an independent scope review, and the declaration alone
grants no scope, approval or completion. Do not borrow broad telemetry-family
acceptance, setup write scope or publication authority for this repair.

### Blueprint reconciliation dispatch (INV-VERIFY-052, INV-VERIFY-056)

`scripts/masterpiece/build_blueprint_task_catalog.py` deterministically derives
`docs/product/BLUEPRINT_RECONCILIATION_TASKS.json` from the current Blueprint
manifest, requirement register and product specification. The graph rejects a
catalogue that is not byte-for-byte generated from those current inputs. Every
one of the 767 candidate IDs, every registered requirement ID and every
acceptance ID has exactly one source-bound review allocation across the
`BP-RECON-*` task nodes. Allocation is a work queue, not a semantic
disposition, requirement approval, release profile, or claim that an existing
implementation is correct.

Each requirement and its acceptance IDs are allocated to the task for the first
explicit `BLUEPRINT.md§<chapter>` reference in its register row; genuinely
product-only controls use the preamble task. The generator rejects a register
reference to a chapter absent from the current manifest. This keeps work aligned
with its source rather than collapsing unrelated requirements into one task.

A Blueprint-reconciliation task may change only the exact reconciliation
manifest, ledger, requirement register, product specification and regenerated
catalogue. Every such mutation still requires the graph's retained handoff,
separate exact-scope review, durable execution, interruption recovery and fixed
registered checks. A completed source review does not require a new mutation:
only an actual current generated BP-RECON task, validated by the closed
reconciliation-task predicate and current catalogue, may use the typed
BLUEPRINT_CHAPTER_REVIEW_V1 completion request without applied implementation
scopes. Task-name prefixes, caller flags, copied task shapes and other task
classes cannot select this exception.

The controller must derive and retain the exact chapter subject: its current
source identities, ordered candidate/requirement/acceptance allocation and the
complete canonical joined node/trace content and digest. Preparation, recording
and current observation must independently recompute that subject. The distinct
reviewer must assess the complete allocated documentation and echo the exact
subject digest, with all four ordered criteria, their complete executed case
lists, inspected boundaries, evidence, falsifiers, findings and limitations.
Each read-only criterion cites an empty scope list; this is documentation
assessment, never a claim that an implementation scope occurred.

The request must still bind actual owner/handoff/head/sequence, current full
source binding, current complete registered checks, prerequisites, all retained
scope/recovery history and findings. Validated empty history is permitted only
for this typed chapter request when that chapter has no retained scope rows.
A chapter with prior scope history retains the ordinary applied-scope route. Open or unreconciled scopes, malformed history,
unrelated corrupt retained rows, invalid recovery, or failed history capture
must refuse; a history error must never be converted into an admissible empty
history. Existing rejected/adverse records remain retained. No-op source
proposals remain forbidden, and old request formats are not silently upgraded.
Setup, capture and product/specification execution completion retain their
existing real applied-scope and execution requirements.

Before a chapter task gains current engineering completion, each assigned
candidate must have a terminal disposition and full trace, and each
assigned requirement must no longer be pending disposition. All ordinary
source/check/history/ownership/prerequisite invalidation and actual descendant
renewal rules remain unchanged. A scope-free documentation review grants no
write permission, product implementation, profile activation, Blueprint semantic
approval, capture receipt, matrix evidence, release or sweep authority.
BP-REVIEW-CAPTURE still requires every actual current chapter completion;
genuine initial capture and separate calibrated canonical matrix/synthesis
remain mandatory. Invalid inputs return work to the earliest affected phase
retain the rejected scope and return to the earliest affected task without
replacing evidence, inventing dispositions or flipping ledger status.

### Initial Blueprint review capture and import

BP-REVIEW-CAPTURE is a separate engineering task after all current generated
chapter reconciliation tasks. It is not a second allocation of any candidate or
requirement. Its exact prerequisite list must equal the complete generated BP
chapter task inventory; additional/removed/stale prerequisites are refused.
The parent package requires both its chapter tasks and capture. The capture task
never depends on its own parent and never admits Blueprint semantic authority.

Its exact write ceiling is the manifest, ledger, regenerated chapter catalogue
and two named initial-review artifacts in docs/architecture/evidence. This
declaration does not authorize a generic docs namespace or an implementation.
Until the separately reviewed capture/scope/execution/completion consumers exist,
it remains explicitly unadmitted. The five existing chapter documentation paths
and original candidate allocations are unchanged.

Capture/import requires a complete source-bound submission, distinct preparer
and actual fresh-process independent reviewer, full ordered span/challenge
evidence, successful bound process/capture, no unresolved objections, unchanged
inputs and retained ownership. Import creates an exact proposal for separate
scope review and execution; it cannot silently edit the repository. Failure,
missing/stale/partial/substituted capture, incomplete spans and source/control
drift remain visible and retained, never retried automatically or declared
approved by an operator flag.

The initial artifacts only establish structural review readiness. Canonical
calibrated matrix replay alone can authorize their external semantic-evidence
digest. Seed-only evidence cannot admit an anchor, a product scope, a sweep or
release. Subsequent canonical review uses its unchanged exact clean-source,
process, calibration and lock/run-plan contracts. The graph must expose required
inputs and its selected handoff rather than starting an ordinary detector sweep.

T reserves the capture helper/test and exact primary/BP scope/handler supporting
paths for A/E/C integration. Ordinary setup engineering_path does not broaden;
the eventual capture adapter recognizes only this closed task and exact paths.
The deterministic generator's prospective payload API accepts only byte
after-images for the manifest, ledger and these two capture files, validates the
entire binding closure through the same canonical structural validator, and
preserves all original chapter allocations. It cannot override register, product
specification, Blueprint source or arbitrary files. This is proposal construction,
not generated-catalogue freshness, semantic approval or permission to apply it.

### Graph-owned agent topology (INV-VERIFY-052)

`scripts/masterpiece/graph_agent_topology.py` declares Astra as the
graph-controlled coordinator and Luna as a set of bounded specialist lanes.
Astra selects the current graph task, requests independent evidence, rejects
insufficient evidence and routes failures to the existing recovery path. Astra
does not self-approve requirements, self-review a scope, declare a worker live,
or release production.

For one selected dispatchable task, the seven read-only Luna lanes may analyse
requirements/traceability, country and institution policy, architecture and
offline boundaries, acceptance tests, security/privacy, operations/recovery,
and UX/accessibility in parallel. Their output is evidence for Astra to review;
it is never a source mutation or task-completion receipt. The shared workspace
has a hard limit of one exact-scope writer and one separately identified
independent reviewer. A second writer may work only in a separately isolated
worktree with its own selected task, exact scope, review and retained evidence;
the declaration alone does not create that worktree or authority.

The dashboard projects the current route, declared roles and concurrency limits
in plain language. "Declared" and `NOT_OBSERVED` mean exactly that: the graph
does not claim a provider, model or worker is running until retained execution
or handoff evidence proves activity. Naming 1,000 agents is therefore not a
substitute for independent evidence, safe scope isolation or throughput. The
topology is tool-neutral and may be served by Codex, Claude Code, Cursor, a
local model, or a human only through the same graph handoff and review gates.

### Graph-owned coding-agent candidate execution (INV-VERIFY-052)

The graph selects and retains one engineering task before a coding-agent launch.
A separate independent review binds the task, handoff, owner, exact allowed
repository paths, source/workspace identity, versioned provider profile and output
contract. A provider profile pins the observed executable realpath, binary digest,
CLI version, exact model identifier, argument template and event grammar for this
run. Discovery may propose a newer installed CLI, but only a separate review of
that exact profile admits it; version or protocol drift fails closed without
reusing an older profile's evidence. The launch grants no approval of candidate bytes, requirement,
completion, Git publication or release. A selected task's declared `write_paths`
is only a ceiling; the reviewed launch names the exact subset. Product code still
requires its current canonical semantic and acceptance authority before the
candidate can enter an implementation scope.

The coding agent writes only in its isolated worktree. The shared repository
remains under the existing exact-capsule publisher. Retain the launch nonce,
observed PID/group/start identity, fixed command and environment identity,
complete bounded output, exit and candidate file identities before importing
any byte. At most one writer and one distinct independent reviewer may occupy
this route. The dashboard reports only retained observed worker identity and
terminal state; declared Luna lanes remain `NOT_OBSERVED` without such proof.
The exact candidate delta enters the existing `scope-propose`, `scope-request`,
`scope-record`, `scope-execute`, `scope-close`, joined-check and per-AC completion
path; a worker result or its own review never bypasses those gates. A dead or
uncertain worker remains nonterminal until its actual process and staged bytes
are reconciled. Hostile launch tests prove selected-task, source, scope, process,
cancellation and recovery fences.

The separate Graph Engineering service supplies source retrieval, private
memory and managed workers as a subordinate executor. BrightPath alone selects
the task, fixes the source/worktree snapshot and exact write ceiling, and admits
candidate bytes and completion. Its reviewed `.graph/project.json` contains
policy, never credentials. Dart, SQL, migrations and OpenAPI coverage must be
reported explicitly; text-only retrieval cannot claim complete symbol coverage.
Laya and Jev consultation is optional shadow advice (owner decision D5,
2026-10-07). No graph-led worker dispatch, native task-start, reservation,
launch, plan, owner approval, run, materialization, scope admission or
completion requires a Laya or Jev response, and a missing, unavailable,
unpriced, uncertain, refused or pausing provider never holds any of them.
Supplied advice is still validated exactly: request, subject, envelope, policy
and profile binding, private custody, terminal marker, two distinct provider
calls with all six records, `ready: true`, a proceed flag consistent with both
observations, and the fixed read-only accounting status. Invalid, incomplete or
uncertain supplied evidence refuses the operation that names it and is never
silently accepted. Admitted advice is retained by digest, validated once at
intake and never re-run as current authority; its proceed/pause verdict grants
and withholds nothing. Retain outcome-linked context, decisions, cost and
validation as private observations. Shared memories or routing-policy promotion
require separate review and real disjoint evaluation; an automated learning loop
cannot approve its own decisions.
A supplied V2 consultation asks each provider three closed questions in one
observed call: proceed/pause dispatch advice, retrieval context and worker
suitability. A distinct prelaunch reviewer approves the exact metadata and
question packet before Jev receives it; the review response digest binds the
export. Task summary, language families, task class and the already reviewed
selected worker's provider, model and pinned effort are bounded metadata, while
paths, source text, acceptance text and the private worker brief stay local.
No answer can change the selected worker, widen scope or promote the shadow
routing policy.
Retained V1 consultations and their two-decision feedback remain replayable;
V2 feedback retains all six decision IDs as unverified external observations.
Grants and ledgers created under the retired mandatory consultation keep their
original read-only replay.

The coding worker is selected from what is actually available, never from a fixed
name. Candidates are the owner-authorized worker ids in the reviewed project
policy's `providers` order, excluding decision providers; that order is the
owner's preference and changing it requires a new reviewed runtime manifest.
Each candidate receives one closed state that mirrors Graph Engineering's own
provider refusals before any review or model spend: missing or ambiguous profile,
unsupported kind or setting, network policy, a cost ceiling that installed
clients cannot enforce, a non-loopback, unavailable or non-serving local
endpoint, or an installed client whose read-only capability probe is absent,
unavailable or unknown. The first eligible candidate is selected; later
candidates are recorded as not evaluated and are not probed. No eligible
candidate refuses before any review or model spend. The selected
provider, kind, model, pinned effort, profile digest and any installed client
version, mode and authentication enter the independently reviewed launch packet
with every evaluated state. Launch recomputes the selection and refuses as stale
if any recorded state or pin changed, including a lower-preference candidate;
it rechecks again after planning and refuses before worker dispatch on drift. The
plan must name the selected worker. Recovery replays the retained selection and
never re-probes availability. A routing choice never authorizes a file, skips a
check or approves a requirement.

Each dispatch's retained evidence, including every stage log it produced, is
archived under a namespace unique to that reviewed dispatch, so repeated
dispatches on one handoff never collide and no stage log outlives its dispatch.
A stage whose logs already exist is refused before any dispatch intent is
recorded, so foreign bytes cannot fence a stage that never ran. The completion
proof binds each retained stage record to the exact bytes its process wrote: the
raw stage output must match its successful stage receipt digest, and a
re-serialized copy, such as the store receipt, must parse equal to it. Only
store-terminal recovery instead binds the run and its receipt through the
read-only store and the retained reconciliation record. While its ledger
is fenced, only that dispatch's own live controller, or explicit recovery after
it has died, may replay graph selection; that scoped authority never admits
another writer past the fence. A succeeded run whose workspace holds no admissible
candidate, empty or outside the reviewed paths, is disposed terminally with its
receipt retained, never imported and never retried. Dirty paths that the policy
keeps out of the Graph Engineering workspace refuse dispatch before any review
or model spend, because capture would misread them as worker edits. Graph
Engineering rejects every symlink its copy loop reaches, so each Git-visible
symlink must be covered by an exact or directory exclusion and be identical to
HEAD, or dispatch is refused before spend. Under `core.symlinks=false`, Git's
fresh worktree writes each such tracked link as a 0644 file holding exactly its
target. Capture reads that file as the unchanged link only outside the reviewed
paths and only byte for byte; any other kind, mode or byte difference is a
change. A failed run whose workspace Graph
Engineering created but never reported may be disposed only when that worktree
is provably untouched at the dispatch HEAD; it is retained, never deleted.

Graph Engineering budgets a worker request at one byte per token. Local indexing
diagnostics, the task, the instructions and the schema are never trimmed, and a
local worker receives the diagnostics in full. A source file the worker requests
must fit within seven tenths of the budget, or the run fails. The policy budget
is therefore sized to hold those mandatory bytes plus the whole reviewed files a
worker may request. Configured checks feed a worker's retry only through policy
attempts, so a single attempt never self-corrects. The verification list must
also exercise the selected paths. The focused dashboard checks serve the current
GRAPH-AGENT-LAUNCH pilot, and the observed-worker check fails when no such test
exists, so a candidate cannot pass without its tests. A task on other paths
extends the list through a reviewed scope before dispatch. Graph Engineering rebuilds paths the policy
excludes from its workspace, such as `.graph/project.json`, only from HEAD. A
reviewed change to such a path is committed before launch preparation.

An owner-authorized installed worker, such as Claude Code under its native
login, runs in Graph Engineering's proposal-only mode and never edits the
workspace itself. Its inference leaves this machine, so the policy names the
exact files it may receive in `exportPaths` and the closed set of hosts it may
reach. The bridge accepts only exact repository files, and only the Jev and
Anthropic hosts. It refuses a dispatch whose export list exceeds the reviewed
task paths, and it shows that export scope to the launch reviewer. An installed
client offers no enforceable monetary ceiling, so such a policy carries no
`maxCostUsd`; its attempt, turn, token and time bounds still apply. Graph
Engineering may escalate a failing run to another permitted worker, so the
bridge admits a candidate only when every dispatched attempt used the reviewed
worker. Any other run is disposed without importing its bytes. The private
worker instruction is bounded at 16 KiB, enough to state a task's contract
literally. The brief bound is derived from it, so every admitted instruction
fits its brief. An installed worker's per-call output allowance is the model's
own maximum, because a fully specified task's proposal can exceed 64K tokens.

### Version-flexible canonical detector compatibility (INV-VERIFY-052)

A separately selected GRAPH-DETECTOR-COMPAT task consumes the reviewed
provider-profile capability after GRAPH-AGENT-LAUNCH. Each detector run binds
the exact installed CLI realpath, binary digest, version, model, command and
event protocol before it can contribute canonical sweep evidence. A newer
available version is a candidate for exact protocol and authentication
calibration, never an automatic alias for the historical Claude 2.1.270 pin.
Independent hostile tests cover changed fields, missing terminal events,
credential-source drift, model substitution and an unavailable login. Retain
historical detector receipts under their original profile and source binding;
no new profile silently upgrades or reinterprets them. A changed or unmeasured
profile blocks the detector run until a new reviewed calibration is admitted.

### Graph-owned short-lived Git and draft-PR publication (INV-VERIFY-050, INV-VERIFY-052)

A separate selected engineering task owns Git and GitHub publication of a
reviewed product effect. Branch creation binds the exact current remote `dev`
head before the scope baseline. It refuses protected-branch writes, stale `dev`
ancestry, a dirty or out-of-scope index/worktree, and a branch or pull request
already owned by a different task. The publication record binds the reviewed
scope, joined checks, independent per-AC completion, exact changed bytes, Git
parents and trees, and the current recovery generation. An exact, reviewed Git
lineage may carry that effect over commit-only source identity changes; a new
unreviewed source byte, changed task control or unverified Git transition
revokes it. This is not a general exemption from source-bound checks.

The route follows the committed v3 PR contract: test/spec setup and the
hosted RED run precede the reviewed GREEN implementation commit and hosted
GREEN run; a final attestation-only manifest commit follows. It pushes only
the owned short-lived branch and creates or observes a draft PR targeting `dev`.
The graph reports the exact draft PR URL, head SHA and hosted check identities
only after authenticated re-observation. An ambiguous remote write is never
repeated until branch and PR state are re-read and reconciled. Hostile
publication tests prove protected-branch, stale-dev, dirty/out-of-scope,
duplicate and lost-ack refusals. Local checks, a pushed branch or a draft PR
alone never count as hosted CI proof, protected settlement or release.

### Owner-requested local dashboard (INV-VERIFY-052)

The owner explicitly requested a read-only local browser dashboard to observe
ongoing graph-driven work. This adds GRAPH-DASHBOARD to setup without removing
any existing deliverable. Its priority follows that request: once TASKS is
current and coordination is explicitly released, select dashboard work before
the unfinished completion/admission work. Do not steal an active handoff.

The dashboard is an observer, never a second planner or approval authority.
Display dependencies, current task, running checks, results and elapsed time;
blockers and their reasons; independent-review evidence, retained recovery
history and sweep status. Consume the existing graph/observers and retained
evidence rather than inventing completion flags, progress percentages or a
second task store. Recorded outcomes and freshly validated evidence are
different states. A stored PASS, review decision, scope closure or sweep count
must not become current approval through its display label.

The authority collector MUST project the primary controller's fixed
`next_observation` bundle once, without separately replaying bootstrap,
completion or canonical authority. Preserve the field whitelist and terminal
collector witnesses; the internal bundle is not an HTTP response. Early
unobserved components MUST be labelled NOT_OBSERVED, including an explicit
completion observation label when no task observations exist and a canonical
qualification explanation when no sweep observations exist. An empty list alone
must not imply no pending work or successful qualification.

Every independently refreshed view shows its observation time and freshness.
Missing, stale, corrupt, concurrent-change or unavailable observations must
remain explicit; a last-good cache never silently presents itself as live.
Show elapsed time only from observed timing evidence, distinguish total attempt
duration from time observed by this viewer, and show unknown when no supported
timing evidence exists. Display an authoritative selected task only from the
primary selector; a retained handoff alone may be labelled current ownership,
not permission to resume. Render a usable setup overview and searchable/filterable
full dependency graph without pretending an unreadable wall of nodes is useful.
At a 390px viewport, retained prose including unbroken evidence hashes and paths
must wrap within its content panel without document-wide horizontal overflow,
clipping or truncation. The dependency canvas retains its own local scrolling.

When the read-only dashboard renders the owner-requested architecture slice, it
MUST display the approved eight-row architecture mapping and its source date as
a declared manifest projection. The display MUST state that manifest-declared
technology versions observed on 2026-09-08 are not evidence of installed,
deployed, production-observed, or release-ready status; MUST identify Vercel as
the declared host for marketing, portal, and backend rather than Render; MUST
state that business-data paths go through NestJS and clients MUST NOT access the
database directly; and MUST identify backend-owned OpenAPI generation for the
TypeScript and Dart client projections plus narrowly scoped backend-issued byte
URLs. Readiness for browser authentication, offline/native/PWA boundaries, and
end-to-end orchestration MUST be assessed separately from this declaration;
any displayed gap or completion claim requires its own dated evidence. This
paragraph governs truthful display of the declaration only and does
not authorize deployment, approval, graph mutation, or a new control-plane
source of truth.

Serve only on IPv4 loopback, with an exact Host/Origin policy, cross-site
request refusal, no permissive CORS and read-only fixed routes. Do not expose
arbitrary files, commands, SQL, process controls, raw source-change capsules,
credentials or full reviewer payloads through the HTTP interface. Project only
the fields needed for operator visibility. Browser text is rendered safely,
never as trusted HTML. No remote assets, telemetry, database business access,
approval buttons or release controls are needed. Use the established MUI web
stack; the viewer is not part of the production portal or its deployment.
Collector processes must be bounded: one full canonical collector tree and one
separate cheap recorded-activity tree at most, each single-flight; slow or
failed observers and renderer-freshness checks cannot accumulate unbounded
subprocesses or block the browser indefinitely. The renderer freshness probe has
a one-second HTTP response budget: timeout or malformed status returns explicit
`UNAVAILABLE` renderer state while the read-only graph snapshot remains visible.
Bound response/history sizes and retain visible truncation or pagination instead
of silently dropping evidence. A full observer may sample the execution lease
only to classify an existing writer and MUST release it before projection,
source replay, dashboard serialization or renderer work. A concurrent canonical
writer must remain able to acquire the lease and commit; a changed terminal
snapshot is an observer refusal/retry condition, never a reason to block the
writer or assert freshness.

Exercise actual localhost HTTP and browser rendering, including unsafe host,
origin, method, path and text inputs; missing/stale/failed data; bounded slow
collection; and preservation of the existing evidence store. A browser screenshot
alone is not correctness evidence. Register the declared Python observer tests
and execute the server/browser checks before claiming the viewer verified.
Future declared files are intent, not executed proof. GRAPH-DASHBOARD owns its
narrow fixed-target `graph_completion.py` integration and supporting tests, not
general completion redesign or C's unresolved recovery-history consumer. It
must construct its own four-criterion mapping before delivery can admit task
completion. TASKS owns the declaration and explicit catalogue-sensitive fixture
updates only; it cannot implement the completion consumer. Do not extend TASKS
bootstrap, add a generic completion flag, or defer the mapping to a lower-priority
task that cannot be selected while the dashboard remains unevidenced.

The fixed dashboard criteria are `GE-DASHBOARD-001` (accurate canonical graph,
ownership/check/review/recovery/sweep projection), `002` (read-only loopback HTTP,
privacy, safe text and unchanged retained state), `003` (bounded collection,
freshness, missing/error/interruption states and evidenced timing), and `004`
(actual browser rendering plus fixed completion admission, explicit release and
selection of GRAPH-COMPLETION). Independently reviewed required-case routing must
cover all four. Missing dashboard cases, rejected/stale evidence and implicit
release must not advance work; actual accepted dashboard evidence followed by
explicit release must select the distinct unfinished C successor. C/A historical
failure and recovery obligations remain intact. The finite self-construction
boundary proves this one target without requiring its own prior receipt, exactly
as for C; it grants no product, setup-parent, deployment or sweep completion.

Stopping or restarting the viewer must preserve all graph and evidence state.
Use a configurable local port with a clear collision error and a documented
launch/stop command. It must not write to canonical state, rerun checks, retry
work, release handoffs, import reviews, alter scopes, deploy or expose a public
link. The admitted local OS/user/runtime remains the existing trusted boundary;
loopback is not authentication against other software running as this user.

`GRAPH-RUNTIME` must not be admitted from a viewer-off receipt when dashboard
delivery is under review. After its durable worker handshake, the fixed worker
cold-starts, stops, and restarts a separate loopback viewer against the retained
store. Its collectors receive the exact resolved Python executable of that worker,
not a `PATH`-selected interpreter, so their SQLite/WAL behavior is bound to the
same admitted runtime. It samples the fixed `/api/state` envelope throughout the
complete test battery and retains a hash-bound `viewer_coexistence` result in the
worker report. The receipt requires both starts, a matching loaded renderer
identity, every observation lane observed during the suite, explicit freshness
semantics and no HTTP/collection error. A stale value may remain visible only
when its stale state and original observation time are explicit; an unavailable
or falsely fresh/mixed state invalidates the check. This is a local operational
proof only: it does not approve product work, a release, a sweep, or the user's
separately launched viewer.

The self-contained `test_graph_integration.py` corpus may byte-modify only its
copied worker to represent its explicitly synthetic protocol environment, which
does not include dashboard/Node assets. It records both installed and fixture
worker digests, commits the altered corpus privately and labels its synthetic
viewer receipt. The installed worker has no such switch; the fixture's distinct
source binding, private evidence and `installed_authority: false` prevent that
receipt from qualifying real `GRAPH-RUNTIME`, Dashboard, product or release
evidence.

#### Shared evidence-store mode (GRAPH-WAL-TRANSITION-V1 / V2)

The dashboard's reader/writer correction is a separately admitted subordinate
operation inside GRAPH-DASHBOARD, not permission derived from a filename or a
new global scheduler. Legacy stores remain in DELETE mode until an explicit
reviewed transition. Ordinary reads/connections MUST NOT switch journal mode.
WAL access requires a structurally valid immutable intent/result pair bound to
this store's identity; missing, malformed, mismatched or unexplained mode state
requires explicit reconciliation, never silent adoption. These local records
are operator-attested storage history, not product approval or current evidence
for a later source tree. Future legitimate records do not have to equal the
migration's historical logical digest forever.

Current registered check bindings include SQLite runtime version/source ID and
the actual loaded extension and resolved SQLite library path, mode and byte
identities. POSIX loader-symbol resolution must agree with Python's SQL source
ID/version; guessed paths or version-only fallbacks are forbidden. Hash each
regular binary through a bounded64MiB-plus-one descriptor read, validating path
and descriptor witnesses and terminal identity/resolution for both binaries.
Capture instability or unsupported loading refuses verification. Changed engine
identity invalidates check receipts, not valid historical migration records.
The admitted loader/OS and fresh-process boundary remain trusted: disk hashes
are not attestation of already-mapped memory after arbitrary hot replacement.

The canonical transition MUST require current D ownership/sequence, exact
accepted/applied/closed implementation evidence, explicit storage authorization
through one of the two routes below, and the existing execution lease with no
live groups. Validation readers must close
before the transition; owned collectors must be stopped. The lease does not
exclude arbitrary external SQLite readers. Preserve FULL durability and existing
timeouts; use the evidenced patched SQLite engine. An immutable scope-bound
intent precedes switching, and a result follows verification of unchanged
schema, logical records/raw retained payloads and artifacts. Interruption is
reconciled against the same intent; duplicate acknowledgement cannot invent a
new identity or reapply source. Physical DB/header/WAL/SHM bytes may change under
SQLite's managed transition and lifecycle, and are not claimed immutable.

Explicit reconciliation of an already-WAL pending intent acknowledges historical
storage state only. It requires the pinned historical authorization, unchanged
logical records/artifacts, exact store and original active owner/head/sequence,
and the execution lease with no live groups, replayed before publication. It
MUST preserve later workspace edits, including invalid graph sources, without
requiring them to equal the historical after-image. It MUST NOT switch mode,
apply source, checkpoint, renew checks or grant current implementation authority.
Normal current-source checks remain mandatory after storage admission. Pending
DELETE-to-WAL transitions still require full current exact-source authorization.
Observed WAL after interruption does not establish which process switched it.
Explicit same-intent reconciliation bypasses only new-work growth admission so
storage pressure cannot strand pending acknowledgement; all its original
mode/history/evidence/ownership checks remain mandatory.
Intent and result are fixed nonempty private directories, each containing only
an owned0600 single-link regular `record.json`. Publish by syncing the file and
0700 staging directory, atomically renaming to the absent canonical directory,
then syncing its parent before proceeding. An existing empty/malformed target
must be refused, not replaced or adopted. Unpublished stage orphans are retained
but are not canonical intent/result evidence and cannot authorize a mode switch.
Reconciliation after canonical publication must preserve the published identity.
Fresh evidence, intent, authority, store identity and mode checks MUST precede
the mode switch, including after intent publication; an earlier captured
snapshot compared to itself is not that check. Post-switch rejection cannot
substitute for refusing known pre-switch revocation.
At intent publication, mode switch, result publication and historical-only
acknowledgement, complete all history, current-authorization and owner replay
before the final store/record/preservation fence. The artifact fingerprint is
last; no later semantic replay may invalidate an already-checked snapshot before
the fixed publication. Exercise retained-artifact mutation inside each replay,
not merely at the earlier interruption hook. Arbitrary external OS mutation
after the final fence remains outside this local lease/OS trust boundary.
Completed-result reuse publishes no new preservation receipt: revalidate its
current command preconditions and existing store/record identity after replay,
but never compare legitimate later evidence to the migration's original digest.
Sidecars must retain safe ownership/permissions/link checks and must never be
deleted manually. A narrow read-only reconciliation path must remain available
when ordinary access rejects pending storage history; it grants no general
write or approval bypass. Real held-reader/canonical-commit, interruption,
drift, preservation and viewer coexistence evidence remains mandatory.

New work admission at the execution lease refuses a WAL larger than64MiB.
This is backpressure, not a hard disk cap: one admitted workflow may overshoot,
and its terminal evidence writes must remain possible. Measure normal peak and
overshoot before delivery; the threshold cannot be silently raised. Observation
remains read-only and available under pressure. Explicit `storage-checkpoint`
bypasses only this growth check, retaining lease/no-live-group, historical WAL,
safe sidecar and current owner/handoff/sequence validation. With no active owner,
all three ownership arguments must be omitted and the empty cursor revalidated.
It needs no current source approval and grants none. Close validation readers,
use SQLite TRUNCATE checkpoint outside a transaction with the existing timeout,
and inspect busy/frame counts and remaining WAL bytes. Incomplete checkpoint is
an explicit refusal; preserve readers/sidecars and retry only explicitly after
the interfering owned reader stops. Preserve logical records, artifacts and
immutable migration receipts. No dashboard endpoint or automatic scheduler may
invoke maintenance. SQLite itself retains its normal writer-side lifecycle.

The fixed commands are `storage-wal` and explicit `storage-reconcile`, each with
the same `--evidence-dir`, `--owner`, `--handoff` and `--expected-seq` as the
active D ownership. Select exactly one authorization route:

- `--execution-id X` retains GRAPH-WAL-TRANSITION-V1. X names the same-handoff
  reviewed/applied/closed D implementation scope. Its genuine runtime, primary
  CLI and graph-contract afterimages must explicitly declare
  `GRAPH-WAL-TRANSITION-V1`. Existing V1 history and source/epoch checks retain
  their original meaning.
- `--request-id C` selects GRAPH-WAL-TRANSITION-V2 for a legacy store whose
  reviewed D installation did not include that declaration. C must be the latest
  D completion request under the exact active owner/handoff/sequence/head, with
  an independent recorded review, no findings or in-scope limitations, and
  `CURRENT_ENGINEERING_COMPLETION`. Its source, graph, registered passing checks,
  recovery epoch, complete ordered D criteria/tests and existing engine binding
  must be current. At least one actual accepted/applied/closed D implementation
  scope named by that completion is required; its originating handoff may have
  been released and its afterimages need not contain a WAL marker. Completion
  remains `implementation_authority: false`; only this explicit owned command
  authorizes the fixed storage effect.

V2 freezes the completion ID, canonical parsed request SHA, exact raw review SHA,
existing completion binding, scope request/review/closure hashes and original
handoff prefix in its versioned intent. Request hashes use the existing canonical
JSON digest; reviews use their original stored bytes. Mixed V1/V2 records refuse.
New and pending DELETE transitions replay current completion authorization
before intent publication and again immediately before switching. A normal
successful switch also replays current authorization immediately before the
first result, followed by the final preservation fence. Only explicit
already-WAL reconciliation uses the historical acknowledgement exception above.
Historical V2 reads replay frozen completion/scope/handoff bytes in the supplied
database snapshot, without recursively observing current completion or requiring
later source and evidence to remain frozen. An already completed receipt can be
reused only for the same command identity and store; reuse grants no new source
or completion authority.

Neither route is a viewer endpoint or automatic `next` mutation. Both or neither
selectors, unknown IDs, wrong tasks, unapproved/open scopes or changed ownership
refuse before storage publication or change. Changed source refuses a mode
transition; the historical acknowledgement-only exception grants no
current-source authority. Neither no-op file edits nor invented historical WAL
declarations may be used to obtain V1 authorization.

#### Local viewer operation

From the repository root, after the installed workspace dependencies and
Playwright Chromium are present:

```sh
PYTHON_EXECUTABLE="$(python3 -c 'import sys; print(sys.executable)')"
node scripts/masterpiece/dashboard/server.mjs --evidence-dir /absolute/private/graph-evidence --port 4317 --python-executable "$PYTHON_EXECUTABLE"
```

Open the exact `http://127.0.0.1:4317` address printed after a successful build
and bind. The process must remain running; Ctrl+C stops only the viewer and its
read-only collectors. Port collisions fail explicitly; choose another local
port rather than terminating an unrelated process. The viewer never initializes
missing graph storage or starts/retries checks. Missing prerequisites remain
visible errors, not a new empty evidence store. Never expose this listener with
a tunnel, Vercel deployment or a non-loopback bind.

The build reuses installed portal TypeScript/Vite/React/MUI/Emotion without
reading application env files or writing build assets. The local OS, Python,
Node, installed web toolchain and Chromium renderer are named local verification
dependencies, not authenticated independent reviewers. Test results must remain
bound to admitted source and this explicit environment; a toolchain change must
not preserve an unchanged-looking approval.

Dashboard-source bare type imports must resolve from the same portal package
boundary as its runtime aliases; unrelated workspace-root React declarations
must not override it. Relative imports and dependency declarations retain their
own containing package scope. The registered browser case must build and render
from the actual repository dashboard directory as well as its disposable drift
fixture: a private copy alone can hide real-root resolution failures. Strict
typing must remain enabled; suppressions or invented declarations are not a fix.

The parent resolves an absolute Node executable and passes only that named input
to the isolated worker; do not broaden its fixed system PATH. The worker
validates that input and carries only the named
`BRIGHTPATH_GRAPH_NODE_EXECUTABLE` into fresh graph CLI children. It never
restores application environment variables or an expanded search path. Before accepting
verification, fingerprint actual Node, the explicitly launched Chromium and its
resources, the installed transitive dependency/optional/peer resolution closure,
lockfiles, modes, file bytes and directory inventories. Discover packages
through actual Node entry resolution, not manifest presence alone.
Manifestless resolved packages and entries shadowing/escaping their declared
package fail closed; lookup-directory additions must invalidate cached absence.
Bound capture to 512 packages, 20,000 inventory entries and 2 GiB of file bytes.
The isolated Node helper, renderer startup and rendered-browser regression wait
for completion, actual failure or explicit cancellation. They retain the inventory
bounds and distinct HTTP/UI responsiveness assertions. An
in-process cache may reuse content hashes only after replaying its complete local
OS inode/device/mode/size/mtime/ctime, symlink/resolution and absence witnesses.
Any change forces a fresh capture. The local OS metadata semantics are an
explicit TCB assumption, not signed provenance or a durable approval cache.
Renderer source, toolchain and built artifact identities remain distinct;
source/toolchain changes require a restart and a visible stale-build warning.
Renderer observation is single-flight, timestamped and refreshed at most every
five seconds; fresh graph data never silently upgrades an old running renderer.

Loaded browser code MUST retain an immutable build-injected input identity,
derived from the captured renderer source and toolchain with a versioned domain.
The compiled constant and server expectation use the same capture and terminal
drift witness; strict typing describes that actual producer. This input identity
is distinct from the post-build artifact hash, not circular self-hashing, signed
attestation or a value learned from the first API response. Each poll sends one
fixed identity header. Missing, malformed, duplicate or mismatching headers MUST
refuse browser-facing CURRENT_BUILD and omit the legacy running-artifact field.
Server state and artifact remain separately labelled observations. The browser
also compares its compiled identity independently and requires page reload until
matching code is loaded; stale server inputs separately require server restart.
Neither identity nor header grants authentication, execution or review authority.
Test same-origin replacement while the old tab remains open, replacement before
its first API response, reload recovery and an unchanged-build restart without a
false mismatch. Preserve source/toolchain drift and HTTP/privacy/process tests.

Standalone collectors have explicitly owned process groups for bounded TERM/KILL
cleanup. Enclosed tests keep collectors and a directly launched Chromium in the
already retained worker group. Use Playwright through CDP rather than its
detached launcher; actual installed browser/helper group membership is checked.
Never signal the enclosing worker's whole group. Timeout, overflow or another
forced stop with unverified descendants prevents automatic recollection; a
remaining registered descendant keeps the attempt fenced and non-admitted.
The hostile browser fixture must follow that same enclosing-group rule, not
create an untracked nested session. Outside registered execution the test wrapper
may own and clean its isolated session. These are trusted fixed binaries and
local process semantics, not an OS sandbox against arbitrary session-escaping
code. Full GRAPH-EXECUTION acceptance remains separate.

Graph, ownership/check history and canonical authority are separate timestamped
views. Each full collector has no elapsed completion deadline and an8MiB output bound.
Their30,5 and60-second intervals are requested queue cadence, not independent
launch promises. One fair, due-ordered queue coalesces requests and permits only
one expensive collector at a time. A finite initial round samples each class
once serially; afterward, each completed or failed/aborted collection incurs a
monotonic cooldown of nine times its active duration (10% expensive wall-time
duty, not exact aggregate CPU usage). Initial data has no elapsed completion
deadline. A105-second
collection implies roughly16minutes of cooldown; expose queue/cooling state and
next eligibility without refreshing an old sample or extending its freshness.
HTTP polling does not enqueue extra work or reset due ordering. Explicit
cancellation stays an error even if the collector subsequently emits success. Cached results remain
explicitly stale/unavailable when refresh fails. Each ordered history is limited
to its newest 200 records with total and omitted counts. Bootstrap and completion
reviews have no common clock: retain up to 200 of each, group by kind and show
newest-first order only within that kind, never invented global recency.
The graph canvas limits100 matching
nodes and exposes search rather than silently presenting a partial full graph.
Terminal test duration is read only from the hash-matched retained log. Live
timing is the viewer's first-to-latest observed-live sample span, labelled apart
from an unknown executor start time; stale samples do not accrue invented live
duration. Stopping/restarting the viewer resets only that ephemeral timing.

The separate activity lane requests a read-only SQLite snapshot every5seconds
without an elapsed completion deadline and with a64KiB stdout bound. It reads only one active
handoff base (at most8MiB), bounded256-byte identifiers/text and the newest row
for each fixed registered task (at most16 registered kinds). Missing, malformed,
oversized or partial storage is an explicit error, never initialized/repaired.
It does not acquire the executor lease, replay source/history/approvals, or
provide source-binding or permission fields. Each item is NOT_REVALIDATED:
recorded RUNNING/PASSED and observed process-group presence are not proof the
actual attempt is running or verified (stale rows and group reuse are possible).
Viewer-only first-to-latest presence samples never invent the executor start.
Raw ownership cannot update the canonical graph marker or selected instruction.
Cheap samples must not clear canonical errors, advance their observation times
or make deferred authority look current. Full validation remains unchanged.

Unverified process cleanup in either lane blocks both lanes, aborts an active
sibling and suppresses late success publication until explicit viewer restart.
Stop cancels queues/timers and cleans only owned processes. Real performance
acceptance requires a5-minute process-tree load/update-age observation, activity
first sample within15seconds of HTTP readiness and subsequent samples within
15seconds on the admitted host. Record cold build/listener time separately and
require the full `GRAPH-RUNTIME` worker to finish successfully
when the viewer is launched/restarted AFTER that worker is already running. Warming
the initial round first or passing with the viewer stopped does not prove this
coexistence. Delayed/stale canonical samples remain an explicit usability limit,
not fresh approval or a claim of bounded timing under arbitrary machine load.

Registered `test_graph_dashboard.py` cases exercise collector read-only/source/
control boundaries and invoke the fixed Node HTTP/process and real Chromium
browser tests. They require full test counts with zero failures, cancellations,
skips or todos. Browser protocol fixtures are synthetic; actual current-data
rendering and evidence-store preservation must also be rehearsed before delivery.
The explicit completion mapping admits only GE-DASHBOARD-001..004 and requires
all their fixed case identities; it does not alter C's recovery-history consumer.

Within each registered-check projection, recovery validation is snapshot-local:
capture attempt rows and exact first-row generation mappings with one full
validation, inspect receipts, then validate a fresh terminal snapshot and refuse
drift. A final bounded artifact/process check follows semantic replay. It uses
nonblocking, no-follow opens and validates regular owned single-link descriptors
before reading. No proof is shared across public calls, and controller/bootstrap/
completion terminal rereads remain intact. The fixed D003 snapshot regressions
cover count, mapping, late mutation, process and filesystem-substitution cases.
Their success does not replace the real retained-store observation.

Construction order is explicit: after repair-capable admission is established,
build general completion, then admit the admission task's evidence, complete
execution, joined integration and tool parity. GRAPH-COMPLETION has precedence
over GRAPH-ADMISSION when GRAPH-TASKS is current and coordination is free.
An active handoff is never stolen: retain its findings and explicitly release
it before assigning the graph-selected successor. General completion must
independently verify its own criteria without requiring itself already complete;
the fixed GRAPH-TASKS bootstrap MUST NOT be expanded to certify it.

Every setup task declares its finite supporting spec, test, CLI, worker and CI
paths alongside the implementation boundary. These are reviewed construction
dependencies, not a directory-wide grant or permission to change unrelated
controls. A missing future test module remains only intended work: implementation
must wire it into registered discovery and CI, with a removal mutation that
fails verification. The catalogue's paths alone do not execute or prove tests.
The exact bounded runner is included for measured suite/budget maintenance;
declaring it does not authorize arbitrary commands or hiding failed attempts.
The completion-driven amendment explicitly controls elapsed-time policy.

Under INV-VERIFY-052, GRAPH-TOOL-PARITY declares the exact supporting path
`.github/workflows/code-quality-gates.yml` for the common graph contract's CI
environment provisioning and invocation wiring, including Chromium required by
the registered dashboard tests. This covers neither deployment nor permission
changes or unrelated workflow controls. TASKS owns this declaration and its
regression assertion; it does not implement the workflow. The separate closed
engineering namespace still requires an independently reviewed GRAPH-ADMISSION
allowance for this exact path before parity can obtain a workflow write scope.
The declaration alone grants no implementation or completion authority.

The narrowly reviewed admission policy permits that one exact workflow path and
rejects every other workflow/action path. CI installs Playwright Chromium before
the shared local-gate invocation because the dashboard contract launches the
installed browser; a package install alone is not browser evidence.

New owner-requested catalogue work must preserve a finite construction route.
TASKS owns the exact existing `test_graph_completion.py` supporting test path
because changes to task ordering/dependencies affect its selection fixtures.
That path does not authorize changing `graph_completion.py` under TASKS, replacing
independent evidence with real approval flags, or weakening old assertions. When
the owner requests the read-only local dashboard, first admit this supporting
scope preparation without changing scheduling behavior; then separately review
its task declaration and affected fixtures. The dashboard declaration must
include narrowly owned fixed-target completion integration so its later delivery
can admit its own independent evidence and release to a distinct successor.
It must not wait for a lower-priority task to create that missing mapping while
remaining permanently highest-priority itself. A declaration or supporting path
alone does not implement the viewer, approve its evidence, or complete setup.

### Engineering bootstrap evidence (INV-VERIFY-052)

TASKS owns the narrowly reviewed declaration addition of
`scripts/masterpiece/test_graph_handoffs.py` to GRAPH-DASHBOARD, because the
dashboard's admitted storage mode changes the existing concurrent-release
fixture's setup. This declares supporting ownership only: D must separately
review its exact fixture change, preserve the real concurrent release and both
snapshot assertions, and retain unreceipted-mode refusal. TASKS cannot alter that
fixture or approve the storage transition through this declaration repair.
Retain the candidate failure and explicitly release/reassign coordination for
prerequisite implementation; retained descendant ownership permits prerequisite
review, not out-of-task implementation scope.

TASKS also owns the narrowly reviewed declaration of
`scripts/masterpiece/graph_execution.py` and
`scripts/masterpiece/test_graph_execution.py` as D supporting paths for the
measured publication-history replay defect. This permits a separately reviewed
D correction of repeated recovery-generation validation within one consistent
SQLite snapshot per execution-record observation, with regressions for the
same boundary. Preserve complete lineage, schema, mapping, orphan, legacy and
per-attempt validation; no global cache, cross-transaction execution-inventory reuse, skipped
history or automatic retry is permitted. The
declaration does not itself authorize changes to `graph_repairs.py`, its API,
general execution policy, task priorities or prerequisites. The separate
DASHBOARD history-performance purpose below is limited to its existing declared
supporting paths and requires its own exact independent scope review. TASKS changes only this
ownership contract and its declaration tests, never the executor implementation.
D must separately obtain exact scope review and prove retained-history-shaped
cost regressions, hostile evidence refusal and actual governed application
under the completion-driven timing policy. Keep the original timeout, exact recovery and all
prior findings. E retains its own full acceptance and joined-execution proof;
neither the declaration nor D's supporting fix completes E or D by itself.

TASKS additionally declares a narrowly reviewed D supporting purpose in those
same execution and test paths: validate the complete scope inventory once per
existing execution-record snapshot. This is declaration authority only; D must
obtain a separate exact implementation scope before changing the executor.
Preserve validation of malformed unrelated scopes, original validation order,
first-match lookup semantics and every execution's scope/review/base/purpose
comparison. Load the inventory only when the original execution path requires
it; an empty execution population must not acquire a new validation precondition.
The public scope-record observer still validates independently and accepts no
caller-supplied already-validated inventory or approval flag. Each invocation
and each initial/terminal observation retains its own fresh validation; no
cross-call cache, skipped history or changed transaction ownership is authorized.
Elapsed completion follows the completion-driven amendment. Prove a precise call-count
regression, hostile unrelated and per-execution evidence refusal, caller-owned
transaction preservation and concurrent-commit visibility at the next snapshot.
Actual retained-state timing must cover the previously slow continuation path,
not only the cheaper post-rebind refusal path. This amendment changes no task
paths, priorities or dependencies and authorizes neither general completion
snapshot batching nor a change to the recovery API or execution policy.
TASKS owns this supporting-purpose declaration and its declaration assertion;
it does not implement scope-inventory batching or approve D/E completion.

One fixed bootstrap adapter may admit **GRAPH-TASKS only**, against these exact
criteria: `GE-TASKS-001` (complete catalogue/source bindings), `GE-TASKS-002`
(scope, authority and unsafe-input refusal), `GE-TASKS-003` (actual DAG/primary
selection), and `GE-TASKS-004` (retained parent/child findings and recovery).
This breaks the dependency on the general completion adapter being built later;
it does not approve that adapter, product requirements or the entire setup.

Preparation binds a nonce, task, named independent reviewer, active engineering
handoff identity/sequence, graph/source binding, exact current registered check
attempts and criterion inventory. A pending request is retained/reused, never
silently restarted. A separate reviewer authors criterion-by-criterion inspected
boundaries, evidence and falsifiers. Import pins the request and response hashes,
replays the real registered receipts and rejects stale source, substituted
attempts, missing/duplicate criteria, unresolved in-scope findings/limitations,
self-review identity and changed handoff checkpoints. Failed reviews stay
retained; another request requires explicit retry.
The request includes retained setup findings. New findings in a successor also
revoke predecessor admission; a released predecessor's unchanged cursor must
not hide contrary evidence discovered afterward.

Trust boundary: this is **operator-attested independent engineering review**
inside the existing private local OS/user/interpreter TCB. The operator must
actually delegate the review and accurately pin its returned artifact. A logical
reviewer name/hash is NOT agent authentication or a digital signature; the same
OS user can forge local evidence and is trusted not to do so. Mechanical replay
and actual independent review are both required. This weaker local authority
MUST NOT substitute for canonical Blueprint review, sweep qualification,
production/release authority or implementation write admission. These exclusions
remain explicit even in a positive review; only unresolved in-scope limitations
prevent this scoped admission.

The controller derives current task evidence by replay, excludes an evidenced
task from selection and exposes explicit coordination release when that task is
still active. It never silently clears ownership. A checkpoint after review
invalidates admission; an exact same-task rebind to the reviewed source or a
nonterminal release may preserve it after full event-chain validation. Changes to
the source or attempts revoke the receipt. A successor handoff remains retained
while affected prerequisite checks/review are renewed; preparation may review
GRAPH-TASKS from an active setup descendant that depends on it. This is
prerequisite repair, not authority to bypass changed implementation scopes.
The same prerequisite-only renewal MUST work while retaining ownership of an
actual generated `BP-RECON-*` documentation task. Validate its closed task class
and actual prerequisite ancestry; merely claiming an engineering role, sharing
a package, or declaring application write paths cannot borrow this authority.
Renewal still admits GRAPH-TASKS only, never Blueprint semantics, implementation
permission, a product release or the descendant's completion. Released, owner,
unrelated, misclassified and ancestry-free handoffs remain refused. The focused
`BlueprintRenewalBoundaryTests` in `test_graph_bootstrap.py` cover this boundary.
TASKS also owns supporting-path declarations needed to finish the pipeline.
TASKS owns the exact `graph_product_declarations.py` schema and its
`test_graph_product_declarations.py` tests, plus the internal canonical paths
`docs/product/PRODUCT_DEVELOPMENT_TASKS.json` and
`docs/product/PRODUCT_TASK_BOUNDARIES.json`. This declaration permits separately
reviewed loader/schema work, not invented product tasks or approved boundaries.
Absent catalogues must remain explicit decomposition gaps; schema/source validity
never supplies semantic, execution, completion or release authority. Consumer
imports must bind these inputs through the existing invalidation and verification
closures. No JSON command, caller-selected recipe argument or silent empty-package
completion is authorized by reserving these paths.
TASKS may change `graph_scope_policy.py` and `test_graph_scopes.py` solely for
exact TASKS-owned catalogue namespace admission, including the existing generated
Blueprint task catalogue. This separately reviewed support may not widen general
product/owner scope or admit arbitrary documentation paths; generation freshness,
current exact write declaration and independent delta review remain mandatory.
ADMISSION additionally reserves the exact new helpers `graph_product_execution.py`
and `graph_blueprint_capture.py` and their matching `test_*.py` modules. Scope
lifecycle source (`graph_scopes.py`, `graph_scope_policy.py`, `graph_admission.py`)
remains ADMISSION-owned, except TASKS' narrow catalogue exception above.
Under INV-VERIFY-052, ADMISSION also owns the exact supporting consumer
`graph_bootstrap.py` solely to recognize typed product descendants and the
separate Blueprint-capture task without weakening independent TASKS bootstrap
criteria. TASKS declares this support; it must not install a bootstrap consumer
that imports the later ADMISSION-owned capture helper. ADMISSION separately
reviews and installs the helper/consumer together, preserving interruption-safe
recovery and the existing independent review, ownership and source checks. This
removes a construction-order cycle, not any task prerequisite or approval gate.
EXECUTION may consume the product execution helper and its tests;
ADMISSION may update only the closed recipe vocabulary, source inputs and
suitability checks in graph_product_declarations.py and their focused tests when
connecting actual fixed verification runners. It cannot change task fields,
package ownership, trace requirements, prerequisite rules or source validation.
COMPLETION/INTEGRATION may extend the named product/capture tests and their
already-declared consumers for actual cross-boundary verification. These are
supporting-path reservations, not implemented adapters or blanket scripts scope.
Blueprint capture MUST satisfy INV-VERIFY-056 canonical fresh-process matrix,
process-evidence replay and anchor reconciliation; local graph review cannot
approve its semantics. No declaration invents product writes or approval.
ADMISSION may change `graph_execution.py`, `graph_completion.py` and their tests
only to carry an independently reviewed product-task class and its typed check
and evidence plan consistently across admission and those consumers. This does
not declare any product requirement approved or replace independent EXECUTION,
COMPLETION or INTEGRATION verification. TOOL-PARITY owns its exact
GE-TOOL-PARITY-004 required-case routing in `graph_completion.py` and supporting
`test_graph_completion.py` assertions so newly enforced CI refusal cases cannot
remain unconnected to completion evidence. TASKS declares these paths and tests
their presence; it does not implement either consumer or grant product dispatch.
COMPLETION may add `graph_review_reference.py` solely to preserve an explicitly
supplied canonical Blueprint review location and replay-derived digest through
the existing hash-bound handoff history. Every consumer must replay canonical
current-source proof; a retained reference is never a retained approval flag.
Its authority and resume regressions remain in the declared authority/controller
test modules. Declaring this currently absent helper proves no implementation.
For its registered worker/viewer boundary, DASHBOARD may update
`graph_repairs.py` and `test_graph_scopes.py` to validate the runtime's
required `viewer_coexistence` evidence on a failed check. A test failure with a
successful viewer, or a viewer-only failure after successful tests, must remain
repairable adverse evidence. This supporting change cannot accept malformed or
unbound reports, admit PASS, expand repair write authority or change general
scope/recovery policy. Exact diagnosis and separate scope review remain required;
ADMISSION still owns independent verification of the general repair lifecycle.

DASHBOARD additionally owns the measured quiet-authority history replay
correction in its existing declared supporting files. Within one SQLite read
snapshot, execution routing may share one fully validated execution inventory,
and recovery-link validation may reuse a historical graph only for the exact
handoff, sequence, graph digest and retained head. First use must validate the
complete handoff chain; each link still proves its own reviews, causal order,
provenance and exact inverse. Repair resolution remains independently replayed.
An owned read transaction must close on success or failure; a caller's
transaction remains intact. Later observations validate fresh snapshots.
Within one CLI or collector invocation, generation-free recovery-link structure
may reuse a successful result only after rereading and fingerprinting every
actual row, row ID, column and relevant table/index schema in its complete
scope/handoff/event dependency set. Stored digests or heads alone are
insufficient. Any changed bytes or schema require full validation. Each return
must be an independent copy; cache capacity is bounded and all entries expire
with the invocation. Histories containing generated capsules always replay
external generator evidence, logs and process checks afresh. This narrowly
permits repeated structural proof by exact current input identity across read
snapshots; it does not cache current admission or relax terminal evidence reads.
This purpose also permits bounded, invocation-local JSON syntax reuse by
content identity, with a fresh decoded tree per call and unchanged duplicate-key
and nonfinite rejection. It grants no cached semantic approval or broader
recovery policy. Independent scope review, hostile-history regressions, actual
quiet collection within the completion-driven timing policy, joined checks and
fresh terminal source/control fences remain required. This pre-anchor purpose
amendment does not complete D or any successor.
Before any resume/rebind, current prerequisite evidence—not only source hashes—
must remain admitted. No source input may be ignored to avoid revalidation.

Use `bootstrap-prepare --owner NAME --reviewer SEPARATE_REVIEWER --handoff ID
--expected-seq N --evidence-dir DIR` to retain the request. Give the returned
request and its digest to the actual independent reviewer. The reviewer authors
a JSON response directly in the private evidence directory. Then use
`bootstrap-record --request-id ID --request-sha SHA --review-sha SHA --input
ABSOLUTE_RESPONSE_PATH --evidence-dir DIR`, pinning the artifact the reviewer
actually returned. `bootstrap-status --evidence-dir DIR` replays admission
read-only. An in-scope negative review is retained and not admitted; explicit
`bootstrap-prepare --retry` retains a new request without replacing the old one.

### Consistent engineering observations (INV-VERIFY-052)

Primary selection MUST compare one before/terminal snapshot of the fixed local
control identities: attempts, handoff heads/cursor, bootstrap/completion review
identities and implementation-scope review/closure identities. A change during
any subordinate replay refuses the mixed selection, including advisory evidenced
release. These identities detect concurrent legitimate transitions; existing
observers still validate full payloads and hashes. The snapshot is read-only,
does not acquire a reentrant execution lease and never creates missing tables.
Terminal source replay MUST precede the final control snapshot, and bootstrap
observation MUST replay source before its final latest-review/head/findings read.
Invalid-graph scoped recovery remains observable without granting write authority.
A returned observation is not durable permission: subsequent mutations still
require their own lease, current source, owner, sequence and evidence checks.
Completion's independently recorded terminal-history defect remains open until
its own owned correction and review are admitted; prerequisite correction alone
does not certify general completion.

### Independent setup-task completion (INV-VERIFY-052)

The separate `graph_completion.py` adapter derives completion only for its fixed
allowlist: GRAPH-COMPLETION, GRAPH-ADMISSION, GRAPH-EXECUTION, GRAPH-INTEGRATION
and GRAPH-TOOL-PARITY, plus the separately owned GRAPH-DASHBOARD fixed integration
and four criteria specified above. Missing current executed cases or independent
review still prevent admission. GRAPH-TASKS retains
its separate fixed bootstrap. Neither
adapter admits product semantics, a parent package, deployment or sweep authority.
Adding a task label or a boolean PASS cannot extend the allowlist.

Each target has four ordered criteria, named `GE-<target suffix>-001` through
`004`. The fixed case inventory in `graph_completion.HANDLERS` is normative
evidence routing, not permission to infer adequacy from a passing test name:

| Target | 001 | 002 | 003 | 004 |
| --- | --- | --- | --- | --- |
| COMPLETION | Exact independent review, typed evidence and noncircular self-construction | Source, check, scope-history and prerequisite invalidation | Retained rejection, explicit release and descendant-led renewal | Authority exclusions, contrary findings and primary successor selection |
| ADMISSION | Exact scope activation and dirty preservation | Outside drift and prerequisite revocation | Causal repeated failed-change repair | Invalid-graph and partial-application recovery preserving original evidence |
| EXECUTION | Actual joined scoped attempt | Interruption with durable identity | Lost-ack and duplicate reconciliation | Live-descendant observation before retry |
| INTEGRATION | Actual spec-to-successor primary path | Missing/stale evidence refusal | Failed-change recovery and resume | No product/sweep authority escalation |
| TOOL-PARITY | All adapters consume the primary graph | Adapters cannot redefine completion | Cross-tool retained handoff resume | CI enforces the shared contract |

A request pins exact current registered attempts, their executed required case
identities, the target trace, prerequisite receipt identities, applied/reviewed/
closed implementation scopes and all retained setup findings. Each criterion's
independent assessment MUST cite its complete fixed case list and retained
applied scope identities, with an inspected boundary, evidence and falsifier.
Missing artifacts cannot be replaced by persuasive prose, module membership,
one arbitrary passing case copied across criteria, or a future filename. Future
execution/integration/parity and recovery cases remain unexecuted intent until
implemented and discovered by the registered worker. Parity uses the declared
`test_graph_integration.py` surface, not an undeclared test module.

GE-TOOL-PARITY-004 (CI enforces the shared contract) includes the CI graph
recipe's module inventory. `graph_runtime_contract` in `scripts/ci-local-gates.sh`
is invoked with exactly the modules registered in `graph_check_worker.CHECKS` (the
projection module and every runtime module), each once, and with a minimum total
test count that is positive and equal to the registered planned count; the
recipe's own guard refuses any other inventory. `CiGraphContractTests` parses the
whole checked-in command, every word after the floor included, instead of
deriving the inventory from the worker registry, and compares it with that
registry and the planned count, so a module added to or removed from either side
alone, a duplicate, an unregistered word anywhere in the command, or a floor
above or below the suite fails a registered test instead of making CI refuse
every run or letting deleted tests pass. The floor equals the planned count: it
is raised with new tests and lowered only by a deliberate edit.

The reviewer must evaluate whether those cases and the actual implementation
meet the criterion; case names alone do not establish semantic correctness or
a real joined execution. Protocol fixtures remain explicitly synthetic. The
finite self-construction boundary proves completion-adapter storage, validation,
revocation and selection without requiring its own already-admitted receipt.
The actual cross-task implementation cycle belongs to GRAPH-INTEGRATION. This
ends verification recursion at the named local OS/runtime/operator/independent-
reviewer TCB; it is not authenticated reviewer identity or product approval.

Registered check source binding includes the finite declared setup write/input
paths, including CI and agent adapters, file modes and absent/present states.
The exact same binding is replayed for completion: hashing a new file only at
completion time cannot retroactively prove an older check tested it.

Evaluate receipts topologically without calling the controller recursively.
Within each completion snapshot, reuse at most one successfully captured bundle
of finding inventory, validated recovery links and direct scope inventory, read
in their established order, then derive each task's history independently.
Failure-free nonempty snapshots read each direct dependency once.
The recovery-link validator retains its
own internal scope validation; no recovery API or cross-snapshot cache is added.
Within this captured bundle, parse each validated scope request once to index
its declared task. A task then replays only its indexed rows, checking that the
request still names that task; an index mismatch must refuse, never reassign
implementation evidence. This does not bypass unrelated corrupt-row validation,
alter row ordering or recovery eligibility, or share approvals across calls.
Only successful complete input capture may be reused. A shared validation failure
leaves the local bundle unset and the next task retries capture; a task-specific
failure does not discard successfully validated shared inputs.
Preserve per-task GraphError fallback, non-GraphError propagation, original scope
ordering and implementation/recovery eligibility. Empty handler populations must
not acquire new history preconditions. Public history observation remains an
independent validation boundary. Initial and terminal snapshots each recapture
all shared inputs; no validated inputs may cross public observations. Returned
task histories must not acquire shared mutable output aliases across tasks.
Prove exact dependency call counts, corrupt unrelated history refusal, task-local
failure behavior, concurrent-commit visibility, terminal invalidation and parity
with the original full history evaluation. Measure retained-store elapsed time
and complete results on identical source/history inputs before claiming speedup.
The target needs its prerequisites, never its own completion. A retained active
target or actual `requires` descendant can renew it without losing descendant
ownership. Shared package membership does not authorize sibling renewal.
The latest request for each target governs; pending/rejected/stale replacement
never falls back to an earlier acceptance. Preserve every request and response;
renewal requires explicit retry. Preparation/import require no open scope and
current owner/sequence, so completion cannot revive an active write permission.

An origin checkpoint or altered target scope history revokes its review. Exact
reviewed rebind/release transitions may preserve it; unrelated later scopes and
empty descendant checkpoints do not invalidate it merely by existing. All new
setup findings conservatively revoke prior setup evidence because these tasks
share a control/source closure; submitters cannot label contrary evidence away.
Source, prerequisites, exact attempts and relevant retained state are replayed
again before admission. Read-only completion observation MUST compare its final
retained-history/head snapshot after the potentially lengthy prerequisite,
registered-check and source replays, so a checkpoint during any late replay
cannot return stale completion. Preparation/import additionally serialize writers
with the execution lease and SQLite transaction; observation grants no durable
permission against a later independent change. No new independent review silently releases coordination:
the primary returns RELEASE_EVIDENCED_HANDOFF before selecting a successor.

Commands: `completion-prepare --task ID --owner NAME --reviewer SEPARATE_NAME
--handoff ID --expected-seq N [--retry] --evidence-dir DIR`; give the retained
request to the actual separate reviewer, then `completion-record --request-id ID
--request-sha SHA --review-sha SHA --input REVIEW --evidence-dir DIR`.
`completion-status --evidence-dir DIR` replays state read-only. The review is
stored only after raw-artifact hash validation and fresh prerequisite replay.
Negative responses remain non-admitted; no command accepts a completion flag.


### Baseline-bound implementation proposals (INV-VERIFY-052)

An intended file list MUST NOT become permission to overwrite an allowed dirty
file. Implementation admission requires a reviewed **exact before/after change
capsule** tied to the current baseline. Dirty targets need an explicit separate
preservation assessment of that delta; path ownership or a baseline hash alone
does not establish preservation of pre-existing work. Proposal preparation grants
no write, implementation, deployment or completion authority.

The workspace baseline records repository root, Git/common/index locations,
HEAD, branch, raw index/stage identity, repository-local Git/ignore inputs and
every tracked plus non-ignored untracked file's type, mode and content identity.
Tracked files are enumerated independently of status flags, including
assume-unchanged/skip-worktree entries. Observation uses a fixed read-only Git
environment with optional locks, fsmonitor and untracked caches disabled;
system/global Git configuration and global excludes are disabled. Repository
ignore files (including ignored, untracked `.gitignore` controls) and Git
info/exclude remain part of the baseline. Adding, changing or removing an
otherwise invisible ignore control invalidates conformance. This explicit
visibility contract is not the engineer's possibly different global Git view.
Ignore-control enumeration is case-insensitive; noncanonical spellings such as
`.GITIGNORE` are refused rather than missed on case-insensitive filesystems.
Ignored embedded repositories are outside the outer Git-visible corpus; their
directory markers are not mistaken for outer-repository ignore files. Hardlinks
remain prohibited write targets, but read-only ignore controls are fingerprinted
even when hardlinked (e.g. dependency-store files).

Candidate writes must name exact canonical files in the declared task scope.
Traversal, case/Unicode aliases, symlink/hardlink targets, ignored paths,
generated-code hand edits and Git metadata are refused. Submodule workspaces
are unsupported until a specific scope adapter exists; never silently omit
their contents. Scope comparison uses the union of old/new paths, preserving
deletions and newly added files. A changed index, HEAD, branch, Git location or
ignore/config input blocks admission, even if worktree bytes look unchanged.

Every capsule records the exact expected before and after image for each file.
Post-change conformance requires those reviewed after images and unchanged
identities for all other visible paths. A deleted file or an unexpected
in-scope hash is not silently accepted. Baseline drift must remain visible;
never reset Git, automatically restore files or replace the reviewed baseline
with the current dirty state to obtain a green result.

Claim boundary: this mechanism detects persistent changes in its admitted
Git-visible corpus. It is NOT an OS sandbox and cannot prove absence of transient
edits subsequently undone, changes to ignored/outside-repository files, network
effects, or semantic damage inside a reviewed delta. Actual independent scope
and preservation review, an activated authority lease, post-change review and
acceptance verification remain required before implementation admission or
completion can be claimed. Source/evidence renewal preserves the original
proposal and successor ownership; rebind alone cannot enlarge the reviewed diff.

The first adapter exposes `scope-propose --evidence-dir DIR --owner NAME
--handoff ID --expected-seq N --input JSON_PATH`. Input is exactly a `changes`
list of `{path, after_base64}` entries (`null` explicitly proposes deletion).
Its output includes the full baseline and capsule; retain it outside the repo.
It is a read-only proposal tied to existing engineering task ownership, not
review admission or lease activation. The separate scope adapter below governs
review and activation; executor integration remains open.

### Exact engineering scope activation (INV-VERIFY-052)

`scope-request` MUST retain an immutable nonce-addressed proposal, its original
workspace baseline, named distinct reviewer, active task/owner/handoff head and
current prerequisite witness. A request may be created only for the currently
resumable engineering setup task. One unclosed request (pending, rejected,
active or stale) excludes every other request in that evidence store. A new
request never silently supersedes the previous baseline or review.

`scope-record` MUST pin the independently authored review artifact hash. An
accepted review identifies every exact before/after change and separately
attests preservation of every dirty target, with an inspected reason. Missing,
negative, stale, self-reviewed or substituted evidence cannot activate scope.
The independent reviewer/operator is explicitly trusted to report actual
review; a logical reviewer name is not cryptographic identity. Activation is
an engineering-only exact-change permission inside that named local TCB, not
OS sandbox enforcement, arbitrary command permission or product approval.
This adapter additionally restricts paths to the explicit engineering-control
namespace in `graph_scope_policy.py`; amending a setup task's path list cannot
authorize application, database, SDK or product-document implementation.
The sole setup exception is the current actual GRAPH-TASKS engineering task,
with its exact closed GRAPH-SETUP payload and matching node/payload identity:
it may propose only its explicitly declared BLUEPRINT_RECONCILIATION_TASKS.json,
PRODUCT_DEVELOPMENT_TASKS.json and PRODUCT_TASK_BOUNDARIES.json under docs/product.
The global engineering namespace does not admit docs/product. Siblings,
owner/kind/class spoofs, undeclared/ignored/unsafe paths and unrelated documents
refuse. Existing BP documentation admission and generated-catalogue freshness
remain unchanged; independent exact-delta/dirty-preservation review is required.
Product
work requires a separate approved semantic/traceability admission adapter.

Current source, workspace, ownership and prerequisite witnesses are replayed
before activation and before an unchanged scope grants implementation authority.
An expected complete after-image yields verification work with write authority
false; a partial application requires reconciliation with write authority false.
Any outside change, review/check witness change, handoff checkpoint or unexpected
content revokes write authority. The original capsule is never refreshed to
match the changed workspace. A negative review is retained, and exact duplicate
imports return the retained result without manufacturing a second activation.

The primary graph exposes the open scope before unrelated work can be selected.
`scope-close` is explicit, owner/sequence-checked, nonterminal coordination
release: it retains the reason and observed conformance state, never restores
files and never completes the task. Handoff release/rebind is refused while a
scope remains unclosed. Bounded execution, post-change independent acceptance,
general completion evidence and full cross-tool integration remain separate
required setup deliverables; activation does not claim any of them.
The observer rechecks workspace and source after prerequisite replay, then
rechecks retained authority before returning. Invalid current graph declarations
route an open scope to `RECONCILE_GRAPH_SCOPE` with no write authority instead
of hiding its retained recovery state. `scope-status` is also a read-only
recovery entry point. The local OS/interpreter and executing verifier remain
the named TCB; this is not protection against arbitrary concurrent hostile
filesystem mutation or destruction of the verifier itself.

Primary commands: `scope-request --input PROPOSAL --reviewer NAME` plus the
existing evidence/owner/handoff/sequence arguments; `scope-record --request-id
ID --request-sha SHA --review-sha SHA --input REVIEW`; `scope-status`; and
`scope-close --scope-id ID --reason TEXT` plus evidence/owner/handoff/sequence.
Retain all inputs in the existing private evidence store. Both registered workers
use the completion-driven policy above. Actual failure requires explicit retry,
never admission of partial results.
The fixed runtime registry runs at most four isolated module processes in parallel;
each module's unittest cases retain their sequential order. All module processes inherit
all admitted lease descriptors and Node identity and remain in the enclosing
owned session. The parent live viewer spans the complete aggregate. Every module
must return its exact planned case inventory and complete outcomes; missing,
duplicated, foreign, malformed, nonzero or timed-out module evidence cannot yield
a successful union. The module wait uses the same completion-driven registry policy; scheduling changes
no registered test or receipt criterion.
Timeout or keyboard interruption MUST run bounded cleanup of the coordinator's
own freshly spawned, unreaped session leader. Validate that exact child/group
identity, send group TERM, allow one second of grace, then send group KILL before
reaping the leader with a five-second bound. Do not poll, wait or communicate
between the two signals: an unreaped leader pins the identity while descendants
may resist TERM. An already-reaped child, enclosing group or merely retained
numeric group never grants signalling authority. Uncertain cleanup stays
INDETERMINATE with its original failure and live-group fence; no cleanup failure
may skip terminal diagnostic retention. The worker must finalize its own viewer
on startup or suite interruption, without signalling its enclosing group or
replacing the primary error with a cleanup error. GE-DASHBOARD-003 routes the
owned-group, interruption and viewer-finalization regressions explicitly.
A further keyboard interruption during TERM grace must still escalate and
reap; failed cleanup logging must never replace the primary exception.
This is bounded process-termination cleanup, not recovery from coordinator
SIGKILL, arbitrary session escape, power loss or reused historical group IDs.
It changes no worker budget, test requirement, review authority or retry policy.
The following numeric allowances and forecasts are retained historical evidence,
superseded by the completion-driven policy above, not current timeout settings.
The previous 158-test runtime measured 169.579 seconds; 15 added repair cases
measured 120.069 seconds before final hostile cases. The independently reviewed
finite increase retains all test identity, timeout and failure requirements.
The preceding complete runtime measured 321.721 seconds; the first 27 completion
cases measured 49.493 seconds outside the worktree before final controller cases.
The preceding 450-second bound included their combined cost and replay overhead.
Recovery's first 28-case repair suite measured 290.310 seconds and five additional
cases measured 77.264 seconds in prospective Git/SQLite fixtures, alongside the
prior full 212-case runtime's 399.983 seconds. Additional inverse/history/epoch
proofs previously required a reviewed finite 900-second cap. The later full
263-case runtime measured 773.028 seconds. Eight additional required completion
consumer/protocol cases measured 135.400 seconds on the applied source in a
separate environment-cleared diagnostic with the viewer running. Their additive
908.428-second forecast is not a complete expanded-battery measurement; the real
271-case attempt separately exhausted 900 seconds without a complete report.
The preceding 1200-second cap provided about 32% margin over that forecast.
The actual later 271-case applied runtime measured 906.747 seconds. The expanded
287-case prospective attempt 85c81183-6460-4dd1-8693-433976f9f671 then exhausted
1200 seconds, retaining WORKER/TIMEOUT/TimeoutExpired at 1200.017059 seconds and
log SHA256 `3fab3537abca05a164308b61cd079edec8704fb3b878947a41f4dff38125ecfe`.
It completed 277 cases, totaling 1103.963402 measured seconds: 273 non-execution
cases took 1001.237 seconds and four execution cases took 102.726 seconds.
The mixed forecast combines that non-execution time with the historical 13-case
execution measurement of 358.390 seconds and the distinct new execution case's
20.035 seconds: 1379.662 seconds, not a complete expanded-run measurement.
The later complete direct 440-case battery measured 1896.091 seconds. The
registered attempt `5cb26d79-903f-4718-8b2c-1506cc17297d` consequently exhausted
the former 1800-second cap at 1800.083199 seconds before it could produce a
complete report. Independent measurement review then set the former finite
`GRAPH-RUNTIME` cap at 2400 seconds (503.909 seconds, about 26.6%, above that
complete measurement), while retaining the 300-second `GRAPH-PROJECTION` cap.
This remains subject to a fresh full registered applied-source verification under
the declared viewer conditions. Preserve both explicit timeout records; neither
a historical forecast nor budget exhaustion excludes every possible stall.
The subsequent 703-case applied attempt
`dec7f192-a728-4269-aa0b-202e3cb3690f` exhausted that former 2400-second
budget at 2401.099577 seconds with no live descendants. It retained 683
completed cases, one separately diagnosed registry-expectation failure, and 20
unfinished Controller/Bootstrap cases. The two unfinished modules had measured
23 Controller cases at a mean of 41.701363 seconds and 18 Bootstrap cases at a
mean of 46.531281 seconds. Running their remaining 11 and 9 cases concurrently
at those means forecasts 458.715 additional seconds, about 2859.815 seconds in
total. The new fixed 3600-second runtime allowance provides about 740.185 seconds
of margin over that forecast. This is not a complete-run measurement: using each
module's slowest observed case for all its remaining cases leaves only about
9.108 seconds, and unmeasured cases or host contention may cost more. The module
wait derives the same runtime registry allowance; projection remains 300 seconds,
four module processes remain the fixed maximum, and cleanup, all case identities,
assertions, complete-report requirements and live-viewer coexistence remain
mandatory. This changes only the verification resource allowance, not product
latency or semantic acceptance. Preserve the failed attempts and require a fresh
complete registered applied-source result; neither the forecast nor the larger
budget is PASS.
It changes the whole-battery resource allowance, not test identities, assertions,
environment isolation, process fencing, source/generation freshness or required
viewer coexistence. Preserve the failed attempt and require a fresh full
registered applied-source measurement, including viewer cold launch/restart
after the worker starts. No timeout, skip, partial result or test-count failure
is admitted, and neither a larger cap nor prospective results are PASS. A later
budget change requires new measured evidence and separate specification/scope
review; the executor must never raise its own cap or retry automatically.

### Reviewed failed-change repair (INV-VERIFY-052)

`scope-request --repair-input FILE` supplements the unchanged exact proposal
with an explicit origin scope, selected failed attempt, `INV-VERIFY-052` clause
and diagnosis. The retained request binds the accepted root and immediately
preceding accepted closed scope, their review/closure identities, original
workspace and exact applied after-image, current owner/handoff, failure bytes,
criterion and non-growing declared scope ceiling. A declaration is only a
ceiling: each additional corrective delta still needs independent assessment
connecting it to the failed criterion, never unrelated feature work.

Closure retains an authority-free application observation independently of
prerequisite freshness. Select the latest applied accepted closed predecessor,
skipping only intervening approvals proven NOT_APPLIED. A partial, diverged or
unknown closure requires explicit reconciliation; it cannot be silently skipped.
Legacy closures may use their retained conformance observation, never acceptance
alone or a coincidentally matching current after-image. Terminated indeterminate
runs may have no report or retain a report/exit code from a formerly live
descendant; preserve and pin the actual variant without relabelling it.
Failure-only report validation also permits setup errors before all planned
tests run and cleanup errors after every test succeeds. Exact planned identities,
observed counts, adverse outcomes, nonzero exit and hash/source binding remain
required. These partial/error reports are never passing-check evidence.
The fixed runtime's required `viewer_coexistence` report remains present on
failure too. Validate its exact shape using the worker's common validator.
A failed test with successful viewer evidence and a viewer-only failure after
all tests succeeded are both retained adverse outcomes; neither becomes PASS.
Missing/malformed viewer evidence, an unexpected viewer field on projection
reports, changed source/artifact hashes, and zero process exit remain refused.
The five `FailureReportViewerTests` are fixed GE-DASHBOARD-003 consumer evidence;
general repair admission/recovery still requires its independent ADMISSION checks.
After an applied repair, another repair requires a new selected failed attempt,
not its parent's pre-change attempt even when source-binding equality happens
to survive. A provably unapplied abandoned approval does not consume that failure.

`GE-ADMISSION-REPAIR-001`: a failed approved change and a second failed repair
remain repairable through the same predicate at request, import and observation;
all original scopes and failures remain immutable. `GE-ADMISSION-REPAIR-002`:
missing/stale/nonlatest origins or attempts, outside drift, changed diagnostics,
unrelated scope expansion and incomplete diagnosis cannot activate repair.
`GE-ADMISSION-REPAIR-003`: an explicitly diagnosed terminated INDETERMINATE run
may retain missing-result evidence without changing its state; live or
unverifiable groups remain observation-only. `GE-ADMISSION-REPAIR-004`: repair
activation and exact application confer no completion or further write authority;
only fresh passing verification and separate completion admission advance work.

The input has exactly `origin_scope`, `failed_attempt`, `clause`, `diagnosis`.
The independent response additionally requires `repair_assessment` with the
exact `repair_sha256`, `criterion`, inspected `diagnosis` and `falsifier`.
Negative reviews remain retained; a pending repair is revoked by new attempts,
findings, changed bytes or ownership changes. Ordinary scope admission still
requires ordinary prerequisites; repair never manufactures RESUME or PASS.
Actual independent semantic diagnosis remains an operator-attested TCB duty,
not a property established merely by a nonempty text field.

Legacy origins recover their declared ceiling only from an exact matching
validated historical handoff graph. Invalid current graph construction before
an attempt exists is explicitly outside this attempt-bound adapter and requires
separate retained-authority recovery, not an unchanged run/retry. Destruction of
the executing verifier/OS authority is likewise not repaired by pretending the
current graph is valid. These boundaries remain open in end-to-end setup claims.


### Explicit inverse recovery (INV-VERIFY-052)

Recovery returns failed or interrupted engineering work to review, not to
implementation success. The fixed inverse adapter can handle an invalid current
graph before a registered attempt exists and known whole-file partial
applications. It MUST preserve original requests, approvals, closures, current
ownership and all diagnostics. Unknown/torn target content MUST be preserved and
refused without overwrite; full execution integration still must prove the real
write primitive's interruption behavior rather than claim this refusal recovers
arbitrary torn bytes. Destruction of the executing OS/interpreter/verifier stays
outside this local authority.

- New ordinary v1 capsules retain exact `before_base64` alongside original
  identities. Existing v1 records without it remain valid; legacy recovery may
  supply bytes only when they match the original size/hash/blob/mode. Never use
  HEAD as a dirty-original backup. Byte capture is bounded to 2 MiB per file and
  must match the stable baseline. Original absence and executable mode matter.
- A recovery v2 capsule grants no authority itself. Only a separate accepted
  inverse recovery review may activate it; ordinary admission refuses v2.
  Restore only original capsule targets, never the wider task ceiling. Restore
  the full original identity, including a deleted executable's mode and an
  originally absent created file. No-op targets add no write permission.
- Close an open origin explicitly and nonterminally first. Primary selection
  must then recommend `PREPARE_EXACT_RECOVERY` for a retained invalid/partial
  origin, including the closed-origin interval. This is not write authority.
  Pending review, unknown lineage, missing historical authority and live workers
  remain non-dispatchable. Wholly absent legacy handoff storage must still route
  to initialization; partial storage must refuse.
- Bind the accepted origin/root, exact historical graph and handoff head,
  current source witness, current baseline, owner/head, purpose and diagnosis.
  Recovery of a failed repair restores that repair's before-image, not its
  earlier root's success; retain the earlier authority graph and failed attempt.
  Current graph or bootstrap success is not a recovery prerequisite. Current
  executable/control bytes, modes and declared absent/present inputs remain
  bound through the existing finite runtime closure over the historical graph;
  historical source never masquerades as current valid graph evidence.
- Preserve unrelated CURRENT edits exactly, while retaining their difference
  from the original baseline. Original and recovery baselines remain distinct.
  Git/root/index/ignore-authority changes are refused. Preserved outside edits
  may leave the graph invalid; report that state without undoing outside work
  or promising the whole checkout has been restored.
- `scope-request --recovery-input FILE` binds a separate independent inverse
  assessment. Creation, import and observation replay the same predicate and
  terminal workspace/source/control witnesses. One effective scope remains.
  Only `IMPLEMENT_EXACT_RECOVERY` permits the exact reviewed inverse; full
  application returns `VERIFY_RECOVERED_WORKSPACE` without write permission.
  Partial recovery returns `RECONCILE_PARTIAL_RECOVERY`; after explicit close,
  a separately reviewed inverse-only continuation may keep the same root.
- A successful close atomically validates a historical restoration proof and
  advances the derived recovery generation. Duplicate acknowledgement must not
  repeat the advance. Reconciliation validates each exact inverse, original
  approval, graph/head, causal order, complete target set and preserved outside
  inventory. It must remain historically valid after later ordinary reviewed
  implementation, without changing an old partial closure to NOT_APPLIED.
- Before dispatch, an attempt binds to the current recovery generation in
  additive `graph_attempt_epochs` storage. Explicit recovery request creation
  initializes legacy mappings under the lease/transaction; read-only commands
  never create or repair them. Missing/orphaned rows, partial schema and unknown
  generations refuse. A pre-recovery receipt cannot become current merely
  because source bytes match again: project STALE and require a fresh registered
  run. Check generation again before admission; retain all old result bytes and
  states. Primary and scope witnesses must cover the mapping identity.

Use `recovery-propose --recovery-input RECOVERY --input ORIGINALS` with the
existing directory/owner/handoff/sequence arguments, then ordinary
`scope-request` with the returned proposal and the same `--recovery-input`.
RECOVERY is exactly `{origin_scope, clause, diagnosis}` with INV-VERIFY-052;
ORIGINALS is `{before_images: [{path, before_base64}]}`, normally an empty list
when the original capsule retained its bytes. Each accepted response additionally
has `recovery_assessment` with the exact recovery digest, purpose
`RESTORE_TO_REVIEW`, independently inspected preservation and falsifier.
No command silently restores files or acquires production authority.

A's recovery component is not full GE-ADMISSION-004 completion. C separately
owns consumption of validated reconciliation in completion history and its
hostile/positive consumer tests. Keep A incomplete while its source changes
invalidate C; after checks and TASKS renewal, release A so the primary selects C.
C's owned consumer implementation, combined-source verification and independent
review precede release back to A for full acceptance. Do not widen A's paths or
silently erase contrary history to avoid this construction boundary. A real
independently reviewed retained-store recovery, fresh checks and primary
progression remain required; synthetic prerequisite/reviewer fixtures are not
that evidence.

The completion consumer MUST use `graph_repairs.recovery_links` inside its
existing read snapshot rather than duplicating inverse validation. Retain the
original application state and request/review/closure hashes for each accepted
scope. A derived reconciliation descriptor binds the validated root, ordered
inverse/continuation identities and final restoration scope; it may reconcile
only those exact historical records, never an unrelated or unresolved failure.
Unknown application states and missing restoration proof remain refusals.
Historical reconciliation does not consult today's workspace to reinterpret an
old restoration, and does not rewrite a partial closure as `NOT_APPLIED`.

Completion history and each criterion's cited scope allowlist MUST use the same
derived implementation-evidence predicate: an ordinary `MATCHES_PROPOSAL` scope
that is not a restored-away root and is not an inverse/continuation, or the
separately reviewed one-time setup installation defined below. Recovery
purpose and reconciliation metadata are projections of validated records, not
reviewer-supplied approval flags. Inverse-only history cannot satisfy completion;
even when genuine later work exists, neither its restored-away predecessor nor
an inverse can be cited as positive implementation evidence. A separately
reviewed genuine implementation plus current recovery-generation checks remains
necessary. Preparation and import retain the existing execution lease and SQLite
write transaction; current source/checks are replayed before admission. Changed
links invalidate pending import and current completion; terminal observation
compares history after the potentially lengthy source/check replay.

Historical format validation MUST preserve genuine legacy review records as
historically valid, not corrupt solely because their scope projections predate
recovery metadata. Only the exact prior projection shape may use the prior
historical predicate. Current admission and replay MUST explicitly require the
new derived eligibility metadata; legacy or partly missing metadata cannot be
current implementation evidence. Preserve old bytes and require a fresh review
rather than rewriting historical receipts or upgrading their authority.

### One-time installed setup image attestation

The already installed GRAPH-EXECUTION, GRAPH-INTEGRATION and GRAPH-TOOL-PARITY
source images have an explicit one-time review bridge. It records their real
installation provenance; it is **not** an ordinary implementation scope and
does not reclassify the earlier inverse, divergent observation or failed runtime
attempt as successful. Future changes use ordinary reviewed scopes.

After all setup source edits are frozen, run one registered `GRAPH-PROJECTION`
and one `GRAPH-RUNTIME` at the same final binding. Then use
`setup-install-prepare --owner OWNER --reviewer SEPARATE_REVIEWER --handoff ID
--expected-seq SEQ --input INPUT --evidence-dir DIR` under the active E handoff.
INPUT is `GRAPH_SETUP_INSTALLATION_INPUT_V1` with five
ordered `steps`: E source, I source, P source, D viewer correction, E contract
delta. The D correction pins six exact files to their declared D/E owners and
provides repair provenance, not a new D completion. Each step has
`task`, `stage`, absolute `candidate_path`, `candidate_sha256`, absolute
`manifest_path`, and `manifest_sha256`. The first four candidate and manifest digests are
fixed in `graph_execution.py`. Every candidate has exact `changes` with
`path`/`after_base64`; each manifest names the path's baseline or before SHA
and after SHA. Repeated paths must form a contiguous image chain and final
after-images must equal the live source. The separately retained contract delta
states the E-owned bytes changed after the original E candidate; the viewer
correction has its own stage. The input and review artifacts remain private.

An independent reviewer assesses all five stages and the explicitly retained
deviations from ordinary per-scope checks. Its response cites the returned
`request_id`, `request_sha256`, `reviewer`, `binding`, exact `exclusions`, empty
or explicit `findings` and `in_scope_limitations`, and ordered `steps` with
`task`, `stage`, exact `paths`, `boundary`, `evidence`, `falsifier`. Record with
`setup-install-record --request-id ID --request-sha SHA --review-sha RAW_SHA
--input REVIEW --evidence-dir DIR`; `setup-install-status` replays the exact
images and final registered receipts. A positive attestation yields separate
`ATTESTED_INSTALLATION` history entries for E, I and P, each still requiring
its own independent task-completion review. The accepted installation remains
historical implementation provenance after later source changes; current task
completion still needs fresh source-bound checks, prerequisites and review.
Altered candidate, manifest, retained receipt or review bytes revoke historical
provenance. No production or product authority is granted.

### Durable review/decomposition handoffs (INV-VERIFY-052)

The graph MUST retain a selected task before handing it to an agent. The first
handoff adapter covers review/decomposition only: its write scope is empty,
and it cannot grant implementation, deployment or completion authority. A
handoff captures the exact selected node, graph, source binding, unresolved
gaps, owner and normative instruction paths. It is coordination within the
private local evidence trust boundary, not an authentication system.

At most one handoff is active in the shared workspace. Creation and checkpoint
append use the same execution lease as local checks plus atomic SQLite
transactions. Each mutation supplies the expected handoff ID, logical owner and
event sequence; a stale or different caller MUST NOT overwrite another update.
The hash-linked event history preserves every checkpoint and finding. A later
checkpoint cannot delete or silently rewrite a previously recorded finding.
Findings also survive release and reassignment to a new owner. Observation uses
one SQLite read snapshot so a concurrent release/checkpoint cannot manufacture
a mixed-history corruption report. Schema creation is transactional; additive
initialization refuses a partial schema or missing cursor rather than repairing
it silently and losing ownership.
User text, a checkpoint or a release reason MUST NOT mark work verified/done.

An explicitly supplied canonical Blueprint review location MUST be normalized to
an existing private directory and paired with its replay-derived receipt SHA-256.
Eligible assign/rebind may retain that reference in the existing hash-bound
selection; read-only observation must not write it. Resume consumes the latest
explicit reference across validated base/rebind history, including released
handoffs, and replays canonical current-source proof on every observation. A
reference is not an approval cache. Missing legacy keys mean absence; a latest
null, malformed, missing, stale or substituted reference must not fall back to
an older success. Explicit replacement still requires canonical replay.
History traversal uses one current SQLite snapshot, preserves caller-owned
transactions and validates cursor/event integrity; it cannot create a second
planner or bypass source/control fences or early recovery precedence.
`graph_review_reference.py` is an impact-bound source, and the fixed authority/
resume/real-SQLite tests are required GE-COMPLETION-004 evidence.
The captured review-envelope digest identifies that retained reference. Anchor
reconciliation instead consumes `authorized_review_evidence_sha256`, derived by
canonical process replay for the exact external semantic evidence. These hashes
are not interchangeable. Neither may come from a caller, a graph receipt or a
fallback field; missing/substituted authorization must refuse. The fixed
`BlueprintEvidenceDigestTests` exercise the real matrix and anchor algorithms
with explicitly synthetic process inputs, including wrong-envelope rejection.
They are required GE-COMPLETION-004 checks, not genuine Blueprint approval.

`next` resumes the active handoff with its latest checkpoint and retained
findings. A changed graph retains ownership and history but requires explicit
revalidation/rebinding, never an automatic new task or lost progress. Rebinding
must verify that the same task remains engineering-owned and eligible under
current prerequisites; it never reclassifies a review as implementation.
While an engineering task is retained, task selection for prerequisite renewal
MUST stay within that task and its actual transitive prerequisite closure, never
shared-package siblings selected only by global priority. Once its prerequisites
are current, the same retained task MUST remain selectable for rebind even when
higher-priority siblings are stale. The internal `include_handoff=False` option
suppresses the handoff response wrapper, not retained ownership constraints.
An already evidenced active task still requires explicit release, including
through internal selection callers. A removed or no-longer-engineering target
MUST refuse rather than fall back to unrelated global work. With no active owner,
global priority applies unchanged except for product reachability: an admissible
product task precedes every higher-priority node outside its prerequisite
closure, and a declaration that admission would refuse (its recipe does not
derive, or a referenced requirement disposition is one feature admission rejects)
is never selected and, when eligible, is reported by the primary
REVIEW_OR_DECOMPOSE and BLOCKED results. Live
workers/applications, open scopes,
invalid-graph recovery and failed checks retain their existing precedence;
terminal source/control witnesses surround every selection path.
Tests MUST compose the actual no-owner assignment, recursive prerequisite
selection and same-owner rebind callers with stale higher-priority siblings.
Receipt doubles in those tests are not independent approval. They supplement,
not replace, real retained-store progression and separately reviewed correction.
Primary selection MUST collect its top-level local, canonical, bootstrap,
completion and ownership observations at most once per invocation along each
applicable path. A retained owner's prerequisite instruction MUST be derived
from that same observation set and ancestor closure, not recursively replayed.
This does not remove subordinate observers' independent internal replay fences.
`next_work` retains its existing result contract; `next_observation` additionally
exposes the fixed bootstrap/completion/canonical observations used by selection,
only after the existing terminal source replay and final control snapshot pass.
Early execution, recovery, open-scope and live-worker branches retain precedence
and represent unobserved components as `null`, never fabricated current evidence.
Reuse is limited to this invocation: no global cache, saved approval or
caller-supplied validated facts. A later invocation MUST observe changes afresh.
This producer is not dashboard delivery: the viewer must separately consume its
safe projection and demonstrate actual retained-store collection/rendering within
the completion-driven collector policy. Repeated top-level calls, late drift,
changed controls, early recovery and fresh subsequent observations are falsified
by the fixed controller regressions; synthetic receipts are not real admission.
Releasing a handoff records a nonterminal reason and frees coordination only;
the task and its unresolved findings remain open. Status is read-only. Existing
evidence stores require an explicit additive schema upgrade; never recreate or
overwrite their attempt history to obtain a fresh-looking session.

Use the current `next` result's graph hash for assignment. Subsequent mutations
require the exact handoff ID and event sequence returned by the last observation.
`next` and `handoff-status` can be run in a fresh process to recover the checkpoint.

```sh
python3 -B scripts/masterpiece/engineering_graph.py init-handoffs --evidence-dir /absolute/private/graph-evidence
python3 -B scripts/masterpiece/engineering_graph.py assign --evidence-dir /absolute/private/graph-evidence --owner codex-main --expected-graph GRAPH_SHA
python3 -B scripts/masterpiece/engineering_graph.py checkpoint --evidence-dir /absolute/private/graph-evidence --owner codex-main --handoff HANDOFF_ID --expected-seq 0 --input /absolute/private/checkpoint.json
python3 -B scripts/masterpiece/engineering_graph.py handoff-status --evidence-dir /absolute/private/graph-evidence
python3 -B scripts/masterpiece/engineering_graph.py rebind --evidence-dir /absolute/private/graph-evidence --owner codex-main --handoff HANDOFF_ID --expected-seq 1 --expected-graph CURRENT_GRAPH_SHA --reason 'Reviewed changed inputs and prerequisites'
python3 -B scripts/masterpiece/engineering_graph.py release --evidence-dir /absolute/private/graph-evidence --owner codex-main --handoff HANDOFF_ID --expected-seq 2 --reason 'Transfer review ownership; task remains open'
```

Checkpoint input has exactly `summary`, `next_action` and `findings`. Each finding
has `id`, `clause` (a current normative clause or `NEW-CLAUSE`) and `detail`.
No completion or closed flag is accepted. Rebinding is only appropriate after
reviewing the reported impact and satisfying current graph prerequisites.

### Read-only canonical authority projection (INV-VERIFY-052/053/056)

Graph authority status MUST call the existing control-plane validators, never
interpret a stored approval flag, zero counter or filename as proof. Blueprint
semantic admission requires current-source process-evidence replay AND anchor-
mode reconciliation using only the replay-derived receipt digest. It satisfies
the semantic-review gate, not the product package or its implementation tests.

Convergence projection requires canonical state/anchor/reconciliation/repeat
replay plus an exact current clean audit-input comparison, including when zero
repeats exist. Historical evidence alone MUST NOT make a changed checkout
current. Replay failures remain explicit blockers. The projection MUST compare
graph and canonical-state bytes and each admitted authority's full source
fingerprint again before publishing results (including bound inputs absent from
the graph's document list), perform no
state transitions, and never launch reviewers or modify the sweep counter.
Evidence attached to a node with unresolved graph prerequisites remains
`EVIDENCED_WITH_GRAPH_GAPS`; it does not silently satisfy its predecessors.
Primary selection MUST combine independently replayed canonical proof with
current engineering task/package evidence in a finite dependency closure. A
canonical gate becomes available only when its actual graph prerequisites are
available too; engineering package completion alone cannot supply its proof.
In particular, completed Blueprint tasks plus canonical semantic-review proof
must unlock BLUEPRINT-SEMANTICS instead of leaving a permanent routing dead end.
Ignore pre-populated canonical gate flags, reject mismatched graph projections,
unknown/duplicate gate entries, and preserve owner authority. Empty product
packages remain incomplete. Authority-composition and primary-controller tests
are fixed GE-COMPLETION-004 evidence, not real semantic approvals.

### Bounded execution admission (INV-VERIFY-052)

#### Exact scoped publication and joined verification

GRAPH-EXECUTION's fixed adapter in `graph_execution.py` implements execution,
not task completion. Its four criterion cases must prove the actual boundaries:
`test_real_joined_attempt`, `test_interrupted_execution_preserves_identity`,
`test_lost_ack_and_duplicate_dispatch` and `test_live_descendants_block_retry`.
Register them before admitting execution evidence. An independent exact scope
permits construction; E's own completion is not a construction prerequisite.
Protocol fixtures are synthetic authority, not an actual approved joined change.

One retained execution identity is unique to one exact accepted scope. It binds
the original request/review hashes, owner/handoff/head, source, capsule purpose,
recovery generation and fixed ordered check plan. An append-only hash-linked
history retains each physical dispatch, process group, stage, publication intent,
observed application, exit and linked check. No caller-supplied command or generic
completion flag is admitted. Explicit additive initialization must preserve the
existing private store; read-only commands never initialize partial storage.
Replay validates the exact table constraints, typed event payloads and legal
stage/intent/publication order, not only self-consistent hashes. Every check link
must resolve its retained attempt, task, source, generation and preceding plan.
Impossible, orphaned or malformed history is an explicit recovery error.

An exit-time log hash is provisional while descendants remain. At proved
quiescence, append an immutable final log seal, including coordinator-death
dispatches without an EXIT. Preserve provisional events unchanged. Bound log
sealing to an existing quiescent EXIT hash when one was already recorded: a
crash before SEALED cannot authorize changed or deleted terminal diagnostics.
Only a missing or provisional EXIT permits later descendant bytes. Bound log
observation to 16 MiB; refuse unsafe, missing/substituted sealed logs or larger
unadmitted diagnostics without deleting them. Joined checks require sealed,
quiescent application history. Read-only observers validate existing seals but
never create them. Reconciliation seals late descendant output explicitly.

Ordinary and diagnosed repair v1 scopes enter only through
`IMPLEMENT_EXACT_SCOPE`. An inverse v2 enters only through the separately reviewed
`IMPLEMENT_EXACT_RECOVERY` and retains `RESTORE_TO_REVIEW`, exact mode/absence
and restoration-generation semantics. Version alone is never permission.
Pending, rejected, stale, partial, unknown or already-applied scope states cannot
launch a new application. Duplicate invocation returns the retained operation.

Publication has no elapsed completion deadline and promises recovery
from process termination under the named local OS/filesystem TCB. It does not
claim tested hardware-fault or sudden-power-loss recovery. Every target parent
must already exist, be canonical, share the evidence staging filesystem and
support synchronization. Preflight every target and stage before mutating any
target; cross-device or synchronization failure must not trigger an in-place
fallback. Stage exact bounded capsule bytes/modes outside the repository, retain
immutable original capsule bytes independently, synchronize and record stage
identity plus intent before per-file atomic replace or exact deletion. No new
repository staging path, directory, arbitrary bytes or broadened scope is allowed.
Preserve full Git/index/ignore identity and every outside visible file.

Persist the worker group before a nonce-bound stdin handshake allows publication.
Inherit the existing execution lease and enclosing leases; do not introduce a
second lock hierarchy or reacquire an inherited lease. The common runtime fence
must include application and check groups before every writer. Live/unverifiable
descendants prohibit scope, handoff, review, execution and check mutation after
coordinator death. Never signal a merely retained or potentially reused group ID.

After interruption, exact before means unapplied, exact after means published,
mixed known images mean partial, and anything else remains preserved uncertainty.
Do not replay deletion against a recreated target after lost acknowledgement.
Unknown bytes are never overwritten. Duplicate application cannot allocate a
second logical execution. Explicit retry is limited to fully unapplied, quiescent,
reconciled work with current exact authority and retains a new physical dispatch.
Partial or unknown work follows separately reviewed recovery, never automatic
continuation or inverse. Cleanup may remove only exact recorded owned staging
objects; retaining staging is safer than deleting an unknown replacement.

Byte-level application observation must survive invalid graph construction.
Retain exact conformance, the graph error and current source over its retained
authority graph. Invalid graph bytes block checks/admission, not recovery
observation. Exact application is not successful verification or completion.

Scope-close stays an explicit owner action and nonterminal coordination. Once
processes are quiescent, a closed adverse execution yields to the existing
reviewed repair/inverse flow rather than permanently blocking its own recovery.
A later corrective scope takes precedence; old phases/failures are not rewritten
or retired through an unvalidated flag. Validated historical causal links keep
reconciliation visible. A failed joined check yields explicit repair/retry, not
automatic looping or reapplication of source.
An explicitly closed, proven NOT_APPLIED later proposal is retained but does not
permanently supersede the original unchanged execution. Applied, partial, unknown
or still-open corrective work continues to block that original continuation.
After expensive authority/attempt replays, validate full workspace conformance
again before reserving or reusing a joined check; a source-only hash cannot stand
in for outside-file preservation. Mutation CLI verbs exit nonzero for partial,
unknown, failed or indeterminate results even when those states are nested in
their JSON. Successful read-only observation is not successful application.
Each registered coordinator appends a bounded phase, reason, exception class and
monotonic elapsed duration to its existing hash-bound log before recording the
terminal attempt. Timeout, OS failure and invalid evidence remain distinct
diagnostics without changing the indeterminate admission rule. The primary repair
action exposes these recorded facts only after exact log/identity validation;
legacy, missing, altered, malformed or still-running evidence stays unavailable.
Validation also rejects contradictory state, reason, return-code, phase and
exception combinations. Duration starts just before launch; preparation before
that point and cleanup or persistence failures may have no recorded diagnostic.
Such absence remains unavailable, not an inferred timeout or an automatic retry.
Per-case monotonic timing is diagnostic only, does not affect unittest outcomes,
and cannot increase the fixed worker budget or turn a partial run into PASS.

An exact successful closed ordinary/repair execution selects its own pending
fixed checks without requiring renewed pre-change A/TASKS receipts or
`RESUME_HANDOFF`: application itself invalidates those checks. An exact successful
inverse closure likewise selects its own joined checks at the new generation
derived from that validated restoration. Arbitrary generation changes still
refuse. This continuation replays owner/head, original accepted scope, exact
after-images, outside/Git preservation, latest closed scope and current source.
No sibling C/D review becomes an extra E prerequisite. Current independent task
completion remains required later; local check continuation cannot grant it.

The runtime attempt and its execution link must commit together before check
launch. Verification names one explicit fixed check, so a retry after lost
acknowledgement returns that same admitted identity rather than silently launching
the next check. A complete result without durable successful exit/admission stays
uncertain; an explicit check retry retains a new linked attempt and never reapplies
files. Existing fixed check budgets and exact-case/source/generation admission
remain unchanged. An unlinked check cannot be retroactively borrowed.

Primary selection observes live or unresolved application first and retains
terminal source/control fencing, including invalid-graph recovery. The existing
dashboard can safely expose action/node/reason with the execution identity and
phase. This is not a new detailed execution-history UI, and an application must
not be labelled a test/check merely to fit an existing display.

#### Finite metadata revalidation of an interrupted agent-launch correction

An accepted, closed GRAPH-AGENT-LAUNCH engineering execution with sealed, quiescent
application history may receive one explicit `CHECK_REVALIDATED` event when its
original raw index is unavailable after an interrupted handoff. This is a
prospectively authorized, independently reviewed operator installation exception,
not ordinary scope authority, a claim of equivalent old/new index semantics, or
a generic metadata bypass. Ordinary scope comparison and inverse recovery keep
their existing strict Git/root/index/ignore refusal.

The private request binds the original scope request/review/closure, immutable
execution head/check plan, exact owner/handoff/sequence/head, and the new complete
workspace. Only the reviewed raw index change and redundant
`.claude/worktrees/` info/exclude suffix (the original exact or `**/` rule remains) are admitted. HEAD, branch, staged-entry
identity, Git/common/root locations, configuration, other ignore controls and all
unrelated visible files remain exact. Retain current raw metadata bytes; separately
assess current index flags and visibility, explicitly acknowledging that old raw
flags/extensions cannot be proved equivalent without the original index.

The source transition is exactly the reviewed seven-file recovery patch named
by `graph_execution.REVALIDATION_PATHS`: execution, primary CLI, runtime,
completion, their existing execution tests, this contract and INV-VERIFY-052.
Its before/after bytes and dirty preservation require separate review and
recorded operator installation authority. Prepare and inspect that patch before
installation, retain private before-images and installation intent, and use exact
known images under the existing single-writer lease. Partial/unknown installation
cannot activate checks. No new publisher or Git metadata writer is authorized.

`execution-revalidate --execution-id ID --owner NAME --handoff ID --expected-seq N
--input ENVELOPE --request-sha SHA --review-sha SHA --evidence-dir DIR` imports the
pinned private request and independently authored review after exact installation.
It appends to the existing event chain, changes no prior row, and grants no source
write, task completion, product, deployment or sweep authority. Duplicate import
returns that same event; substituted review, later ownership, source or metadata
refuses. The operation is shared Python/retained-store behavior: Claude Code,
Codex and other authorized clients use the same logical owner and commands.

The event begins a new joined-check segment with a **different current source
binding** and unchanged inverse-recovery epoch. Old CHECK_PLAN/reservations and
attempt results retain their original meaning. Fresh GRAPH-PROJECTION followed
by GRAPH-RUNTIME are required in this new segment; old or standalone receipts
cannot satisfy its prerequisites or completion. Full composite workspace,
source, process and control fences apply before reservation/reuse and before a
recovered result becomes PASSED. The observed state is MATCHES_REVALIDATED,
never a claim that changed recovery files still equal the old scope after-images.
The pinned envelope remains one retained no-follow file capture through validation
and append; byte-identical pathname replacement refuses. Each plan retains the
exact source-bound case inventories for historical receipt validation. Later
source changes cannot bypass an unfinished recovered pair; a completed pair stays
valid history against those inventories rather than today's expanded tests.
Completion binds the independently reviewed transition and actual new joined
pair; the existing setup renewals and independent AGENT-LAUNCH completion remain
necessary. The focused MetadataRevalidationTests register these boundaries; their
synthetic reviewers/results do not approve a real transition.

Primary commands (all use the existing retained `--evidence-dir`):

```sh
python3 -B scripts/masterpiece/engineering_graph.py init-executions --evidence-dir DIR
python3 -B scripts/masterpiece/engineering_graph.py scope-execute --evidence-dir DIR --owner NAME --handoff ID --expected-seq N --scope-id SCOPE
python3 -B scripts/masterpiece/engineering_graph.py scope-execution-status --evidence-dir DIR --execution-id EXECUTION
python3 -B scripts/masterpiece/engineering_graph.py execution-reconcile --evidence-dir DIR --owner NAME --handoff ID --expected-seq N --execution-id EXECUTION
# Explicit existing scope-close precedes verification; it is never implied.
python3 -B scripts/masterpiece/engineering_graph.py execution-check --evidence-dir DIR --owner NAME --handoff ID --expected-seq N --execution-id EXECUTION --task GRAPH-PROJECTION
python3 -B scripts/masterpiece/engineering_graph.py execution-check --evidence-dir DIR --owner NAME --handoff ID --expected-seq N --execution-id EXECUTION --task GRAPH-RUNTIME
```

Application or check retry must explicitly pass `--retry`; observation never
restarts work. Actual acceptance requires process-kill/lost-ack/duplicate/descendant
tests in disposable Git/SQLite environments, partial-publication recovery through
close/inverse/fresh joined checks/next selection, failed-check repair, and an
actual useful separately reviewed change through the installed executor. No new
deliberately failing main-store canary is needed. Complete registered checks and
separate E criterion review remain mandatory; this document grants neither.

The first operational increment may run only registered local graph checks.
It MUST NOT execute a command taken from a candidate, requirement, receipt or
caller argument. Product tasks remain review/decomposition work until their
semantic approval and completion adapters exist. A component check cannot
approve a requirement, release, or a ledger CLOSE.

The runtime MUST bind an attempt to the current graph, complete local Python
planner/check source closure and interpreter identity, and compare that binding
again after execution and before admitting its result. It MUST require the
exact discovered test identities, one success per test, no skips, no expected
failures, a successful process exit and an intact result artifact. Empty,
partial, stale, duplicated or edited results MUST NOT advance dependencies.
The runtime/OS/stdlib and the private local evidence directory are its named
trusted computing base; this is local engineering evidence, not signed release
or independent semantic-review authority.

A private evidence directory outside the repository holds durable attempts and
logs. One operating-system lock serializes execution across processes, including
the lifetime of an inherited child. State is committed before launch. An
execution session's process-group identity is durably recorded before a
nonce-bound stdin handshake allows tests to start. Surviving descendants block
dispatch even after the direct worker's lease is released. Nested registered
checks inherit ancestor leases even when creating their own sessions. A live
or unverifiable retained group cannot be bypassed with `--retry`.
An interrupted nonterminal attempt without a held lock is INDETERMINATE, never
implicitly successful or automatically relaunched. Re-observation does not
restart work. Failed/indeterminate checks require explicit retry; their attempts
and output remain retained. Successful unchanged checks are reused only after
revalidation. State creation and execution are explicit commands; read-only
status never creates or repairs state. No command edits canonical sweep state.

Known recovery limit: a retained dead process-group ID may later be reused by
the OS. Such a collision conservatively blocks execution; it does not permit
killing that potentially unrelated process. A future explicit termination-
observation receipt can resolve this while retaining the original attempt.
The executor remains a local single-writer service. Typed product tasks use its
same durable scope, execution, check and recovery path.

Map requirement → accepted spec/decision → task → test/review receipt →
production signal → recovery using reviewed concrete relationships. Closed product
completion adapters, independent implementation admission and exact write ownership
are conjunctive requirements for each enabled product dispatch. Existing local-check receipts,
read-only canonical adapters and review leases do not grant that authority.
Keep next-task selection within the admitted frontier, and test stale receipts, altered relationships,
interruption/resumption, duplicate dispatch, dependency invalidation and owner
exclusions. Run focused checks for affected nodes during repair; after settling,
the **complete** canonical battery, a fresh-process Tier A receipt on the same
commit and ledger CLOSE conditions for every profile module remain mandatory. Graph migration is not product
completion and is not itself a clean sweep.


### Initial Blueprint review capture (INV-VERIFY-052/056)

BP-REVIEW-CAPTURE is a separate engineering task below all actual generated
chapter reconciliation tasks, never another candidate allocation or product
task. Its parent is BLUEPRINT-RECONCILIATION; it depends on the chapter tasks,
not the parent. Keep every existing candidate/requirement/AC allocation exact.
Its documentation ceiling is the existing manifest, ledger and regenerated task
catalogue plus exactly docs/architecture/evidence/BLUEPRINT_REVIEW.json and
docs/architecture/evidence/BLUEPRINT_REVIEW.capture.json. Chapter paths do not
expand. Preparation requires an already structurally COMPLETE candidate with
terminal dispositions, full current trace and no existing independent review;
capture cannot relabel an incomplete ledger or invent owner decisions.

The initial genuine independent review is operator-attested within the existing
local same-uid TCB. Preparation binds actual graph selection, owner/head/sequence,
full workspace/source/control identities, preparer, distinct reviewer, a fresh
nonce, all ordered spans/challenges and the canonical pinned detector contract.
The fixed Codex process uses the canonical sealed executable/Auth/environment,
read-only sandbox and bounded capture facility. Only the exact source-only
subject is copied into its private cwd; no application environment or caller
command is accepted. The complete file inventory is bounded to 4096 files and
64 MiB, with the existing 2 MiB per-file capsule ceiling. Never truncate evidence
to fit. Model review remains a real semantic obligation; copied files or an
operator-supplied fresh_process boolean cannot prove review occurred.

A durable immutable intent precedes the subprocess. Successful exit, unchanged
source/executable/subject, exact event-to-artifact matching, response identity,
complete ordered span confirmations/challenges and no findings/limitations are
required. Failed/partial/duplicate execution and refusal history remain retained;
no automatic retry exists. A parent interruption without terminal evidence fences
new capture until separately reviewed quiescence/recovery is available. A new
explicit owner checkpoint does not clear that fence.

Import replays the actual parent capture and emits only exact prospective
after-images. The pinned generator uses its self-contained validation API to
derive the new catalogue without writing a scratch repository. A separate scope
request/review/execution remains mandatory and replays retained capture provenance.
Generic scope-propose cannot mint this task's import. Completion additionally
requires exact delivered files, fixed BR-CAPTURE-001..004 cases and independent
graph completion review; it never approves Blueprint semantics. Initial review
and capture remain external outputs in blueprint_review.derive_subject. Only a
separate calibrated canonical matrix replay may authorize their exact evidence
digest for anchor validation. A seed conclusion or local completion is not that
digest, signature, matrix evidence or an anchor.

Primary verbs are blueprint-capture-prepare (owner/handoff/expected-seq,
reviewer and a pinned detector-contract input), blueprint-capture-execute
(request-id/request-sha), and blueprint-capture-import (same pins plus review-sha
of actual terminal capture). Every verb uses the existing private evidence-dir.
The import output is passed to ordinary scope-request; no repo files are written
by capture. Scope/import failures retain their original bytes and require review.

After actual capture completion and explicit handoff release, primary selection
may expose PREPARE_BLUEPRINT_MATRIX for BLUEPRINT-SEMANTICS once no admissible
product task is eligible; until then blueprint-matrix-handoff refuses as not
graph-selected. The read-only
blueprint-matrix-handoff requires existing caller-pinned matrix manifest, full
clean source snapshot, common prompt, canonical detector contract and canary plan,
plus a new private round directory and current canonical fresh round/mode.
blueprint-matrix-run uses the existing exclusive .run-round.lock convention and
canonical create_detector_run_plan, run_detector_calibration,
create_detector_admission, create_blueprint_review_execution_contract,
run_blueprint_review and current-source receipt replay. It launches no ordinary
sweep tasks, mutates no canonical state and supplies no release/zero authority.
Existing/partial output directories are refused, preserved and never resumed.
All canonical calibration, full clean-source closure and frozen repeat rules
remain unchanged. Missing real credentials, clean settlement or canonical inputs
are explicit blockers; neither this local handoff nor fixture processes fill them.


### Specification preparation before product semantics (INV-VERIFY-052)

Only an engineering D1 task using CANONICAL-SPECIFICATION-V1 and a nonempty
subset of the five existing Blueprint documentation paths may omit
BLUEPRINT-SEMANTICS from its child execution prerequisites. Its declared
execution prerequisite (GRAPH-TOOL-PARITY on the reviewed core route, GRAPH-SETUP
on the legacy route) and all explicit predecessor tasks remain required. The D1
parent keeps its semantic gate; every code recipe and every D2–D5 task keeps
semantic admission: canonical review on the legacy route, or its exact current
feature receipt on the reviewed GRAPH-TOOL-PARITY core route.
A requirement and AC retain their stable identifiers across D1–D5. Allocation is
unique within `(package, requirement, acceptance)`, with the complete AC inventory
and explicit phase dependencies required in each declared phase.

The closed SPECIFICATION_PROPOSAL_V1 and SPECIFICATION_SCOPE_V1 variants require
current graph selection, exact owner/head/sequence, source/declaration/baseline
binding, actual prerequisite receipts, contrary-finding replay and independent
per-change review. Their SPECIFICATION_S0_AUTHORITY_V1 witness contains no
canonical semantic identity or review reference. It authorizes one exact document
effect and its original historical continuation, never application writes,
requirement approval, profile activation or product behaviour acceptance.
An inverse restores only the original reviewed document images. New source,
changed ownership, altered prerequisite history, negative reviews or changed
recovery generation revoke admission and retain the adverse history.

After the same joined GRAPH-PROJECTION, GRAPH-RUNTIME and fixed specification
check, independent SPECIFICATION_COMPLETION_V1 review establishes only
SPECIFICATION_LOCAL_DOCUMENT_REVIEW. Every mapped case is a structural,
catalogue-freshness or requirement-trace observation; it does not prove that a
product AC's application behaviour exists. The result excludes product behaviour
acceptance, semantic approval and profile activation, and cannot satisfy the D1
parent or BLUEPRINT-SEMANTICS without their independent canonical evidence.

`docs/product/PRODUCT_DEVELOPMENT_PLAN.md` is a separately frozen task/AC review
input, never product authority. Only GRAPH-TASKS may publish that exact declared
support path, alongside its exact catalogue namespace; the global engineering
namespace stays closed to docs/product. Its exact historically declared inverse
is recoverable. D1 references stable plan anchors and binds the current editable
specification/register/manifest documents as dynamic inputs, so authorship does
not substitute stale self-referential approval anchors. A newly discovered task
or criterion needs explicit independent plan/catalogue reconciliation through
that separate support scope before further dependent work.

### Typed product scope and local completion (INV-VERIFY-052)

The typed product adapter uses the same exact executor and primary scheduler.
The fixed recipes below are the complete admitted recipe vocabulary.
Declaration/schema validity, graph source existence, and a reviewer name alone
never supply semantic approval or executed product evidence.

A PRODUCT_PROPOSAL_V1 may become a PRODUCT_SCOPE_V1 only through scope-request
and an independently authored exact per-change scope-record. Retain the original
workspace and capsule, declaration graph/binding, owner/head/sequence, current
prerequisite receipt identities, revocation/findings inventory, immutable
normalized Blueprint review location, outer receipt digest, authorized external
review-evidence digest, subject, matrix and source identities. Closed engineering
and Blueprint request bytes retain their existing formats. Product and inverse
requests have closed tagged variants, not optional approval fields.

New admission MUST replay the current clean full-source canonical Blueprint
process proof and anchor reconciliation through the canonical authority adapter,
using its authorized_review_evidence_sha256. Actual current graph prerequisites
and selected ownership are mandatory; pending requirement dispositions, parent
package labels, arbitrary availability sets, and source existence cannot qualify.
The same current S0 identity, original baseline and control witnesses must still
hold after publication intent and before the first target is replaced.

One accepted request authorizes one exact S0-to-S1 effect. Staged later files
belong to that same effect; they do not create a new semantic scope. Historical
continuation replays the retained original semantic input bytes through the
canonical raw-process/evidence validator, plus immutable request/review,
prerequisite history, contrary findings, latest rejection, normalized review
reference, owner/head, exact after-images, outside/Git preservation, closure and
recovery generation. It MUST NOT project BLUEPRINT-SEMANTICS(S0) as current S1.
A new scope always needs current clean-source proof again. Git settlement or
other source changes invalidate old check evidence; this adapter grants no
settlement authority and never silently carries acceptance onto that new source.

The existing execution identity, publication journal, one-writer lease, explicit
close and atomic attempt/check join remain authoritative. Product backend checks
follow GRAPH-PROJECTION and GRAPH-RUNTIME inside the same execution plan. No
standalone product-check receipt can be imported or retroactively linked.
Duplicates return their retained identities. Failed, partial, indeterminate or
diverged work never retries automatically. Separately reviewed PRODUCT_INVERSE_V1
uses the existing exact inverse and historical recovery-link validators, retains
the adverse origin, restores only known original targets, preserves unrelated
current dirty bytes and all Git controls, and advances the recovery generation
only through the existing validated restoration.

CANONICAL-BACKEND-V1 is implemented only for backend/src write ceilings. Its
fixed code-owned adapter requires Docker preflight; the unchanged canonical
backend runner run/check; a fresh isolated backend dependency installation;
Prisma generation; production build/artifact validation; generated OpenAPI
equality; and exact Jest case output. It binds source, canonical coverage/log
receipt, executable identities, Docker server/image identity, commands/exits,
and nonempty artifact/log hashes. Every AC has a source-bound
"JEST-CASE backend/src/path.spec.ts::full test name" verification anchor and an
actual successful executed case. Empty, skipped, todo, partial, duplicate,
failed, stale or substituted evidence refuses completion. The existing
canonical coverage runner remains necessary and authoritative; the supplemental
case/build run cannot replace it.

CANONICAL-WEB-V1, CANONICAL-NATIVE-V1, CANONICAL-MULTISURFACE-V1 and
CANONICAL-SPECIFICATION-V1 use the same execution-local attempt and check join.
The legacy PRODUCT-BACKEND check identifier remains execution-local for wire
compatibility; it is not a backend-only claim or a global scheduler gate.
Code selects exact commands, package roots and case parsers. Declarations carry
no argv, shell, environment, arbitrary availability or PASS import. Private
materialization preserves every input identity and isolates generated outputs,
toolchain copies and caches. Fixed package/lock/generation/configuration inputs
including absent inputs and modes enter runtime binding independently of task
input lists. Both workers and their fixed child commands inherit execution leases.

Portal/PWA evidence requires types, production build, Vitest, precache and
production-served browser/offline cases; marketing requires production Next
build/types, Node contract cases and browser cases. Shared/native/backend API
consumer coverage includes canonical mobile and legacy SDK freshness plus real
Dart routing, portal and native consumers. Migration coverage requires canonical
DDL/credential/regression checks, exact Node cases, backend and SDK consumers.
Protected SDK/OpenAPI paths stay protected: verification cannot authorize their
publication through a hand-written capsule. Their changes still require the
separate approved pinned generation route. D1 specification admission is limited
to its five declared documents and actual structural/catalogue/requirement trace
checks; app mixing is refused. Structural PASS is never semantic approval.

Native evidence requires the pinned Flutter/Dart toolchain, analysis, exact tests,
APK/AAB/iOS builds and both physical-phone offline captures. Migration completion
also needs production-representative staging apply/isolation/restore/reapply
captures. Typed raw artifacts bind the exact attempt, source, build, environment,
approved profile and every affected AC. No global device PASS field is accepted.
Independent per-AC completion assesses actual adequacy and exact local/external
digests. Device model/cohort, network/memory thresholds and staging realism remain
approved profile facts for that review; synthetic measurements cannot provide them.
Missing genuine device/staging observations block completion even when local
checks pass. These captures attest same-UID operator provenance, not authenticated
hardware identity. Missing owner/profile, clean source, pinned executable,
dependency or device inputs remain explicit external blockers.

PRODUCT_COMPLETION_V1 is independent local per-AC acceptance of an exact joined
implementation, never Blueprint approval, a package completion flag, sweep,
deployment, or release. Reviews bind exact cases and eligible implementation
scope identities plus the complete execution/artifact/environment digest.
Preparation/import require actual target or typed requires-descendant ownership;
sibling, owner and package membership cannot borrow renewal authority. Setup and
bootstrap prerequisites may be renewed by typed actual product descendants.
Latest rejected reviews and changed source, findings, attempts, prerequisites or
recovery links remain blocking. Explicit ownership release may preserve exact
historical S1 acceptance; it cannot make a new source current.

The synthetic product integration exercises the public declaration, handoff,
scope, executor, joined check, independent import, completion and primary next
boundaries. Its authority/setup/backend execution doubles are explicitly
nonqualifying. Real semantic review, actual registered applied-tree evidence,
independent implementation review and all release/sweep gates remain separate.

### Initial capture interruption reconciliation (INV-VERIFY-052/056)

The initial-capture interruption fence above has one explicit resolution path:
blueprint-capture-reconcile, selected by the same primary controller. It replays
original request/intent/lease/process/source/owner bindings, requires quiescence,
and immutably seals failed or indeterminate evidence. The retained lease matches
the current `execution.lock` by inode and owning uid; a device number changed by
a reboot is history only for the lease, while a replaced or re-created lock
still refuses. Detector tool identities keep their exact comparison, so this
reconciliation stays fail-closed after a device renumbering until they are
separately specified. It cannot manufacture a
successful terminal, signal a retained PID, delete history or restart a request.
A new separately requested preparation derives a fresh identity from retained
reconciliation seals and revalidates current complete source. Lost-ack success
remains replayable without redispatch. Unknown legacy launch identity, live or
unverifiable groups, source/owner drift and changed sealed output remain fenced.
The common runtime lease and primary selection preserve this fence alongside
application/check recovery. The separately locked canonical matrix producer
continues to require genuine pinned calibration/manifest/canary/source inputs;
capture recovery grants no matrix, owner, anchor or release authority.


Compact declaration transport is a lossless source representation only. Version
2 catalogues are capped at 2 MiB of raw bytes and 16 MiB of fully expanded
canonical JSON; closed fields, literal tables and every integer reference are
validated, including duplicate/unused literals, booleans and invalid indices.
The bounded decoder charges complete escaped syntax before materializing values
and passes the exact expanded v1 document to the same paired/unpaired semantic
and source validators. Raw transport bytes remain in the source closure. Compact
transport supplies no prerequisite, namespace, requirement, scope or completion
authority. A missing codec refuses v2 while historical v1 recovery remains
importable. Install the T-owned codec before v2 producers/consumers; independent
review and exact inverse cover the codec and catalogue publication separately.


Generated contracts use `generated-propose` inside the selected D3 implementation
handoff. Its optional input contains only ordinary prospective changes. The
closed `GENERATED-CONTRACT-V1` declaration names the hash-bound finite
`docs/product/GENERATED_CONTRACT_PATHS.json` ceiling; only D3 multisurface tasks
that own backend or shared contract source may select it. No D1, D2, D4, D5,
unrelated task or free-form generated path obtains this authority. The adapter
copies exact source into private storage, applies ordinary proposed changes
there, and owns the fixed locked install/Prisma/OpenAPI/mobile Dart/legacy Dart
commands under captured tool identities and a clean environment. It retains the
original and generated bytes, complete ordered commands/logs, durable process
identity, exact source/owner/control witnesses, and the frozen path catalogue.
No caller-generated after-image or imported success receipt is admitted.
The request and owned launch intent, including their containing directory, must
be durably synced before the RUNNING row can exist; the worker cannot perform
generation until both durable acknowledgement and its one-use stdin permit
match. Before a normal worker exit, its still-live isolated session leader must
check quiescence and terminate its own group if descendants remain or cannot be
verified. The coordinator retains INDETERMINATE and never signals a reaped or
retained numeric process group. Timeout/interruption performs bounded cleanup of
only its own unreaped worker, retaining an unknown-cleanup fence. Retained input,
output and log readers use nonfollowing, nonblocking descriptors, regular owned
single-link files, fixed byte bounds and stable before/opened/terminal identities.

The generated route has a separate fixed 16 MiB per generated file and 64 MiB
combined original/after delta bound. Ordinary files retain their 2 MiB bound.
Only backend/openapi.json, the approved Dart runtime sources and finite mobile
package metadata are eligible; FILES and VERSION have exact extensionless path
exceptions. Git metadata, ignore rules, generator control code and unrelated Dart
SDK files remain protected. Any new output outside the frozen ceiling or any
changed generator control file refuses publication and requires a separately
reviewed catalogue or generator-contract amendment. This does not create a
wildcard declaration.

The ordinary and generator-owned outputs form one full exact diff for independent
per-change scope review. A retained process reference is replayed at request,
publication, completion and inverse boundaries; stale source, altered output,
missing logs, live or failed processes and forged/manual generated bytes refuse.
Its launch lease matches the current `execution.lock` by inode and owning uid; a
device number changed by a reboot is history only, while a replaced lock refuses.
The ordinary executor applies only the reviewed capsule. Current freshness,
conformance and SDK-consumer checks remain mandatory joined evidence, with real
device/staging proof required where the selected product recipe demands it.
An interrupted generation has no canonical effects and must reconcile to
INDETERMINATE before explicit retry. Exact inverse recovery retains the original
large generated bytes and historical path ceiling, preserves outside changes,
and grants no new implementation or current semantic authority.

TASKS owns the exact `test_graph_integration.py` supporting path solely for the
existing copied-worker fixture's compatibility with the fixed module scheduler.
The namespace/provider scope declares this path first. The subsequent bootstrap
scope may install the already reviewed worker, cleanup and fixture adaptation
together. The fixture remains explicitly synthetic with changed committed bytes;
no installed worker bypass, omitted case, extra authority or gate waiver is
permitted. The providers boundary retains the legacy worker implementation and
adds only the installed compact module to its fixed registry.

The read-only dashboard's `GRAPH_INDEXED_EDGES_V2` transport retains every node,
every original sorted `requires` list, all six closed edge relation types and the
complete original edge order. Each edge is a triple of source-node index, target-
node index and closed relation index. The renderer decodes these exact references
at model intake to the existing graph shape; no node, dependency or count is
dropped and no UI behavior or authority changes. Legacy unversioned observations
remain readable; a present unsupported version, invalid index, duplicate edge or
changed count refuses instead of silently displaying an incomplete graph. The
8 MiB observer and endpoint bounds remain unchanged. The existing dashboard
dependency and actual Chromium cases cover this representation, with a retained
full 485-task roundtrip and endpoint/browser check before publication.


### Prospective completion of lifecycle construction (G01/G12)

Under the owner's G01–G18 finish-line instruction, GRAPH-TASKS owns one exact
consolidated declaration amendment; it does not certify the declared implementation.
GRAPH-EXECUTION then owns the finite supporting paths listed in its amended
`engineering-graph.json` entry to finish primary lifecycle routing and canonical
ledger generation/recovery. This construction boundary remains engineering-only;
it does not implement product journeys, activate profiles or release production.

The exact addition is: `engineering-graph.json`, `graph_lifecycle.py`,
`graph_owner_evidence.mjs`, `central_verification.py`,
`audit_ledger_generations.py`, `control_plane.py`, `graph_authorities.py`,
`graph_tasks.py`, `graph_completion.py`, `graph_bootstrap.py`,
`test_graph_authorities.py`, `test_graph_completion.py`, and `README.md`, all
under `scripts/masterpiece/`. Scope-lifecycle source (`graph_scopes.py`,
`graph_scope_policy.py`, `graph_admission.py`) stays ADMISSION-owned and is not
added here.
Existing EXECUTION paths retain their earlier scopes. No directory wildcard,
generic job, command import, approval flag or retrospective scope is admitted.
One further finite EXECUTION path is declared for the detector re-pin (owner
decision Option A, 2026-09-14): `scripts/masterpiece/test_detector_contract.py`,
a new hermetic test module for the detector execution contract implemented in
the already EXECUTION-owned `scripts/masterpiece/control_plane.py`. The module
has since been published and `graph_check_worker.CHECKS` registers it in the
fixed `graph-runtime-v1` battery, so a registered check discovers it. That
registry also registers the retained `test_control_plane.py`, so it is not outside
graph ownership: `test_detector_contract.py` is a declared supporting path of
GRAPH-EXECUTION and GRAPH-DETECTOR-COMPAT, `test_control_plane.py` is a declared
supporting path of GRAPH-DETECTOR-COMPAT, and both run in the registered
GRAPH-RUNTIME battery and in the CI graph recipe (GE-TOOL-PARITY-004).
`test_control_plane.py` additionally remains bound to local gate [48].

The implementation must provide closed, source-bound producer/result/recovery
routes for H1/H2, owner Git settlement, CENTRAL, ZERO, both repeats and owner
release/aftercare handoff. Existing canonical producers remain authoritative.
CENTRAL must be independently runnable before an anchor; it cannot use an
anchor-dependent qualifier as its only producer. Ledger schema-v1 history stays
immutable; a separately specified generation transition must preserve every
prior publication/zero proof and invalidate old active qualification explicitly.
Any native/device, product or release proof still requires its own real evidence.

Prepare and independently review the complete prospective implementation before
running construction checks. The existing protocol requires current checks after
the declaration scope, then independent TASKS renewal and actual graph-selected
implementation ownership. The implementation is one separately reviewed exact
scope, followed by required final-source checks and task reviews. No metadata-only
check exemption or self-certifying construction shortcut is introduced.

### Canonical verification before an anchor

The closed lifecycle CENTRAL operation calls
`central_verification.run(root, evidence_dir, lock_dir, source_sha256=...,
state_sha256=...)`. `inputs(root)` derives the preparation pins from the actual
clean checkout and committed state. The adapter runs the four fixed canonical
battery commands, retains their actual results and backend artifacts, and
publishes a `CANONICAL_CENTRAL_V1` receipt only after terminal source and evidence
validation. It does not require an anchor or audit-ledger coverage.

The output directory is a new, empty direct child of the shared canonical round
namespace; its lock is the shared `.run-round.lock`. The graph lifecycle owns
the process tree, inherited leases, operation identity and interruption recovery.
The adapter has no elapsed execution deadline, caller-selected command, automatic
retry or independent scheduler. Every command runs with the fixed restricted
environment and actual executable identities.

`validate(root, evidence_dir, receipt_sha256=...)` replays exact command roles,
source/control/mode/environment pins and the complete retained evidence before
the graph consumes success. A valid receipt establishes only current CENTRAL
evidence. Blueprint admission, anchor freeze, zero qualification, both repeats,
owner Git settlement and release authorization retain their separate gates.

### G01 canonical lifecycle routing

The primary graph owns the complete engineering lifecycle. Every operation has
a closed producer, source and prerequisite pins, exact evidence consumer and
explicit recovery action. Missing product, device, provider or owner authority
stays visible with its precise required input. A declared node without a working
producer/consumer/recovery route is unfinished graph installation.

| Node | Required producer and accepted outcome | Recovery boundary |
| --- | --- | --- |
| GRAPH-SETUP and Blueprint reconciliation | Existing owned setup scopes, checks, independent completion records and captured review/import | Preserve interrupted scopes, contrary findings and source-bound renewal |
| BLUEPRINT-SEMANTICS | Calibrated canonical review matrix and actual receipt replay | Correct actual objections; renew changed source evidence |
| D1–D5 | Approved product-task declarations, their owned work and exact phase-boundary evidence | Preserve pending requirements and reopen invalidated dependents |
| H1 / H1-HARNESS | Actual native origin/classification, complete Flutter execution, four-role replay/interruption harness conformance, and exhaustive finding-disposition evidence under the delivery-plan contract | Graph-owned repair scope or a specific missing proof; evidence establishes only its bound harness claim |
| GIT-AUTHORITY | Owner-authorized protected-branch settlement with the committed launcher, validated by the trusted read-only repository observer | Refresh exact repository/branch/PR evidence; no automatic protected-branch write |
| H2 / H2-LAUNCHER-RECOVERY | Canonical reviewed proof execution, parent-sealed roll-forward inputs and actual reconciliation transition | Preserve exact old/new bundles, partial execution and publication identities |
| CENTRAL | Complete pre-anchor canonical verification and its independently replayable receipt | Observe owned execution, retain actual failure and explicitly recover |
| ZERO | Genuine bounded fresh dispatch; initial ledger bootstrap or a validated later generation; canonical anchor and zero qualification | Exact state/ledger publication, explicit invalidation and fresh review after source changes |
| REPEAT-1 and REPEAT-2 | Fresh-process complete qualification against the same unchanged anchor and generation, followed by validated state advancement | Retain historical proofs; changed inputs restart fresh qualification |
| R1 | Owner-authorized release and aftercare handoff with the approved profile, required production signals and recovery contract | Preserve a specific owner hold; observation never activates a profile or deploys production |

H1's four-role replay/interruption requirement proves harness conformance against
its bound harness fixtures. H1 does not require an H2 qualifying launch receipt,
terminal ledger or roll-forward. H2 produces the fresh complete candidate
four-role proof set after H1 and Git settlement. GIT-AUTHORITY proves the exact
committed reviewed launcher bytes; it does not require the H2 launch receipt.

`H1-HARNESS` requires GRAPH-SETUP. `H2-LAUNCHER-RECOVERY` requires GRAPH-SETUP,
H1 and GIT-AUTHORITY. Their exact declared supporting paths authorize only their
reviewed harness work. They cannot authorize product implementation, generic
commands, alternative proof producers or arbitrary file writes.

Lifecycle operation identity binds the selected node, owner, source, canonical
state, ledger generation, prerequisite receipts and every external input. The
append-only journal records preparation, execution, actual result, exact
publication, recovery and closure. Shared graph leases and the canonical round
lock exclude competing writers and producers. Source-changing results retain
their exact before/after images; Git settlement is a distinct authorized step.

The graph must observe or reconcile an existing operation before accepting a
retry. An interrupted or lost-acknowledgement operation cannot be converted to
success from metadata alone. Healthy execution has no elapsed deadline; actual
failure and explicit cancellation retain owned-process cleanup and evidence.
Required external bundles are versioned and pinned; changing their execution
policy requires a reviewed successor, preserving all historical bundle bytes.

Completion requires a working selection → producer → validated result →
successor chain for every row above, with retained evidence for duplicate,
stale-input, interruption, failure and publication recovery cases. No local
receipt grants semantic approval, claims unobserved device/production evidence,
or substitutes for owner authority.

### H1 recorded harness finding admission

H1's finite finding inventory is exactly `REVIEW-0905-01` through
`REVIEW-0905-09` in `docs/audit/R124_INDEPENDENT_REVIEW_20260905.md`. Its linked
`R124_LOADER_CLOSURE_20260905.md`, assertion-origin, native Vitest and Flutter
component records refine those obligations. The primary record's native
interruption and late-process obligation is included. Product and graph-setup
records are separate work; the historical 135-case result predates these findings
and cannot close them. Bind the complete source records and their exact hashes.

The fixed H1 producer runs every test discovered from the independently reviewed,
pinned external `test_reseal_builder.py` module in one fresh owned child. No
caller-selected module, test filter, command or elapsed deadline is allowed.
Before launch, retain the intent, current source/control, complete bundle,
interpreter/environment and unique ordered case inventory. Its structured result
must account for every discovered case exactly once and retain every failure,
error, skip, expected failure, unexpected success and adverse subtest. A passing
aggregate requires a nonempty exact inventory, successful cases, normal process
exit and settled ownership; counts are derived from the actual pinned module.

The closed input kind `H1_RUN_INPUT_V1` has exactly `kind`, `protocol_bundle`,
`source`, `bundle_review`, `evidence_dir` and `harness_contract`. Source and
directory must match the operation's derived authority. The actual distinct
bundle reviewer binds every member and the complete finding-to-proof contract.
Neither this input nor the bundle review asserts finding completion.

Actual native tests must emit `H1_NATIVE_FIXTURE_INDEX_V1`. Its root keys are
exactly `kind`, `operation_id`, `bundle`, `harness_contract`, `fixture_groups`
and `artifacts`. Every group has exactly `id`, `finding_ids`, `framework`,
`reviewed_group`, `execution_root`, `roles` and `adversaries`. A role has exactly
`role`, `process_receipt`, `stdout`, `stderr`, `native_reports`, `toolchain`,
`source_before`, `source_after` and `mutation`. An adversary has exactly `id`,
`role`, `process_receipt`, `stdout`, `stderr`, `native_reports` and
`expected_refusal`. Artifact bindings are exact `{path, sha256}` references under
owned evidence or an explicitly reviewed durable fixture/toolchain dependency.
Duplicate, missing, substituted or undeclared evidence refuses.

Required frameworks are Jest, Vitest, Playwright, Deno, Flutter and the approved
custom adapter. Required roles are `test_green`, `mutation_red`, `restore_green`
and `overapply_red`. The reviewed contract fixes native recipes, cases and exact
expected refusals before execution. The consumer replays the existing strict
test-contract, toolchain and native report validators against actual process
exit, command/cwd, raw streams, source/loader identities and mutations. It must
prove true assertion class and exact origin, reject runtime-word/later-caller
spoofs, contradictory identity, abnormal exits and infrastructure errors, and
verify role restoration, interruption and final replay. Report parsing alone
does not prove actual native execution or complete loader custody.

Flutter additionally requires its actual package cwd and paired native lifecycle,
complete private package/config/source/SDK/alias closure, explicit supported
assets and generated/plugin inputs, exact startup writes and final source/report
mapping. Unqualified stack/exception/configuration forms stay refused. H1 uses
bound harness fixtures; it cannot require or borrow H2's candidate proof set,
qualifying launch, terminal ledger or roll-forward.

Independent completion uses `H1_FINDING_DISPOSITION_V1` with exactly `kind`,
`reviewer`, `request_id`, `request_sha256`, `source`, `protocol_bundle`,
`bundle_review`, `aggregate`, `native_fixture_index`, `findings`, `limitations`
and `exclusions`. Each finding has exactly `id`, `clauses`, `decision`, `boundary`,
`tests`, `native_evidence`, `falsifier` and `rationale`; decisions are `OPEN` or
`CLOSED`. All nine rows, complete linked obligations, accepted actual native
evidence and the current complete aggregate are required. One OPEN row prevents
H1 completion. Recheck source/control/bundle and every consumed retained artifact
through publication and replay. Actual failed or interrupted work stays retained;
recovery never imports a partial result or rewrites a terminal result as PASS.

### Verification evidence across exact control publication

A canonical state or ledger publication changes HEAD. Reusing an earlier CENTRAL
or qualification receipt therefore requires an explicit validated publication
chain; unchanged final application files alone are insufficient. Keep the direct
exact-source validators strict. Historical replay by itself supplies no current
authority, and mutable-control paths are never a general staleness exemption.

The lifecycle consumer first replays the actual retained original verification
evidence, then compares fresh non-control source content, modes, explicit inputs,
reachable inventory and executable/environment identities. They must remain
identical. Every intervening commit must be a single-parent immediate child that
changes exactly one canonical state or ledger path and uniquely corresponds to
an actual CLOSED lifecycle producer plus settlement result. Replay the owned
execution and canonical producer evidence, and match exact Git before/after
bytes, modes and absence to those produced images. Every control must advance
contiguously; unproduced controls remain unchanged. Empty commits, merges,
unowned writes, ambiguous ownership, intermediate source edits followed by a
revert, or missing/altered history must refuse.

Retain original receipt identities and report the derived control-publication
chain separately. Do not relabel historical verification as a new execution.
Terminal source, HEAD/index, controls, environment and retained-evidence checks
must span the complete derivation. Initial ZERO can use the original pre-anchor
CENTRAL only with this exact chain. Later repeats may consume actual CENTRAL
evidence inside fully replayed canonical qualification, with the same exact
chain covering the subsequent state advancement. This grants no owner, Blueprint,
product or release authority and never admits an unreviewed control transition.

These singleton state/ledger commits are local control publications on the owned
work branch. They do not have to equal protected `main` or `dev`, and do not
constitute protected publication. Initial/final protected Git settlement remains
a separate strict gate through the canonical PR topology. A later merge is not
admitted by this single-parent lineage: replay its actual current prerequisites
before consuming qualification or release authority. No stage permits a direct
push to a protected branch.

### Finite tool-parity governance correction

The lifecycle construction scope may prospectively declare three additional
GRAPH-TOOL-PARITY paths: `.github/workflows/branch-protection-check.yml`,
`scripts/test-verification-workflow-guards.py` and
`docs/ops/BRANCHING_STRATEGY.md`. These exact files join the engineering control
namespace; the current selected task's declared path ceiling and independent
exact-delta/dirty-preservation review remain mandatory. No directory-wide or
product-data permission is added. The invariant specification is already a
declared TOOL-PARITY path.

TOOL-PARITY separately owns the reviewed correction for GitHub's actual
personal-repository fork-setting limitation and the dedicated PR-attestation
App's status source. The provider's HTTP 422 remains evidence of an unsupported
setting, never a successful configuration change. The correction must preserve
the canonical private repository and owner identity, rejection of every fork PR,
disabled private-fork workflow/token/secret forwarding, main-only credential
environments and all applicable protected-branch checks. Organisation-owned
private repositories still require disabled fork creation. Unknown ownership or
unreadable policy remains blocking. This declaration does not install or approve
the correction, configure credentials, transfer ownership, change billing, alter
branch history or claim hosted CI success.

### One-use correction of an unstarted finite setup installation

`ORDERED_SETUP_CORRECTION_V1` is an explicit local bootstrap producer for the
accepted setup transaction, not an ordinary scope, a new scheduler, or completion
proof. It admits only a separately reviewed correction to the six fixed control
paths in `CORRECTION_PATHS` while that accepted transaction has zero stage
bindings, zero completed stages, and no final receipt. Current TASKS ownership,
exact handoff head/sequence, original accepted plan/review, original closed scope,
genuine historical check pair, recovery generation, current source/toolchain,
whole authoritative workspace/index/ignore state, and control inventory MUST
all replay. Original requests, reviews, scope/execution history, and attempt
rows MUST remain unchanged. The bootstrap holds the actual canonical lease
from request creation through independent-review acknowledgment and publication;
this fences old installed writers before the new journal reader exists. EOF or
interruption leaves the request and any journal prefix intact, with no implicit
retry. Superseded dead `RUNNING` rows remain interrupted,
unproven history: only latest-per-task unresolved attempts drive this selector,
while every retained live check group still fences publication.

The reviewed private bootstrap's exact bytes and proposed installed executor
are bound into the correction request. Independent per-image preservation and
per-stage assessments MUST cover both the correction capsule and every changed
future after-image. The future TASKS/ADMISSION/AGENT order, membership and all
unrelated stage bytes remain fixed. Append-only request/event tables retain the
review, producer PID/birth, each durable publication intent and completed image,
and a fresh installed-program observation with inherited lease custody. No
source writes occur before accepted review. Every publication rechecks the
actual zero-stage original, owner, control, full permitted workspace prefix,
and canonical target immediately before rename.

A pending or partial correction fences primary selection and ordinary writers.
There is no automatic retry. Explicit `ordered-correction-reconcile` may finish
only the same accepted capsule's recorded prefix after producer/observer custody
is quiescent. Exact retained staging bytes may be reused; unknown or torn bytes,
changed outside files/index, stale authority, or live/unverifiable custody MUST
refuse. If interruption precedes installation of the new primary executor, the
same reviewed pinned bootstrap supplies this explicit reconciliation operation;
it does not impersonate a pre-existing command.

Only terminal exact publication and a fresh-source observation activate the
effective plan. Stage references retain the original plan request identity and
add the correction request/review/effective-plan digests. Original origin source
and historical passes are never relabelled current. Per-stage independent scope
review and the existing executor remain mandatory for the corrected future
stages. The final combined current Projection/Runtime pair and independent core
completion reviews remain last, before product dispatch. This correction grants
no product, semantic, release, production, or reviewer-identity authority.

### Reservation-bound managed GE candidate transport

Fresh managed bridge work uses the primary scheduler's independently accepted
isolated reservation. The bridge never selects a caller-supplied task. One
retained dispatch UUID is admitted for that reservation; a failed or uncertain
launch is reconciled from its retained process and output evidence. Another
managed launch requires release through the primary controls and a fresh,
independently reviewed reservation. A missing process is not terminal evidence.

`transport-prepare` captures the declared source and independently reviewed
verification closure into a fresh synthetic Git repository. GE can create a
worktree only from that copy. Neither canonical nor reserved Git administration,
private evidence, credentials, environment files, dependencies, or source history
is copied. Exact copy omissions remain visible in the retained projection.
The two reservation lanes retain their existing primary prerequisites and
serialized canonical integration; this transport introduces no scheduler.
A typed product declaration has no setup acceptance trace: its request binds the
exact per-AC executed-case map (`acceptance_id: anchor` entries in declaration
order) as the plan acceptance and the number of mapped ACs as its count, while
setup requests keep their reviewed acceptance anchor and count each reviewed
acceptance id, one when there are none (INV-VERIFY-052).

The acyclic proof sequence is source subject S, independent launch review,
approved envelope A, stored GE plan, exact owner approval, and terminal
candidate. The managed transport runs no Laya or Jev consultation: its reviewed
context records `consult: null`, the launch review request excludes
`decision_consult`, and `transport-prepare` refuses supplied Laya service inputs
rather than ignoring them. Launch needs no decision runtime, Laya READY receipt
or service liveness. The subject's `decision_profile_sha256` remains a constant
shape pin naming the reviewed profile identity; it requires no runtime and
grants nothing. A transport prepared under the retired mandatory consultation
keeps its read-only replay, but its fresh review, launch, owner-approval and run
stages refuse; reconcile it, release the reservation and obtain a fresh one.
Status/recovery cannot create a provider call.

The source-bound bridge execution adapter invokes only reviewed Node and compiled
GE CLI bytes against the retained synthetic seed. The regular worker receives
its native login environment, not decision-provider secrets. Its profile remains
the reviewed long-term Claude profile. The bridge only observes owner
`plan-approve --yes --expect <full stored plan hash>`; it does not issue approval.
`plan.approval_used` and actual `worker.identity_used` before `worker.completed`
remain mandatory. Successful required verification, the actual GE store receipt,
and independently replayed workspace fingerprint must bind the captured bytes.

`transport-run` returns an unapplied reserved-workspace capsule. Independent
candidate review, the existing fixed reservation materializer, primary candidate
admission, canonical exact scope/application/check/completion and publication
remain separate. No GE success or returned capsule approves a requirement,
implementation, release or publication. The current capsule is rechecked after
external evidence reads and before terminal retention under the control lease.
The additive controller snapshot observes private transport identities and never
creates a store or grants another writer.

The reviewed release `5b88af9787f9da00e312268847aee27053be8555` supports the
owner-selected completion-driven modes. The worker policy must explicitly set
`verificationTimeoutSeconds: null`. Only a retained historical decision runtime
must also carry `decisionTimeoutSeconds: null`; fresh transports bind none. The
actual runtime manifest and fresh exact plan approval remain required. An absent
field retains its released default and never means null. Each verification check
waits for completion or cancellation; each historical decision call waited for
completion or caller abort. Required checks, source preservation, bounded output, accounting and
recovery remain intact. Image probes and cleanup retain separate fixed bounds.
The private aggregate pin is authority to use only its reviewed executable inputs,
not task selection, source export, plan approval, completion or publication.

Historical canonical/no-consult ledgers retain their read-only replay and
reconciliation paths; their fresh `launch` and `run` entrypoints refuse. Historical
protocol fixtures may explicitly isolate that retired entry guard to retain
subordinate identity/approval/receipt tests. Separate unpatched tests cover the
actual refusal. `transport-feedback` requires the exact reservation/materializer/
captured-candidate/applied-scope/current independent accepted or rejected completion
join. It retains only an immutable `learning.external-claim-unverified` observation
and the supported draft of six original decision records. A dispatch that
retained no consultation has no decision records, so feedback refuses it before
any artifact or exporter, and canonical-mode lessons are unavailable for it. No
expected labels, memory acceptance, routing promotion, completion or publication
authority follows.
An uncertain exporter process remains a recovery hold and cannot be relaunched.

One combined independent review covers immutable S and the worker/launch/check context; a fresh request carries `consult: null`. The same accepted response fills both typed export and launch references. A follows that response and planning follows A; no second approval is claimed. Only a historical consultation ledger replays its retained INTENT, cost reserve/settle artifacts and terminal bytes through the fixed read-only adapter status. No fresh stage reads a Laya service, and the unrelated existing 7337 service remains untouched.



### Task-specific managed project variants

A reservation transport may explicitly retain a `GE_TASK_PROJECT_VARIANT_V1`
through `transport-prepare --task-project-file <private canonical JSON>
--task-project-sha256 <exact SHA-256>`. This input chooses no task, owner,
provider, policy, export permission or publication authority. The primary
reservation remains the only source of the selected task and write ceiling.
Without this input, the existing V1 template/receipt behavior remains unchanged.

The finite variant names exact absent tester write paths, additional named
optional check descriptors using already registered image identities, and the
one required check-ID selection. Original check descriptors and all mandatory
checks remain. The actual independent launch/export review must approve the
complete commands, material verification inputs, required task coverage and
full effective project. An optional catalogue registration is not optional
when selected in that task's reviewed plan. CLI check IDs, if also supplied,
must equal the retained selection. Qualification checks never replace task
acceptance or canonical product checks.

The V2 source seed retains the original canonical project bytes, exact variant
and their hashes. The V2 pre-review subject binds these, the full derived
project hash and unchanged runtime/provider policy; its V2 reviewed envelope
binds the actual independent response. Only the isolated synthetic project's
tester and appended check catalogue vary. Current dispatch replays the exact
canonical template; historical proof replays its retained bytes and original
runtime identity. GE's actual approved full plan must freeze the tester paths
and selected commands. Exact owner plan approval, worker identity,
source/candidate custody and canonical review remain required; no consultation
receipt is required or created. A variant creates no completion, semantic or
production authority.

### Reviewed local outcome history for later managed dispatches

`transport-learning-prepare` may prepare advisory reuse of an actual current canonical completion/rejection with its retained feedback export, or a quiescent failed/cancelled transport stage with exact terminal receipts. An unknown/interrupted process, missing/tampered log, or successful stage cannot become a failure observation. Early failures create no synthetic check results, six-provider observations, evaluation labels or completion. These private factual observations remain distinct from accepted reusable advice.

`transport-learning-record` binds an independent response to the immutable request, original outcome and exact task/source applicability. Its finite append-only action chain uses REUSE to supersede prior advice and REVOKE to withdraw it; rejection grants no new reuse. The final action slot is reserved for revocation and an exhausted history is not reusable. Retained outcomes, old independent decisions and historical runs are never rewritten. A matching lost acknowledgement reuses its original record rather than repeating review or consultation.

A fresh reservation transport may select exact records with `--learning-ref reservation/request/record-sha256`. Latest applicability, pending review, supersession and revocation are checked before preparation and at each later dispatch. The selected snapshot is bound into the existing independent launch review and worker-brief identity. Current replay and durable dispatch intent share one lease interval. Historical proof replays its originally approved chain prefix; current selection never silently substitutes a later lesson.

Selected history is bound as the reviewed context's `local_outcome_history`; retired consultation ledgers kept it inside `consult`, where only Laya received it as outcomeHistory and Jev's closed cloud_state stayed unchanged. Raw private artifacts and logs never enter a provider prompt or the worker brief. A separately bounded worker_guidance field may reach the actual cloud worker only through the independent lesson review and the existing exact launch review. It conveys advice, not authority. Actual selected task/specification, independent scope approval, owner plan approval, required checks and canonical completion remain mandatory; no provider consultation is. No-history dispatches keep their original null/legacy byte contract. This path does not accept GE memory, label evaluations, grant human acceptance, promote routing or publish shared knowledge.

### Native task-start boundary with optional advice

For a fresh native scoped development task, primary `next` retains its actual
selected handoff and adds a `native_development` sub-action. Codex, Claude and
Cursor must follow `PREPARE_NATIVE_TASK_START` before authoring the governed
change. Use the same private evidence directory and current owner/handoff/seq.
Run primary `native-task-prepare` with the exact reviewed coordinator identity,
summary and generation; its `service` is `null` unless optional Laya/Jev advice
is planned. Retain the returned private request for independent task/source and
runtime review. `native-task-start` with that accepted review (`--input`,
`--review-sha`) grants the start without any provider, decision profile or Laya
service. Only a request that planned advice, through a reviewed owned-service
binding validated exactly as before, may use `native-task-request` to produce
the closed dual-adapter input for the separately governed adapter, and only then
may `native-task-start --dual-evidence` supply its terminal result. Supplied
advice must pass the exact read-only status/accounting replay. A complete pause
is retained as advice and never refuses the start; invalid, incomplete or
uncertain evidence refuses it, and so does advice for a request that planned
none.

A start grant is authorization to begin that exact native task. It does not
claim that a model was launched, authenticate an agent identity, approve product
semantics, approve write scope, establish completion or allow publication.
Independently authored private/manual preparation remains outside graph process
control; a later grant cannot prove that such work happened after the start
review. Advice retained in a grant carries `advice_authority: false` and grants
nothing.
Its candidate still owes genuine current task-start, exact source/scope admission,
independent review and all existing verification.

Pass the returned exact task-start reference with `--task-start-file` and
`--task-start-sha256` to native `scope-propose`, `generated-propose`, or applicable
`reservation-materialize`. Fresh scope admission and new fixed publication
workers replay that provenance. Managed GE retains its separate reservation,
launch review, exact owner-approved plan and candidate custody; a route label is
never a bypass. Creating or independently accepting a reservation does not
itself require a native start or claim native work started.

On unchanged native resume, use `native-task-start --request-id ...
--request-sha ... --owner ... --evidence-dir ...` with the retained grant. This
replays its original review without calling any provider: a grant never
re-validates its advice, while a historical mandatory-consultation grant replays
its original status/receipts. A new task, changed source or runner, or new
dispatch generation needs a fresh reviewed subject; advice remains optional. `native-task-status` and the primary
`REPLAY_NATIVE_TASK_START` sub-action expose retained provenance, not cached
current authority. Historical untagged receipts stay readable, but cannot be
submitted as a fresh ordinary native proposal. Completion renewal, checks,
observation, readiness and the existing closed recovery/ordered-stage protocols
remain distinct and do not recursively require a new start or consultation.

The existing attempt-bound failure repair remains a separate closed route. Supply
its exact `--repair-input` to both `scope-propose` and `scope-request`. Proposal
preparation validates the actual selected failed/indeterminate attempt, retained
closed applied origin and existing preservation/ceiling checks. A missing or
forged repair input cannot suppress fresh native task-start. Generated workers
that already own their retained RUNNING attempt replay the original grant inside
that exact launch/control context and current product authority; they do not
select fresh work over themselves. A reserved candidate retains its original
writer's start provenance even when a distinct, freshly authorized canonical
handoff owns integration.
