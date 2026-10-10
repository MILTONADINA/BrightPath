# Round 000 retro: the baseline (no changes made)

Measured on 2026-10-10 from the graph evidence that was kept: 84 check attempts, 129 renewal records, 10 renewal rounds (r2 to r11) and 33 runs of the PR specification contract. Nothing was changed. No graph, check, gate or workflow was touched. This is the "before" picture that later rounds are compared against.

The figures come from `docs/ops/telemetry/baseline-2026-10-10.json` (and its `.md`), produced by `scripts/masterpiece/graph_telemetry.py`. Everything is minutes unless a unit is shown. The graph store keeps no timestamps, so times are read from file birth and modification times. "Wall" minutes therefore include any time the machine slept. "Active" minutes (the runner's own clock) do not.

Words used. A **change** is one new version of the graph code (a binding). The **pair** is the two checks, Projection then Runtime. **Renewals** are the 7 records (TASKS plus 6 completions) that re-certify the change. A **clean** round is one where every renewal record was accepted: 7 of the 10 rounds.

## The answer in four lines

1. One graph-code change takes about **332 minutes (5.5 h)** from the start of the checks to the last renewal record when nothing goes wrong. The working figure was 240 (about 4 h). Counting the three rounds that had a rejection, the median is 353.
2. A late rejection is the expensive case. r10 cost **573** minutes and r11 cost **652**, and the fix means starting again from the checks.
3. **18 of 42 Runtime attempts (43%) did not finish green.** They used 1,382 of 4,745 Runtime minutes (29%).
4. Graph A has **never run**. Graph B has **never passed** (0 of 33 runs).

## Your figures against the measurements (median, with range)

| | Your figure | Measured |
|---|---|---|
| The two checks (pair) | 138 | 145 (139 to 196) |
| The 7 renewal records | 120 | 177 in clean rounds (153 to 276); 212 in all 10 rounds (153 to 445) |
| One change, start to last record | 240 | 332 in clean rounds (295 to 463); 353 in all 10 rounds (295 to 652) |

## Where the minutes go in one clean change

Average of the 7 clean rounds, 352 minutes (the median round is 332):

| Step | Minutes | Share |
|---|---|---|
| The two checks (Projection about 6, Runtime about 135 when it passes) | 151 | 43% |
| Gap between the checks ending and the renewals starting | 1 | 0% |
| Prepare commands (7 records, about 9 each) | 62 | 18% |
| Record commands (7 records, about 8 each) | 53 | 15% |
| Waiting between those commands (hand-off to a reviewer, the review, idle) | 86 | 25% |

Under half of a change is the checks. The rest is renewals, and a quarter of the whole is waiting.

## What is slow

**The Runtime check: 135 minutes, and always all of it.** It runs every test file even after one has failed. Six of its 28 test files hold 81% of the time. Median minutes over the seven most recent full runs: test_graph_execution 117, test_graph_completion 98, test_graph_controller 74, test_engineering_graph_runtime 66, test_graph_scopes 54, test_graph_bootstrap 54. In the latest run, 167 tests that each take a minute or more are 80% of the test time, while 912 of 1,497 tests (61%) take under a second.

**The renewals: each of the 7 records has three steps, and each step got slower.** Median minutes per record in rounds r3 to r9, then in r11: prepare 9 then 24, wait for review 20 then 40, record 8 then 17. The cause was not measured. (The Phase 0 report noted the evidence store grew from 22 MB to 491 MB over the same weeks; that was not profiled.)

**The same work is repeated.** For 93 of 100 consecutive renewal records of the same task, the list of tests cited is identical to the previous record's. Each change re-certifies the same six tasks on the same tests.

## Top waste, ranked (minutes)

The rows overlap, so do not add them.

| # | Waste | Minutes | Hours | What it is |
|---|---|---|---|---|
| 1 | Runtime attempts that did not pass | 1,382.4 | 23.0 | 8 failed (1,104) and 8 stopped or crashed (278). Two more rows never closed and are not counted here |
| 2 | Work voided by rejections | 1,265.5 | 21.1 | r11 TOOL-PARITY 652, r10 AGENT-LAUNCH 573, r2 DASHBOARD 41. Two more records were prepared and never recorded, and no times were kept for them |
| 3 | Waiting inside renewals | 973.2 | 16.2 | Time between commands: hand-off to a reviewer, the review, idle. It may include sleep, but no instance is proven |
| 4 | Machine asleep during checks | 675.2 | 11.3 | Wall minus active. One Runtime run on 3 Oct accounts for 440 of it |
| 5 | Avoidable tail of failed runs | 657.8 | 11.0 | Inside row 1. Seven failed Runtime runs kept going another 34 to 135 minutes after the first failing test file had finished. The first failure landed 4 to 137 minutes in. This is 14% of all Runtime minutes |
| 6 | Runtime rows that never closed | 129.5 | 2.2 | 2 rows with no end record. Only the time up to the last log write is known |

Sleep also sits inside commands. r10's EXECUTION prepare took 154 minutes, about 144 of them with the lid closed (Phase 0 report), so r10's command minutes are 308 against 97 to 142 in r2 to r9. r11's are 247 because its commands were slow throughout (about 25 minutes per prepare).

## What keeps happening

- Of the 8 Runtime attempts that stopped without a verdict, 6 were stopped by hand (KeyboardInterrupt, 140 minutes in total). The Phase 0 report found a recorded reason for 4 of the 6. The other 2 crashed with FileNotFoundError after 138 minutes in total.
- The viewer check failed in 4 of the 8 failed Runtime runs (once as the only failure, after every test had passed). test_graph_integration failed in 3 runs and test_graph_authorities in 3. The same four IntegrationTests failed in two different runs.
- After a Runtime attempt that did not pass, the next green Runtime came a median **305 minutes** later (mean 513, worst 3,713 which is 62 hours; 18 cases).
- First-pass rates. Runtime passed on the first attempt for 20 of 35 changes (57%). Projection did for 38 of 41 (93%). 14 of the 22 changes that reached renewals went through with no failed check and no rejected record (64%).

## Graph A and Graph B

**Graph A (the loop-graph orchestrator): never run.** There is no `.loop-graph/` in the repo, its worktrees or the runtime clones, so there is nothing to time. It is reported as "never run", not as zero.

**Graph B (PR specification contract): 33 runs between 24 Sep and 5 Oct, none passed.** 22 failed and 11 were cancelled. The failures: 13 billing or spend limit (the job never started), 5 "pull-request identity is stale", 4 "latest Dependabot same-command run is not a success". The 11 cancellations come from the concurrency rule (4 say so, 7 carry no note). Across the 14 commits involved, 4 got a failure status, 5 were left pending for good and 5 got no status. When it does run the verdict is fast: a pending status after a median 10 seconds and the final one 33 to 38 seconds after the run is created. So Graph B's cost is stuck or rejected pull requests, not minutes.

## What was never captured

- **Timestamps.** The store has none. Every time here is a file time, good to within a minute or two while the machine was awake. Sleep and machine load are not recorded, so wall time cannot be split into work and sleep except for check attempts, which also carry active time.
- **Renewal timing for 12 of the 22 changes that reached renewals** (the Codex-driven rounds, which have no `claude-reviews` folder): the records exist but no per-step times were kept.
- **How long `next`, `assign`, `rebind` and the scope install, execute and close steps take.** Not measured at all, so they are not inside the 332.
- **Independent review time.** Only the gap between the prepare and record commands is visible, and it also holds the hand-off and idle time.
- **2 Runtime rows that never closed** and **2 records that were prepared and never recorded** (their request files were overwritten). Their minutes are unknown.
- **Package review loops** (Package 1 was 21.6 h and still open at the Phase 0 snapshot) live in workflow journals, not in the store, and are not in these figures.
- **Graph A:** nothing, it has never run.

## What the numbers point at (not acted on)

These are the largest possible savings if each problem vanished. None is promised or started.

- Stop a failing Runtime early, or show the first failing test file at once: up to 658 minutes of tail.
- Catch the kind of finding that rejected r10 and r11 before the two-hour checks: those two rejections voided 1,224 minutes. The Phase 0 report judged r11's finding (a gate list that differs from the registered checks) catchable by a static comparison. r10's finding was not analysed.
- Reuse renewal evidence when the test list has not changed: 93 of 100 renewals were identical.
- Keep runs from overlapping and the machine awake: 675 minutes of wall time were not work, and the Phase 0 report saw a slow run while many agents ran at once.

## Reproduce

```
python3 scripts/masterpiece/graph_telemetry.py \
  --attempts-db "<graph-evidence>/attempts.sqlite3" --repo <repo-root> --as-of 2026-10-10T18:45:00Z \
  --graph-b-json docs/ops/telemetry/baseline-2026-10-10.graph-b-input.json \
  --out-json /tmp/baseline.json --out-md /tmp/baseline.md
```

The store is opened read-only and immutable. `--fetch-graph-b` re-reads Graph B from GitHub with GET requests only. The same inputs give byte-identical output. Tests: `python3 -m unittest scripts.masterpiece.test_graph_telemetry`.
