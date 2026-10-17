# R124 graph execution checkpoint

Status: bounded local-check execution verified; **end-to-end graph setup remains
open**. This is INV-VERIFY-052 engineering evidence, not product approval,
independent Blueprint disposition, central verification or a qualifying sweep.

## Implemented and checked

- Preserve every current Blueprint candidate and requirement register record.
  Pipe-delimited register parents now retain each known edge and individual
  unresolved-parent gap; impact propagation follows those edges.
- Import the two registered local checks into the graph. The runtime validates
  their handler, authority and dependency contract before selecting either.
  Product, owner, shell-command and sweep identifiers cannot be dispatched.
- Bind attempts to graph bytes, the local Python source closure and interpreter
  identity; verify exact discovered test IDs, successful identities, no skips or
  expected failures, process exit, report/log hashes and unchanged source.
- Retain attempts in a private external SQLite store. An inherited OS lease
  prevents duplicate starts. The worker's process group is recorded before a
  nonce-bound stdin handshake permits testing. Surviving descendants block
  dispatch even if the direct worker dies; nested checks inherit ancestor leases.
- Read-only status never starts work or repairs state. Unchanged valid local
  receipts are reused. Failure/interruption requires explicit retry; previous
  attempts and logs remain. No command modifies canonical sweep state.
- AGENTS, CLAUDE, Cursor, the canonical workflow and local CI gate `[41]` now
  reference/enforce the bounded graph increment under INV-VERIFY-052.

## Retained evidence

Private directory: `/private/tmp/brightpath-graph-evidence.dmRZWV`.
This temporary location must be retained or archived before relying on the
evidence in a later session; this document is not a substitute for its bytes.

Commands actually executed:

```sh
PYTHONDONTWRITEBYTECODE=1 python3 -B -m unittest scripts.masterpiece.test_engineering_graph scripts.masterpiece.test_engineering_graph_runtime
node --test scripts/check-masterpiece-lifecycle.test.mjs
node scripts/check-masterpiece-lifecycle.mjs
node scripts/check-spec-traceability.mjs
node scripts/check-gate-floors.mjs
python3 -B scripts/masterpiece/engineering_graph_runtime.py init --evidence-dir /private/tmp/brightpath-graph-evidence.dmRZWV
python3 -B scripts/masterpiece/engineering_graph_runtime.py run --evidence-dir /private/tmp/brightpath-graph-evidence.dmRZWV
python3 -B scripts/masterpiece/engineering_graph_runtime.py run --evidence-dir /private/tmp/brightpath-graph-evidence.dmRZWV
python3 -B scripts/masterpiece/engineering_graph_runtime.py status --evidence-dir /private/tmp/brightpath-graph-evidence.dmRZWV
```

Results: 44 focused graph tests passed; 26 lifecycle tests passed; lifecycle,
spec traceability and gate-floor checks passed. The full local CI battery and
backend/Flutter/product batteries were **not** run for this increment.

Two actual-source mutation proofs were executed and restored:

- Reintroducing composite-parent handling: the real-register parent/impact
  regression failed (1 test, 1 failure), `parent-mutation-red.log`.
- Removing the retained-live-group dispatch fence: the controlled grandchild
  regression failed (1 test, 1 failure), `descendant-mutation-red.log`.
- Restored aggregate: 44 passed, `restored-green.log`. Controlled processes were
  reaped; no product data or managed services were touched.

The read-only reviewer independently reproduced both original defects, reviewed
the fixes and ran the restored 44-test set successfully. A later prose-only
limitation clarification was followed by another actual local runtime run.
The reviewer did not approve semantic/product/sweep integration.

Final local receipt binding:
`5ef0e7e23d8d03e4b4af2b384de29a73cbfcac9bf7d51835b042ba667580d432`.
`final-status.json` reports both checks `VERIFIED_LOCAL_CHECK`, four retained
attempts (including the prior source binding), and no live process attempts.

| Check | Final attempt / artifact directory |
| --- | --- |
| GRAPH-PROJECTION | `d9a9b4bb-20df-456f-a3b0-58037440cf44` |
| GRAPH-RUNTIME | `608c5574-5480-4df4-b01c-61e632592d68` |

Each directory retains `output.log` and `result.json`; the database stores their
hashes and process outcome. Re-observe before reuse: later source changes make
these receipts stale rather than retroactively proving the new tree.

## Unfinished setup and immediate continuation

1. Map reviewed outcome/specification/decision → vertical task → real test or
   review receipt → production signal → recovery. Preserve the whole Blueprint,
   all 54 countries, institution types and workflows; an unresolved mapping is
   not an exclusion. Do not infer semantic acceptance from populated fields.
2. Connect the existing independent Blueprint-review and canonical verification
   validators as narrowly scoped graph evidence adapters. Missing or invalid
   authority must remain ineligible; do not create another approval flag.
3. Add durable product-task handoff/resumption with reviewed inputs, explicit
   write scope and authority, retaining failed/interrupted findings. The current
   executor intentionally handles local checks only.
4. Integrate current canonical CENTRAL → ZERO → REPEAT-1 → REPEAT-2 evidence
   without changing their admission, fresh-process or frozen-source rules.
   Reconcile the source-bound corpus contract before any qualifying attempt;
   this increment does not reseal it or create a zero anchor.
5. Exercise a representative full graph path, including a falsified spec,
   downstream invalidation, interruption, repair, re-verification and final
   qualification refusal/acceptance at the existing authoritative boundary.
   Complete a fresh independent integration review before declaring setup done.

Known conservative recovery limit: an old retained process-group ID can later
be reused by the OS and block work. Do not kill an unrelated process to bypass
it; an explicit terminated-observation record is the prospective recovery
extension. The OS/runtime/stdlib and private local evidence directory are the
named trust boundary, not independent release or semantic-review authority.

Product BFF work remains paused. Its final password-denial wrapper edit from the
prior product increment still needs its affected test expectation reconciled
and rerun before any current-green claim. No product completion, commit, push,
deployment, or sweep-counter advancement is claimed here.
