# Masterpiece engineering graph and repair loop

Use `docs/architecture/ENGINEERING_GRAPH.md` and `engineering_graph.py next
--evidence-dir <retained-private-directory>` as the primary work selector.
Its `run` and `execution-status` commands delegate to bounded executors;
`authority-status` replays existing canonical review/convergence validators.
Durable review handoffs and checkpoints preserve ownership across sessions;
product implementation dispatch and completion integration remain open. Local-check success
never satisfies the sweep stop test below. The graph schedules every workstream;
repair loops and helper tools operate within its nodes.

A self-improving, spec-driven audit/fix cycle. It stops **only** when the
INV-VERIFY-053 decision for the module is COMPLETE: ledger integrity passes, a
current Tier A receipt is bound to the unchanged commit H, and no critical-category
hypothesis is open (`scripts/masterpiece/convergence_decision.py`). Zero-finding
sweeps and repeat counts are evidence, never a stopping condition; a Tier A row
not yet mechanized keeps the decision PENDING-GATE, never COMPLETE.

## One round
DETECT → CLASSIFY → SPECIFY → FIX → VERIFY → RECORD. Detection is
candidate-first and calibrated; fixes satisfy a clause and sweep its siblings;
central verification runs with zero writers and must bind its result to the
same source identity before and after the run.

## Sweep modes and the stop test

- A complete anchor freezes the angle briefs, scopes, detector configuration,
  required hostile self-review, coverage manifest, and verification contract.
- An **exact repeat sweep** re-runs that frozen matrix against the fixed tree.
  Only a qualifying zero in this mode increments the streak.
- A **fresh sweep** changes or adds audit territory. It never increments the
  streak, even when it returns zero. Any actionable finding resets the streak.
- An incomplete, killed, timed-out, uncalibrated, uncovered, artifact-less, or
  moving-tree run is **INDETERMINATE**, not clean, and resets the streak.

## Why it improves itself
Each mechanism exists because this loop paid for the lesson:

| Mechanism | The lesson that bought it |
|---|---|
| `fixed_titles` is retained for post-detection triage and is never injected as a skip list | a reintroduced defect must be detected again, not hidden by its historical title |
| A failure class seen 3+ times is promoted into **every** angle's brief | the same class kept reappearing in a new file each round |
| A qualifying matrix is frozen for exact repeats | changing angles measures new territory rather than whether fixes converged |
| Every task is admitted against fixed byte/character ceilings before any fan-out | unbounded and count-only shards exhausted context and died without durable evidence |
| Over-reach mutation results become mandatory preservation requirements | fixes kept becoming the next round's regressions (12→7→9→8) |
| Refutation causes become mandatory brief amendments | a 56% false-positive sweep hid a reachability bias; requiring a production caller moved an independent sample from 31% to 88% confirmed |

## Non-negotiable protocol for every fix
1. Prove it with a quoted line, or **refute** it with one — a refutation is a
   first-class result.
2. Fix the cause. Never mask, never widen a constant, never weaken a guard.
3. Regression test **and** preservation tests.
4. **Mutate in both directions**: revert → the regression test must fail;
   over-apply → a preservation test must fail. If the over-reach mutation fails
   nothing, the preservation tests assert nothing.
5. No vacuous tests: assert content and counts, never "not null"/"was called".
   An assertion inside a loop over an empty list passes with the bug present.

## Measurement discipline
A **regression hunt** (diff review) and a **saturation audit** (whole platform)
measure different things. A hunt returned zero highs on a tree where a fresh
sweep found 21 — including card payments dead in production behind a CSP rule.
Both numbers were honest. Fresh saturation expands the anchor; an exact
repeat of a frozen complete anchor is recorded evidence and never advances a convergence streak.

## Completion boundary

The masterpiece counter establishes repository **code convergence**. Production
migrations and edge deploys, credentials and release signing, billing/account
changes, and store submissions remain owner-gated. A code repair that still
needs one of those actions is recorded `FIXED-NOT-LIVE` and surfaced separately;
it is never called deployed or `CLOSED` merely to finish the code loop.

