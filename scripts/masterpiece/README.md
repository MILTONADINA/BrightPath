# Masterpiece loop

A self-improving, spec-driven audit/fix cycle. It stops **only** after two
consecutive calibrated, fully-covered **exact-repeat sweeps** find zero
actionable findings on an unchanged source tree — empirically, never assumed.
A fresh sweep can expand coverage, but its zero never advances the streak;
any finding or INDETERMINATE execution in any mode resets the streak to zero.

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
| `fixed_titles` grows every round and is injected as "do not re-report" | rounds kept re-finding solved bugs and burning budget |
| A failure class seen 3+ times is promoted into **every** angle's brief | the same class kept reappearing in a new file each round |
| A qualifying matrix is frozen for exact repeats | changing angles measures new territory rather than whether fixes converged |
| Angle deaths shrink the file budget automatically | 6 unbounded angles burned ~6M tokens and died writing nothing |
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
Both numbers were honest. Fresh saturation expands the anchor; only an exact
repeat of a frozen complete anchor can advance the convergence streak.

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
    bash scripts/masterpiece/run-round.sh           # launch a round (resumable)

`calibrate-ingest` exits nonzero below a 70% confirmation rate. The legacy
`loop.py learn` path can record calibrated finding rounds, but it **cannot**
count a zero. Zero transitions have one supported writer/validator:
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
The lane source fingerprint covers every tracked file except exactly the two
atomic control outputs `scripts/masterpiece/state.json` and
`scripts/masterpiece/audited_files.json`. This permits the documented ledger
bootstrap and state transitions after lane adjudication without making 51
honest receipts stale. Both files must still be committed and the whole tree
must be clean; their versions, identities, hashes, known-open state, and atomic
transitions are validated independently. Any other tracked-file change makes
the reconciliation stale.

## Frozen-anchor and exact-repeat sequence

1. Generate the first clean-source matrix from every declared manifest angle.
   Each angle retains its own brief and independently resolved scope, then is
   split into contiguous `cN` tasks of at most 40 files. The sweep union must
   cover the complete reachable inventory plus migrations, workflows, scripts,
   packages, and Flutter native release configuration. The pinned hostile review
   remains separately bounded; intentional cross-angle overlap is preserved.
   An explicitly reachable ignored generated runtime file is hashed into the
   source manifest too, so regeneration or disappearance invalidates the matrix.
   Missing/untracked inputs, empty patterns/surfaces, or an empty review diff
   fail closed. This plan is explicitly pre-anchor and cannot qualify:

       python3 scripts/masterpiece/control_plane.py create-partition \
         --root "$PWD" \
         --reachable scripts/masterpiece/reachable_files.json \
         --angles-manifest scripts/masterpiece/angles/manifest.json \
         --self-review-ref <full-or-resolvable-fix-wave-commit> \
         --prompt /external/frozen-common-prompt.txt \
         --output /external/bounded-partition.json

       MASTERPIECE_MATRIX_MANIFEST=/external/bounded-partition.json \
         MASTERPIECE_MAX_PARALLEL=4 \
         MASTERPIECE_ACTIVE_WRITERS=0 bash scripts/masterpiece/run-round.sh

   Bootstrap the v2 digest ledger only from that complete dispatch:

       python3 scripts/masterpiece/control_plane.py bootstrap-ledger \
         --dispatch /external/round/_dispatch.json \
         --reachable scripts/masterpiece/reachable_files.json \
         --output scripts/masterpiece/audited_files.json

   `audited_files.json` is a tracked atomic control output. Commit that
   bootstrap, then create and run one fresh bounded partition on the new clean
   HEAD before freezing the anchor in step 2. The pre-bootstrap dispatch proves
   the ledger's provenance, but its HEAD binding is intentionally stale after
   the ledger commit and must never be reused as the anchor dispatch.

2. Freeze the complete bounded task matrix, round-number-independent common
   prompt, immutable audit-input fingerprint, and committed verification plan.
   The audit-input fingerprint excludes only the two atomic control outputs
   named above, so the required state publication cannot disguise any code,
   brief, test, manifest, or other source change between repeats. The dispatch
   must include at least one bounded `self_review` task:

       python3 scripts/masterpiece/control_plane.py freeze-anchor \
         --dispatch /external/anchor-round/_dispatch.json \
         --reachable scripts/masterpiece/reachable_files.json \
         --prompt /external/frozen-common-prompt.txt \
         --verification-plan /external/verification-plan.json \
         --output /absolute/frozen-anchor.json

   The verification plan has exact `central`, `power`, and `artifacts` arrays.
   Each central entry supplies a safe `id` and argv array. Each power mutation
   supplies `id`, repository-relative `target`, current `target_sha256`, one
   exact `old` substring, its `new` mutant, and the real gate argv. The
   finalizer itself applies that mutation, requires the gate to fail, restores
   the original bytes, and requires the same gate to pass; a command that is
   merely hard-coded nonzero cannot qualify. Artifact entries are
   repository-relative paths and must be non-empty after central verification.

3. With `known_open` empty and the R122 reducer receipt still valid, atomically
   activate the anchor. This does not increment a round or a zero streak:

       python3 scripts/masterpiece/control_plane.py activate-anchor \
         --state scripts/masterpiece/state.json \
         --anchor /absolute/frozen-anchor.json \
         --reconciliation /absolute/external/evidence/r122-reconciliation.json \
         --root "$PWD"

4. Commit the explicit state/anchor transition so the audited tree is clean,
   attest `MASTERPIECE_ACTIVE_WRITERS=0`, and run the detector. `run-round.sh`
   reads the activated anchor from `next_round_plan`, injects current file
   digests separately, and records the same frozen `question_fingerprint`
   regardless of round number:

       MASTERPIECE_ACTIVE_WRITERS=0 bash scripts/masterpiece/run-round.sh

5. Finalize under a new exclusive lock. The command revalidates the zero
   dispatch and R122 receipts, runs the anchor's central checks and at least two
   fail-detecting mutations per power cluster, hashes their logs and required
   non-empty artifacts, and proves the source clean and identical before/after:

       python3 scripts/masterpiece/control_plane.py qualify \
         --root "$PWD" --round-dir /external/rounds/r123 \
         --anchor /absolute/frozen-anchor.json \
         --reconciliation /absolute/external/evidence/r122-reconciliation.json \
         --state scripts/masterpiece/state.json \
         --lock-dir /external/rounds/.run-round.lock

       python3 scripts/masterpiece/control_plane.py validate-qualification \
         --root "$PWD" --round-dir /external/rounds/r123 \
         --anchor /absolute/frozen-anchor.json \
         --reconciliation /absolute/external/evidence/r122-reconciliation.json \
         --state scripts/masterpiece/state.json

6. Publish the next round atomically under the same global lock namespace:

       python3 scripts/masterpiece/control_plane.py advance-round \
         --state scripts/masterpiece/state.json --root "$PWD" \
         --round-dir /external/rounds/r123 \
         --anchor /absolute/frozen-anchor.json \
         --reconciliation /absolute/external/evidence/r122-reconciliation.json \
         --lock-dir /external/rounds/.run-round.lock

Repeat steps 4–6 once more after committing the state transition. The second
qualification counts only if its round is consecutive and its frozen question
fingerprint and immutable audit-input fingerprint are byte-identical. A changed
prompt, task path, brief, pinned ref, substantive source input, matrix identity,
dispatch, log, artifact, lane receipt, open owner item, or held lock fails
closed. No command above deploys, applies, commits, or invents R122 completion.
