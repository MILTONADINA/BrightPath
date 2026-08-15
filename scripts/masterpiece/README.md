# Masterpiece loop

A self-improving audit/fix cycle. It stops **only** after N consecutive,
calibrated, fully-covered rounds find zero actionable findings — empirically,
never assumed.

## One round
detect (bounded angles) → **calibrate** → triage → fix per surface (disjoint
agents) → central verify → **learn** → next round.

## Why it improves itself
Each mechanism exists because this loop paid for the lesson:

| Mechanism | The lesson that bought it |
|---|---|
| `fixed_titles` grows every round and is injected as "do not re-report" | rounds kept re-finding solved bugs and burning budget |
| A failure class seen 3+ times is promoted into **every** angle's brief | the same class kept reappearing in a new file each round |
| An angle returning 0 twice is retired | exhausted angles consumed budget that new ground needed |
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
Both numbers were honest. Only the sweep can find what was always broken.

## Commands
    python3 scripts/masterpiece/loop.py status      # ledger + convergence
    python3 scripts/masterpiece/loop.py brief "..." # render the angle brief from state
    python3 scripts/masterpiece/loop.py calibrate <round_dir> --n 16
    python3 scripts/masterpiece/loop.py calibrate-ingest <round_dir> <verdict.json> --stamp <caller_timestamp>
    python3 scripts/masterpiece/loop.py learn <round_dir>   # fold results back in
    python3 scripts/masterpiece/loop.py --self-test # real cov2/r103 calibration fixtures
    bash scripts/masterpiece/run-round.sh           # launch a round (resumable)

`calibrate-ingest` exits nonzero below a 70% confirmation rate. `learn` counts a
zero only when that round has a passing calibration and reachable-file coverage
is 100%; an uncalibrated or partial zero resets the streak.