## Commands

    python3 scripts/masterpiece/loop.py status      # ledger + convergence
    python3 scripts/masterpiece/loop.py brief "..." # render the angle brief from state
    python3 scripts/masterpiece/loop.py calibrate <round_dir> --n 16
    python3 scripts/masterpiece/loop.py calibrate-ingest <round_dir> <verdict.json> --stamp <caller_timestamp>
    python3 scripts/masterpiece/loop.py learn <round_dir>   # finding rounds only; zero transitions are refused
    python3 scripts/masterpiece/loop.py --self-test # real cov2/r103 calibration fixtures
    python3 scripts/masterpiece/control_plane.py validate-control-inputs --root "$PWD"
    bash scripts/masterpiece/run-round.sh           # launch a round (resumable)

`calibrate-ingest` exits nonzero below a 70% confirmation rate. The legacy
`loop.py learn` path can update detector-learning state for calibrated findings
only from an exact control-plane bounded dispatch and after replaying the
ledger's durable, checkout-bound zero-bootstrap provenance. It cannot create,
populate, or change the ledger's exact bootstrap-derived audited map, and it
**cannot** count a zero. Persistent coverage and zero transitions have one
supported writer/validator:
`control_plane.py qualify` followed by `control_plane.py advance-round`.

## R122 takeover receipts

The archived `lane_L00.json` through `lane_L50.json` files are candidate inputs,
not results. Import them into an external evidence directory without changing
`state.json` or assigning a verdict:

    python3 scripts/masterpiece/control_plane.py import-lanes \
      --inputs /Users/milto/.Codex/projects/-Users-milto-Projects-BrightPath/masterpiece/r122-takeover-20260822/raw/scratchpad \
      --drafts /absolute/external/evidence/r122-lane-drafts

The importer requires the exact 51-file set, preserves every candidate and its
SHA-256, writes atomically, and labels every item `DRAFT_UNADJUDICATED`. Complete
one `lane_LNN.receipt.json` per lane according to
`lane-receipt.schema.json`. Evidence and test/mutation logs are relative to the
receipt directory; changed-file paths are relative to the repository. `FIXED`
requires a current changed-file digest, passing targeted test log, and a real
revert-fail → restore-pass proof. `REFUTED` requires content-addressed decisive
evidence. `FIXED_NOT_LIVE` requires the full `FIXED` proof plus non-empty
`owner_actions`; it counts only as a resolved **code** item and remains surfaced
in `production_owner_actions`. A bare `OWNER_ACTION` is preserved and
deliberately blocks reduction.

The 469 lane candidates are not the complete candidate inventory. Recover the
interrupted directory fleet separately from its immutable archive:

    python3 scripts/masterpiece/control_plane.py import-fleet \
      --outputs /Users/milto/.Codex/projects/-Users-milto-Projects-BrightPath/masterpiece/r122-takeover-20260822/raw/scratchpad/fleet/out \
      --output /absolute/external/evidence/r122-fleet-candidates.json

This command requires the exact 70 transcripts, recognizes only the 21 outputs
with duplicated terminal result blocks, and content-addresses their 66 emitted
findings. The other 49 prompt-only/failed outputs remain explicitly ineligible
for coverage. Complete a `lane-receipt.schema.json` receipt with
`lane_id: "FLEET"` and one decision for every `F000`–`F065`; importing them is
not adjudication and does not make the killed fleet a completed sweep.

Validate individual receipts while preparing them, then derive the one R122
summary on the final clean source tree:

    python3 scripts/masterpiece/control_plane.py validate-lane \
      --input /archive/scratchpad/lane_L00.json \
      --receipt /absolute/external/evidence/r122-receipts/lane_L00.receipt.json \
      --root "$PWD"

    python3 scripts/masterpiece/control_plane.py validate-fleet \
      --input /absolute/external/evidence/r122-fleet-candidates.json \
      --receipt /absolute/external/evidence/r122-fleet-receipts/fleet.receipt.json \
      --root "$PWD"

    python3 scripts/masterpiece/control_plane.py reduce-lanes \
      --inputs /archive/scratchpad \
      --receipts /absolute/external/evidence/r122-receipts \
      --supplemental-input /absolute/external/evidence/r122-fleet-candidates.json \
      --supplemental-receipt /absolute/external/evidence/r122-fleet-receipts/fleet.receipt.json \
      --root "$PWD" \
      --output /absolute/external/evidence/r122-reconciliation.json

The reducer revalidates every candidate-item hash, receipt, evidence log,
changed file, test, mutation, lane identity, and clean source binding. Missing,
extra, duplicate, stale, or unresolved inputs leave no output; it never derives
`51/51` from a counter or filename prose, and it refuses to reduce if any of the
66 supplemental fleet decisions is missing. Qualification later re-derives all
51 lane receipts plus the fleet receipt, so editing either candidate set after
reduction invalidates the summary.
The lane source fingerprint covers every tracked file except exactly these three
mutable loop-control outputs: `scripts/masterpiece/state.json`,
`scripts/masterpiece/state.json.bak`, and
`scripts/masterpiece/audited_files.json`. This permits the documented ledger
bootstrap, backup, and state transitions after lane adjudication without making
51 honest receipts stale. They may change only through the documented atomic
loop/control transitions; the authoritative state and ledger are validated
independently. Before the final claim, all tracked control outputs must be
committed. Any other tracked-file change makes the reconciliation stale.

### Immutable reconciliation roll-forward

The schema-v2 R122 reconciliation is historical evidence for its original
commit. Never edit its `source`, receipts, or logs after a later repair. When a
repair commit changes any non-control audit input, create a new versioned
roll-forward wrapper. The command validates the v2 receipt in a temporary
detached worktree at its original commit, proves that commit is an ancestor of
the current clean source, and derives the complete non-control changed-path
manifest.

First derive the immutable R122 source anomaly contract and the exact takeover
candidate inventory. The correction is accepted only because all 52 receipts
uniformly declare the same source and the declared Git commit deterministically
derives a different manifest; it never edits or excuses the old evidence:

    python3 scripts/masterpiece/control_plane.py create-origin-correction \
      --reconciliation /absolute/evidence/r122-reconciliation.json \
      --root "$PWD" \
      --output /absolute/evidence/r122-origin-correction.json

    python3 scripts/masterpiece/control_plane.py create-candidate-inventory \
      --r123-candidates /absolute/archive/r123-candidate-index.json \
      --clause-recovery /absolute/archive/clause-workflow-recovery.json \
      --output /absolute/evidence/r123-r124-candidates.json

    python3 scripts/masterpiece/control_plane.py validate-origin-correction \
      --correction /absolute/evidence/r122-origin-correction.json \
      --reconciliation /absolute/evidence/r122-reconciliation.json \
      --root "$PWD"

    python3 scripts/masterpiece/control_plane.py validate-candidate-inventory \
      /absolute/evidence/r123-r124-candidates.json

The external findings file is strict schema version 2. It has `complete: true`,
an absolute `{path, sha256}` `candidate_inventory` binding, the exact generated
`candidates` array (including source and original candidate identities), and
exactly one entry in `dispositions` for every candidate. Each disposition binds
`candidate_id`, `finding_sha256`, `spec_clause`, `disposition`, `rationale`, and
`changed_paths`, and `owner_actions`; only resolved `FIXED`,
`FIXED_NOT_LIVE`, and `REFUTED` dispositions are accepted. `FIXED_NOT_LIVE`
requires both repository changes and a non-empty external owner action.
The union of paths cited by `FIXED` dispositions must equal the derived changed
manifest. The file also carries `candidates_sha256` and
`dispositions_sha256`, computed with the control plane's canonical JSON hash.

Use the same verification-plan shape used by the frozen anchor. The transition
runs every central command and every real fail→restore-pass power mutation
under the detector/finalizer lock namespace, then atomically publishes a new
evidence directory with context-bound logs, copied artifacts, findings, and
plan. Both the evidence directory and wrapper output must be new paths:

    python3 scripts/masterpiece/control_plane.py roll-forward-reconciliation \
      --root "$PWD" \
      --reconciliation /absolute/evidence/r122-reconciliation.json \
      --findings /absolute/evidence/r123-finding-dispositions.json \
      --verification-plan /absolute/evidence/r123-transition-plan.json \
      --evidence-dir /absolute/evidence/r123-transition-evidence \
      --lock-dir /absolute/rounds/.run-round.lock \
      --output /absolute/evidence/r123-reconciliation-roll-forward.json \
      --origin-correction /absolute/evidence/r122-origin-correction.json

Validate it independently, then pass the wrapper anywhere that already accepts
`--reconciliation` (`activate-anchor`, `qualify`, and `advance-round`):

    python3 scripts/masterpiece/control_plane.py validate-reconciliation \
      --root "$PWD" \
      --reconciliation /absolute/evidence/r123-reconciliation-roll-forward.json

To append another repair transition, use the preceding wrapper as
`--reconciliation` and publish a new wrapper/evidence path. Validation always
replays the immutable v2 origin and the complete chain. A gap, fork, stale
endpoint or changed-path manifest, missing/duplicated disposition, copied log,
green-only mutation, or later non-control commit fails closed. Later commits
that change only `state.json`, `state.json.bak`, and/or `audited_files.json`
remain valid.

## Frozen-anchor and exact-repeat sequence

0. Normalize an unsupported/legacy plan through the supported atomic state
   transition. For the current R123→R124 boundary this consumes the already
   declared R124 plan without hand-editing `state.json`:

       python3 scripts/masterpiece/control_plane.py prepare-fresh \
         --root . --state scripts/masterpiece/state.json --round 124

   Commit this control transition before generating a clean-source partition.
   The runner rejects an unsupported mode or a `COMPLETE` next-round plan before
   launching any detector; `prepare-fresh` is the only supported normalization.

1. Generate the first clean-source matrix from every declared manifest angle.
   Each angle retains its own brief and independently resolved scope, then is
   split into contiguous `cN` tasks of at most 40 files. The sweep union must
   cover the complete reachable inventory plus migrations, workflows, scripts,
   packages, and Flutter native release configuration. The pinned hostile review
   remains separately bounded; intentional cross-angle overlap is preserved.
   The `--self-review-ref` argument must resolve to the same commit as the
   `pinned_ref` declared by the tracked angles manifest; it cannot replace that
   source-of-truth choice.
   The production commands accept only the canonical reachable inventory and
   tracked angle manifest inside the explicitly named `--root` checkout. They
   also require canonical `state.json` to be a regular file with identical
   mode, blob, and bytes in `HEAD`, the index, and the working tree. Both plan
   creation and runner validation perform this check before any detector
   fan-out; an external/subset inventory or an uncommitted state is not a
   supported fixture mode.
   An explicitly reachable ignored generated runtime file is hashed into the
   source manifest too, so regeneration or disappearance invalidates the matrix.
   Missing/untracked inputs, empty patterns/surfaces, or an empty review diff
   fail closed. This plan is explicitly pre-anchor and cannot advance the
   convergence decision. The runner keeps `qualification.eligible: false` for this
   fresh dispatch while deriving separate anchor-readiness fields; only a
   complete, clean, writer-free bounded fresh run records
   `anchor_eligible: true`, `anchor_preconditions_met: true`, and empty
   `anchor_reasons`:

       python3 scripts/masterpiece/control_plane.py create-partition \
         --root "$PWD" \
         --reachable scripts/masterpiece/reachable_files.json \
         --angles-manifest scripts/masterpiece/angles/manifest.json \
         --self-review-ref <full-or-resolvable-fix-wave-commit> \
         --prompt /external/frozen-common-prompt.txt \
         --output /external/bounded-partition.json

       MASTERPIECE_MATRIX_MANIFEST=/external/bounded-partition.json \
         MASTERPIECE_ROUNDS_DIR=/external/bootstrap-rounds \
         MASTERPIECE_MAX_PARALLEL=4 \
         MASTERPIECE_ACTIVE_WRITERS=0 bash scripts/masterpiece/run-round.sh

   Bootstrap the v2 digest ledger only from that complete, zero-finding
   dispatch. Any non-empty/non-canonical task artifact, malformed counter, or
   inconsistent terminal aggregate blocks publication. The resulting ledger
   binds the dispatch, zero-artifact inventory, intended Git checkout, and exact
   bootstrap-derived audited map by digest. The writer output is an unpublished
   candidate until it is committed as the sole changed path in the immediate
   child of the dispatch source commit. Every normal replay selects the first
   bootstrap-shaped ledger on the first-parent history, rejects every later
   ledger-touching commit, and requires the index, committed `HEAD`, and working
   ledger bytes to remain exactly that first publication. This single
   publication anchor fixes the external prompt/dispatch choices and ignored
   generated-input digests against later rehashing. Historical replay verifies
   each checked-out tracked manifest/brief/inventory byte against its Git-bound
   digest and treats failure to remove its exact temporary worktree as a
   validation failure; it never relies on repository-local clean/smudge filters
   or a best-effort global prune. The v1 bootstrap invariant is
   deliberately immutable: this schema has no persistent coverage-advancement
   receipt, so the current audited map must always equal the replay-derived
   bootstrap map. Keep that external round directory durable because every later
   coverage read or legacy finding-round learning step replays the bootstrap
   evidence; legacy learning never mutates this map:

       python3 scripts/masterpiece/control_plane.py bootstrap-ledger \
         --root "$PWD" \
         --dispatch /external/round/_dispatch.json \
         --reachable scripts/masterpiece/reachable_files.json \
         --output scripts/masterpiece/audited_files.json

   `audited_files.json` is a tracked atomic control output. Commit only that
   bootstrap immediately after its source commit, then create and run one fresh
   bounded partition on the new clean HEAD before freezing the anchor in step 2.
   The pre-bootstrap dispatch proves
   the ledger's provenance, but its HEAD binding is intentionally stale after
   the ledger commit and must never be reused as the anchor dispatch. Schema v1
   permits no later non-control source commit: supported freeze, activation,
   qualification, advancement, and final validation require the current
   reachable set/digests and complete audit-input fingerprint to equal the
   immutable bootstrap coverage, and require the current commit to differ from
   the bootstrap source only in the three declared mutable control outputs.

2. Freeze the complete, anchor-ready but repeat-ineligible **zero-finding
   fresh-sweep** task matrix,
   round-number-independent common
   prompt, immutable audit-input fingerprint, and committed verification plan.
   The audit-input fingerprint excludes only the three mutable loop-control
   outputs named above, so the required state publication cannot disguise any
   code, brief, test, manifest, or other source change between repeats. The dispatch
   must include at least one bounded `self_review` task:

       python3 scripts/masterpiece/control_plane.py freeze-anchor \
         --root "$PWD" \
         --dispatch /external/anchor-round/_dispatch.json \
         --reachable scripts/masterpiece/reachable_files.json \
         --prompt /external/frozen-common-prompt.txt \
         --verification-plan /external/verification-plan.json \
         --output /absolute/frozen-anchor.json

   Freeze rejects a fresh dispatch that claims repeat eligibility or whose
   derived anchor-readiness receipt is stale, false, or carries any reason.
   It first replays the canonical published ledger and requires both the ledger
   and canonical state to be clean regular stage-0 files whose `HEAD`/index
   modes and blob identities, working-tree raw bytes, and executable bits agree.
   Anchor-mode `run-round.sh` repeats that root-bound control-input and current-coverage
   preflight before launching any detector.
   It writes `/absolute/frozen-anchor.json.evidence/` with durable copies of
   `_dispatch.json`, `_common.txt`, and every zero task artifact; deleting or
   changing any copy invalidates the anchor. The verification plan has exact
   `central`, `power`, and `artifacts` arrays. Its central array is policy-fixed,
   in order, to `docker info`, canonical backend `run`, immediate canonical
   backend `check`, and `env CI=1 SEMGREP_REQUIRED=1 bash
   scripts/ci-local-gates.sh`. It must require both
   `.git/brightpath-verification/backend.json` and `backend.log`. Each power mutation
   supplies `id`, repository-relative `target`, current `target_sha256`, one
   exact `old` substring, its `new` mutant, and the real gate argv. The
   finalizer itself applies that mutation, requires the gate to fail, restores
   the original bytes, and requires the same gate to pass; a command that is
   merely hard-coded nonzero cannot qualify. Artifact entries are
   repository-relative paths and must be non-empty after central verification.

3. With no unresolved `known_open` entry (resolved `FIXED_NOT_LIVE` entries
remain visible with their owner actions) and the immutable R122 receipt plus
every required roll-forward transition valid, atomically activate the anchor.
This does not increment a zero streak. It consumes the planned fresh round atomically
   (R124 here), so it cannot rewind activation to R123:

       python3 scripts/masterpiece/control_plane.py activate-anchor \
         --state scripts/masterpiece/state.json \
         --anchor /absolute/frozen-anchor.json \
         --reconciliation /absolute/external/evidence/current-reconciliation-wrapper.json \
         --root "$PWD"

4. Commit the explicit state/anchor transition so the audited tree is clean,
   attest `MASTERPIECE_ACTIVE_WRITERS=0`, and run the detector. `run-round.sh`
   reads the activated anchor from `next_round_plan`, injects current file
   digests separately, and records the same frozen `question_fingerprint`
   regardless of round number:

       MASTERPIECE_ROUNDS_DIR=/external/repeat-rounds \
         MASTERPIECE_ACTIVE_WRITERS=0 bash scripts/masterpiece/run-round.sh

5. Finalize under a new exclusive lock. The command revalidates the zero
   dispatch, immutable R122 origin, and every roll-forward transition; runs the
   anchor's central checks and at least two
   fail-detecting mutations per power cluster, hashes their logs and required
   non-empty artifacts, and proves the source clean and identical before/after:

       python3 scripts/masterpiece/control_plane.py qualify \
         --root "$PWD" --round-dir /external/repeat-rounds/r124 \
         --anchor /absolute/frozen-anchor.json \
         --reconciliation /absolute/external/evidence/current-reconciliation-wrapper.json \
         --state scripts/masterpiece/state.json \
         --lock-dir /external/repeat-rounds/.run-round.lock

       python3 scripts/masterpiece/control_plane.py validate-qualification \
         --root "$PWD" --round-dir /external/repeat-rounds/r124 \
         --anchor /absolute/frozen-anchor.json \
         --reconciliation /absolute/external/evidence/current-reconciliation-wrapper.json \
         --state scripts/masterpiece/state.json

6. Publish the next round atomically under the same global lock namespace:

       python3 scripts/masterpiece/control_plane.py advance-round \
         --state scripts/masterpiece/state.json --root "$PWD" \
         --round-dir /external/repeat-rounds/r124 \
         --anchor /absolute/frozen-anchor.json \
         --reconciliation /absolute/external/evidence/current-reconciliation-wrapper.json \
         --lock-dir /external/repeat-rounds/.run-round.lock

Repeat steps 4–6 once more after committing the state transition. The second
qualification counts only if its round is consecutive and its frozen question
fingerprint and immutable audit-input fingerprint are byte-identical. A changed
prompt, task path, brief, pinned ref, substantive source input, matrix identity,
dispatch, log, artifact, lane receipt, open owner item, or held lock fails
closed. No command above deploys, applies, commits, or invents R122 completion.

After the R125 qualification is advanced and its atomic state change is
committed, replay all historical evidence before claiming convergence:

    python3 scripts/masterpiece/control_plane.py validate-masterpiece \
      --state scripts/masterpiece/state.json --root "$PWD"

Qualification-v3 logs carry a fresh command-context/role prefix and required
artifacts are copied into each round's `_qualification-evidence/` directory.
Advancement of R125 replays R124's logs, copies, task zero, anchor, and
reconciliation; final validation replays both again and derives the repeat
evidence and the INV-VERIFY-053 decision from them.

### Fresh coverage after a later source change

The original v2/bootstrap-v1 publication remains immutable. A later source
change makes its coverage historical. Use the graph's qualification recovery
handoff and its actual writer/runner exclusion to prepare a new generation:

```sh
python3 scripts/masterpiece/control_plane.py restart-fresh-generation \
  --root "$PWD" --state scripts/masterpiece/state.json \
  --state-sha256 <exact-committed-state-sha256> \
  --ledger-sha256 <exact-current-published-ledger-sha256> \
  --head <exact-current-clean-HEAD> --reason <specific-source-change-reason>
```

This produces an unpublished state-only candidate, preserving the exact prior
committed state, anchor and qualified-repeat evidence. Commit only that state
transition immediately after its pinned prior source. Create and execute a new
canonical bounded fresh partition on the resulting clean source. After it
completes with exactly zero findings, derive the successor:

```sh
python3 scripts/masterpiece/control_plane.py renew-ledger \
  --root "$PWD" --dispatch <actual-fresh-round>/_dispatch.json \
  --reachable scripts/masterpiece/reachable_files.json \
  --output scripts/masterpiece/audited_files.json \
  --ledger-sha256 <exact-prior-published-ledger-sha256> \
  --head <exact-dispatch-source-HEAD>
```

Publish only that ledger as the immediate child of the dispatch source. The v3
ledger links to its exact predecessor and replays every historical generation;
it does not rewrite the old publication or reuse old coverage. Run a new fresh
partition on this resulting HEAD before freezing an anchor. Findings,
incomplete evidence or stale source remain blocking. Current CENTRAL/ZERO and
repeat accomplishments are separate future outcomes.

The corresponding `derive_fresh_generation` and `derive_renewed_ledger` APIs are
read-only exact-afterimage recovery helpers. The graph must compare actual bytes
and mode and retain ambiguous writes; a derivation is not approval or a commit.
Do not use `prepare-fresh` to discard a qualified anchor or pretend an old
ledger covers changed source. Existing R124 READY/fresh_sweep setup needs no
normalization solely because its state has not yet been committed.
