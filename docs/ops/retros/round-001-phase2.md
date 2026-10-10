# Round 001 retro: Phase 2, the seven suspected inefficiencies tested

Measured on 2026-10-10. Evidence: the first Graph A round ever recorded (run unmodified in a separate clone at commit `3f02d65e7`, 15.22 minutes), the Phase 0 reports, the round 000 baseline, and a read-only study of the graph code and its history. Nothing in the graph, its checks, gates or workflows was changed. This file is the only thing the round adds. It sits under `docs/ops/retros/`, which the graph's source binding does not hash (`engineering_graph_runtime.py:129-239`), so it stales no check and no record.

Every `file:line` is at commit `3f02d65e7`, the tree Graph A ran on, with two exceptions: `graph_telemetry.py` is added by the telemetry branch, and the Phase 0 reports are outside the repository and cite their own line numbers. The telemetry branch adds 10 commits on top of `3f02d65e7`; none change any other cited file. The live working tree has uncommitted edits to `graph_check_worker.py`, `engineering_graph_runtime.py` and `graph_completion.py`, so line numbers there differ (noted where it matters). Minutes everywhere; times under one minute are written as fractions of a minute.

## Words used

- **Graph A** (`scripts/loop-graph/`): a 25-step audit round. For six areas (backend, portal, flutter, edge, db, security) one agent looks for defects (detect), a second confirms them (verify), a third fixes them (fix). Then five test gates run, the backend receipt is re-checked and a report is written. A round ends ZERO (nothing found), FINDINGS, or INDETERMINATE (something did not finish, so there is no verdict).
- **Graph B**: the pull-request specification contract (`scripts/check-pr-spec-contract.mjs`).
- **The masterpiece graph** (`scripts/masterpiece/`): a **change** is one new version of the graph code. The **pair** is the change's two checks, Projection then Runtime (about 145 minutes). The **renewals** are the 7 review records that re-certify it (about 177 minutes). A clean change takes 332 minutes (round 000).
- A **file-slot** is one planned file in one attempt. **Per change** divides by the 35 graph-code versions that had a Runtime attempt.
- Evidence labels: **measured** = seen in the Graph A round or in the baseline data. **Static** = read from the code or history; that part of Graph A never ran. **Ceiling** = the most a fix could save if it worked perfectly; not measured.
- Figures that rest on the analysis alone are marked **taken from the analysis** or sit in a table headed "not re-derived here". The last section lists exactly what was re-derived from raw files; anything not on that list came from the analysis or the round 000 baseline.

## The answer in six lines

1. **Graph A's first recorded round gave no verdict.** It ended INDETERMINATE after 15.22 minutes. All six detectors said they could not review everything (`limit_hit`), so 19 of the 25 steps were skipped. No fixer, gate or Docker container ever ran.
2. **It will keep doing that.** One agent is asked to certify a whole area (255 to 13,240 files). The 12 attempts read 1,192 of 52,944 file-slots (2.25%): a median 3.4% per attempt, 70.2% at best. The agents said why in their own words: "context and output limits prevent completing this manifest". The machine was not the cause; the whole process tree never passed 8.3% CPU.
3. **The retry doubled the bill for nothing.** All 6 second attempts used a byte-identical prompt and failed the same way. They cost 23.18 minutes and 1,078,298 tokens (51.7% of all tokens). The last detector then ran 8.04 minutes after the round's outcome was already fixed.
4. **Of the seven suspected inefficiencies (H1 to H7), six are confirmed and one is refuted.** H1 and H2 are now measured. H3, H5 and H6 are still read from the code because no gate or fixer ran. H7 belongs to Graph B. The refuted one is H4: the Docker backend check is not slow (median 4.55 minutes against a 90-minute cap).
5. **The biggest losses are in the masterpiece graph.** A clean change takes 332 minutes. 785.1 minutes were lost to two mismatches that a 0.3-minute check would have flagged, and 657.8 minutes of Runtime ran on after the first failure. The mismatch behind the 651.7-minute r11 rejection is still in the tree: `ci-local-gates.sh` declares 22 test modules and the registry holds 26.
6. **Chosen:** (1) a 0.3-minute static preflight before the pair, and fix the list it flags; (2) show the first failing test at once and stop by explicit cancel; (3) stop repeating a failure that cannot change. All three are low risk and weaken no gate. Graph A also needs its claim made smaller (40-file shards) before anything else in it matters. That costs minutes instead of saving them, so it is a decision for you (section "What Graph A needs").

## What the first Graph A round showed

Command: `node scripts/loop-graph/run.mjs --round 1`, default 6 areas, 5 steps at once (`run.mjs:41`). Started 2026-10-10 19:42:25 UTC, ended 19:57:38 UTC, 15.22 minutes. Outcome INDETERMINATE, exit code 1 (`run.mjs:674`), streak 0 (`state.mjs:282-293`).

| Area | Planned files | Attempt 1: minutes, files read (share) | Attempt 2: minutes, files read (share) | Tokens, both attempts | Step ran, minutes after start |
|---|---|---|---|---|---|
| backend | 4,513 | 4.18, 81 (1.8%) | 3.00, 67 (1.5%) | 308,542 | 0.00 to 7.18 |
| portal | 5,438 | 2.91, 51 (0.9%) | 4.31, 107 (2.0%) | 310,280 | 0.00 to 7.23 |
| flutter | 2,476 | 3.58, 148 (6.0%) | 4.11, 122 (4.9%) | 350,404 | 0.00 to 7.69 |
| edge | 550 | 4.91, 96 (17.5%) | 3.66, 100 (18.2%) | 434,249 | 0.00 to 8.57 |
| db | 255 | 3.76, 179 (70.2%) | 3.77, 78 (30.6%) | 321,348 | 0.00 to 7.53 |
| security | 13,240 | 3.71, 76 (0.6%) | 4.33, 87 (0.7%) | 360,824 | 7.18 to 15.22 |
| all six | 26,472 | 23.05, 631 read | 23.18, 561 read | 2,085,647 | 15.22 (round) |

- **Why it failed.** Codex exited 0 on all 12 attempts and every one returned `limit_hit=true`, which the validator rejects (`nodes.mjs:283-285`; message built at `run.mjs:344-345`). The agents' closing words match: backend, attempt 1: "context and output limits prevent completing this manifest"; security, attempt 2: "I fully reviewed 87 of the 13,240 planned files before reaching the review's context/output limits". One session noted that the read-only shell blocked a temporary here-document and carried on. No sandbox or permission message sits behind any limit.
- **The 19 skipped steps** (6 verify, 6 fix, 5 gates, the receipt check, the report) were skipped without starting, the moment a dependency failed: 9 at +7.18 minutes, then 2 each at +7.23, +7.53, +7.69, +8.57 and +15.22 (`graph.mjs:575-594`). The report's headline reason says "Verifier verify:backend did not succeed", a step that never ran; the real cause is on the detector rows.
- **The outcome was fixed at +7.18 minutes**, when the first detector failed for good: INDETERMINATE needs only one step that did not succeed (`state.mjs:251-265`). The round then ran another 8.04 minutes.
- **Critical path** = 7.18 minutes (first slot to free up) plus 8.04 minutes (`detect:security`, which waited behind the 5-step cap). Average parallelism 3.0 (46.23 attempt-minutes in 15.22).
- **Timeouts were not involved.** The 45-minute cap (`graph.mjs:3`) was 9.2 times longer than the longest attempt (4.91).
- **The host did not shape these minutes.** 17 samples: load average 7.35 to 42.67 (median 10.85), Graph A's process tree at most 8.3% CPU and 1,306 MB. Detection waited on the model service. There is no contention data for the CPU-bound gates, because none ran.
- **Output.** 50 defect claims sit in the 12 `.attempt-N.tmp` files. Nothing verified them. Treat them as untrusted leads, not findings.
- **Machine.** macOS 27.0.1, 18 cores, 128 GiB, on AC power. Codex 0.162.1, model `gpt-6-astra`, effort high, sandbox read-only, approval never. Node 26.3.0, Deno 2.9.0, Flutter 3.47.4. Docker was up and unused.
- **Setup was not inert.** `pnpm install --frozen-lockfile` took 0.41 minutes and `flutter pub get` about 0.12. `flutter pub get` rewrote two tracked files (`apps/flutter/pubspec.lock`: intl 0.20.2 to 0.20.3, matcher, meta, test and others; `analysis_options.yaml`: two exclude lines). They were restored from the commit, so the tree matched at launch, but the restored lock is now newer than `.dart_tool/package_config.json`. A gate run in that clone would likely re-resolve and dirty the tree again.
- **Isolation held.** The clone's push URL was disabled, it ended with 0 dirty paths and no commits, and the live repository stayed at `3f02d65e7`.

## Every hypothesis, with verdict and deciding number

Three lists of hypotheses appear in the inputs. They are kept apart here. The first (H1 to H7 and M1 to M6, from the efficiency analysis) drives the ranking. The second (S1 to S8) is the eight Phase 0 premises, called H1 to H8 in the synthesis report section 5. The third (HL1 to HL6) is the handoff lessons, called H1 to H6 in `phase0-graphA.md` section 10.

### The seven suspected inefficiencies (Graph A and B)

| ID | In plain words | Verdict | Deciding number |
|---|---|---|---|
| H1 | A failed step is retried with the same prompt | **CONFIRMED, measured** (was static) | 6 of 6 failed detectors were retried with a byte-identical prompt (same length and SHA-256 prefix, 2,012 to 2,144 characters) and failed the same way. The second attempts cost 23.18 minutes and 1,078,298 tokens (51.7%). Without them the round ends at 6.62 minutes instead of 15.22. 12 of 25 steps retry once: 6 detect (`nodes.mjs:393`), 6 verify (`:436`); fix and gates retry 0 (`:482`, `:527`). The attempt number is used only to name the temp file (`nodes.mjs:402`); the prompt call (`:415`) takes no attempt. |
| H2 | The detect step asks one agent to certify a whole area | **CONFIRMED, measured** (was static). It is the blocker. | 0 of 6 areas certified. 12 of 12 attempts returned `limit_hit=true`; 1,192 of 52,944 file-slots read (2.25%); median attempt 3.4%, best 70.2% (db, 179 of 255). The areas are 6.4 times (db) to 331 times (security) the 40-file budget the old harness settled on (`scripts/masterpiece/state.json:1027`). The validator trusts the agent's own count (`nodes.mjs:283-291`). |
| H3 | Gates wait for all six fixers, Flutter runs without a Dart change, Deno runs twice | **CONFIRMED, static**; small. No gate ran. | The barrier is sound and worked: all gates were skipped at +7.18 minutes (`nodes.mjs:526`, `graph.mjs:575-594`). Duplicate cost is about 0 wall: Deno 0.17 minutes hosted in [12] against 0.30 standalone; Flutter [40] about 20.9 minutes of CPU (hosted median, n=12), none on the critical path. The real hazard is contention: parallel Deno runs flipped a test once (R103) and Vitest beside Docker timed out twice (30-second limit, 0.5 minutes). Hosted timings are from GitHub runners, not this Mac. **Taken from the analysis.** |
| H4 | The Docker backend check, documented at 2 to 4 minutes, hides a 90-minute cost | **REFUTED as waste** | 10 distinct PASS receipts ran 2.55 to 5.99 minutes, median 4.55 (**taken from the analysis**; range ends re-checked on 6 receipts). The 90-minute cap (`nodes.mjs:528`) is 15 times the longest; it is harmless slack. The hours are elsewhere: Runtime 135, renewals 177. Never started in round 1. |
| H5 | The backend receipt covers the whole repo, so an edit anywhere voids it | **CONFIRMED, static + history**; new observation | `git diff` is hashed with no pathspec (`canonical-backend-verification.mjs:103-121`). In Graph A the exposed window runs from the backend PASS to `gate:backend-receipt-current`, which waits for every gate (`nodes.mjs:564`): up to the 45-minute gate cap today (the embedded pair alone needs about 145), against a 2.55 to 6 minute test. 2 of 10 distinct receipts are already stale against their own checkout. New: setup alone rewrote two tracked files (see above). Cost per invalidation: 2.5 to 6 minutes if caught in `run`, one whole INDETERMINATE round if caught at the receipt check. The stale-receipt count and the cost per invalidation are **taken from the analysis**. |
| H6 | Codex fixers lack the sibling-spec check that Claude sessions get | **CONFIRMED, static**. No fixer ran. | The hook is a Claude Code hook (`.claude/settings.json:27-43`, `module-spec-runner.mjs:1-54`); Graph A fixers are `codex exec --sandbox workspace-write` (`nodes.mjs:505-513`); there is no `.codex/` directory. Sibling-spec drift hit R59, R73, R74 and R96 (about 4 in about 100 masterpiece fix rounds; **taken from the analysis**). The first feedback in Graph A would arrive at `gate:backend` after all fixers finish, then a whole new round. |
| H7 | The PR-contract validator can only run online | **CONFIRMED**. Not exercised by Graph A. | 25 of 32 rule rows (78%) can be checked offline. Hosted history: 33 runs, 0 passed (billing 13, stale identity 5, Dependabot rule 4, cancelled 11), none reached a content verdict. An offline replay of 60 PRs gave 44 route errors, 5 protected-path, 11 clean. Saves about 0 minutes (the executor takes 0.4 to 0.6); the value is a verdict at open instead of `pending` for 5 to 16 days. **Taken from the analysis.** |

### The six masterpiece levers

| ID | In plain words | Verdict | Deciding number |
|---|---|---|---|
| M1 | The Runtime check keeps running after the first failure | **CONFIRMED** | 657.8 minutes ran after the first failing module across the 7 FAILED runs that had one (94.0 per run; 13.9% of Runtime minutes; baseline basis, module level). The first failure landed 4.4 to 136.8 minutes into runs of 112 to 171. On the finer test-level basis it is 741.6 minutes (105.9 per run, 21.2 per change; re-derived). The pool joins every module by design (`graph_check_worker.py:487-490`, 4 workers at `:350`). |
| M2 | Skip renewals whose test list has not changed | **NOT TESTABLE YET** for savings | 93 of 100 consecutive renewals cite an identical test-id list (re-checked in the baseline), but identical ids are not identical inputs and no reviewed carry record type exists. Ceiling 165 minutes per change (0.93 x 177); counted as 0. |
| M3 | Cheap checks before the 145-minute pair | **CONFIRMED** for static checks. Laya and Jev adjudication: **NOT TESTABLE YET** | 785.1 minutes were lost to two static mismatches: the r11 TOOL-PARITY rejection (651.7) and Runtime attempt 12 (133.4). The r11 defect is still present: 22 modules declared (`ci-local-gates.sh:1491-1513`) against 26 registered (`graph_check_worker.py:23-41`) at `3f02d65e7`, 29 in the uncommitted tree. The compare fails in 0.0015 minutes; the two tests behind attempt 12 pass today in 0.28 minutes. No pre-pair input or calibration exists for Laya or Jev. |
| M4 | Keep the machine awake and make checks resumable | **PARTLY CONFIRMED**. Caffeinate **REFUTED** for compute minutes. | About 143 compute minutes were preventable (rows 6, 7, 18, 64; 4.1 per change; the cause of 3 of the 4 is only partly known). The 675.2 minutes of wall-minus-active are calendar time, and the two largest gaps (r10 about 144, row 78 about 440) are lid-closed sleep, which `caffeinate -s` does not stop. Resuming across attempts: ceiling 162 minutes, high risk (the viewer witness must see the whole suite in one attempt). The 143, the lid-closed split and the 162 are **taken from the analysis**; the 675.2 is the baseline. |
| M5 | Run the slow tests on more workers | **REFUTED** as sharding alone | Module medians sum to 573.7 minutes. At the reviewed 4 workers the floor is 143 minutes against actual 135 to 151, so the suite is throughput-bound and splitting the biggest module saves about 0. At 7 workers the floor is 82 (about 50 minutes per pair) but needs a private temp dir per shard and independent review. **Taken from the analysis.** |
| M6 | A late rejection is the costliest event | **PARTLY CONFIRMED** | 1,286.9 minutes were voided; 95% in two events at the last record (r11 TOOL-PARITY 651.7, r10 AGENT-LAUNCH 572.7). Only r11 was statically catchable (50.6%). r10 was a traceability gap visible only in the review artifact. A non-binding dry-run review beside the pair could cut a late rejection to 173 to 196 minutes; its catch rate is unmeasured. The 50.6%, the r10 reading and the 173 to 196 are **taken from the analysis**. |

### The Phase 0 premises (S1 to S8)

| ID | Premise | Phase 0 verdict | What round 1 added |
|---|---|---|---|
| S1 | Graph A has never been run | Unproven in operation | One recorded run now exists (`state.json` version 1, round 1, INDETERMINATE). It says nothing about earlier history. The committed baseline still reads `graph_a.status: never_run`; it flips to `ran` (1 round, 15.2 minutes, 6 retries) on the next telemetry pass (`graph_telemetry.py:406` reader, run against the clone). |
| S2 | Laya and Jev are retired | Refuted as stated | Not testable here: Graph A has no consult step (`nodes.mjs:404-417`). |
| S3 | The "4 h" is the masterpiece graph | Confirmed, and understated | Consistent. Graph A now has a timing (15.22 minutes for a failing round). `gate:local`, which embeds the 145-minute pair, never started, so the 45-minute-cap question stays static. |
| S4 | The advisor is a graph role | Refuted | Not testable: there is no advisor step. |
| S5 | "Graph A" and "Graph B" are repo terms | Aliases only | `git grep` for the phrases "Graph A" and "Graph B" at `3f02d65e7` finds 0 files. The run titles itself "Loop graph round 1" (`state.mjs:305`). |
| S6 | The validator in force is r124's | Refuted | Not exercisable here. |
| S7 | Graph A on the protected branches equals r124's copy | Refuted | Not exercised. |
| S8 | The masterpiece graph is on main or dev | Refuted | Not exercised. |

### The handoff lessons (HL1 to HL6)

| ID | Lesson | Round 1 evidence | Status |
|---|---|---|---|
| HL1 | Stop only after two exact-repeat zeros on one unchanged tree | Counter 0 and fingerprint null after INDETERMINATE (`state.mjs:282-293`). No ZERO occurred. | Untested |
| HL2 | The audit invariants (service_role, `{error}`, Decimal, soft delete) | Delivered as prompt text only (`nodes.mjs:106-114`), echoed in all 12 prompts. Nothing mechanical ran. | Prose only, as Phase 0 said |
| HL3 | Stop writers before each central leg | No fixer or gate ran and the clone stayed clean. But setup rewrote 2 tracked files. | Hazard seen once, outside the round |
| HL4 | Backend receipt rules | `gate:backend` skipped; 0 receipt files; no containers. | Untestable |
| HL5 | "28 gates" and "GATES: ALL PASS" | `gate:local` skipped. The file has 63 gate headings. | Untestable |
| HL6 | Flutter env, no pnpm install, edge `--no-check` | Gates skipped. A fresh clone needed install and `pub get` steps (about 0.55 minutes in all) before any gate could run; `FLUTTER_SUPPRESS_ANALYTICS` is set only on `flutter test` (`nodes.mjs:23`). | Untestable |

## Waste that was not on the list

### Seen in round 1 (new)

| # | What it is | Cost | Evidence |
|---|---|---|---|
| N1 | **Dead tail.** `detect:security` started 9 milliseconds after the first detector failed for good (+7.18), when the round's fate was sealed; it ran 8.04 minutes and used 360,824 tokens (17.3% of all tokens). Nothing it did could change INDETERMINATE. | 8.04 minutes, 360,824 tokens | `state.json` node times; `graph.mjs:575-594` |
| N2 | **`--until-clean` never stops itself.** After an INDETERMINATE round it starts a new round, with no round cap or backoff. A repeat of round 1 costs 2,085,647 tokens every 15.22 minutes (about 137,000 tokens a minute) until someone stops it. | 2,085,647 tokens per round | `run.mjs:726-744`; `README.md:47-49` ("can run indefinitely") |
| N3 | **A fresh clone is not inert.** Setup rewrote 2 tracked files. In a real run that would likely stale the backend receipt. | 0.55 minutes setup, plus a lost round if it hits the receipt | `prep/tracked-changes-from-pub-get.patch` |
| N4 | **The report hides how far each agent got.** The report names the limit but not files read, tokens, model or effort. The only coverage numbers are in the 12 `.attempt-N.tmp` files, which are left behind with no report and no cleanup. A one-line addition (files read of planned, `limit_hit`, tokens) would have shown the whole story at +7.18 minutes. | Diagnosis time | `report.md`; `state.mjs:298-340` |

### From the analysis (not re-derived here)

| # | What it is | Cost | Evidence |
|---|---|---|---|
| U1 | **Graph A's own `gate:local` cannot pass.** It embeds the whole 145-minute pair under a 45-minute cap, fails first on the 22-versus-26 list, and [28] checks the default receipt path, which `gate:backend` never writes (it writes a round-local one). In the live repo that file is bound to commit `6480978a0`, not `3f02d65e7`; in a fresh clone it does not exist (checked). Static reading, not executed. | +145 minutes per run, 45 minutes burned before the timeout | `ci-local-gates.sh:666-720,1123,1491-1513`; `graph.mjs:3` |
| U2 | **Renewal commands got 2.5 times slower.** Command minutes per round went from 98 (r3) to 247 (r11) while the evidence store grew from 148 MB to 491 MB (scope requests 209 MB). Suspect, not profiled: every snapshot re-parses every retained scope request (`graph_completion.py` `snapshot` at `:953`, `observe` at `:1008`, `prepare` at `:1019`; `_observe_local` takes up to 3 snapshots). | 100 to 150 minutes per change (ceiling; 30 to 45% of 332) | baseline cycles table; `phase0-masterpiece-timing.md:221-222` |
| U3 | **A Runtime test re-runs the real Projection.** 22 tests of 6 minutes or more are 218 of 675 test-minutes (32%) in the latest run; per-call build overhead is suspected, not profiled. | Unprofiled | `test_graph_controller.py:436-441` (`:464-465` in the uncommitted tree) |
| U4 | **The viewer witness is tied to the multi-hour suite.** It failed in 4 of the 8 failed Runtime runs (577.1 minutes) and alone in row 23: 127.4 minutes after 709 of 709 tests passed. | A short separate check would cost about 10 minutes (estimate) | baseline failed signatures |
| U5 | **Waiting for reviewers.** 951.8 minutes over 10 rounds (24% of a clean change). Claude review median 17.4 minutes against Codex 5.9 (n=65 and 25). | About 80 minutes per round if the reviewer class changed | baseline waste table |
| U6 | **Package review loop.** Package 1 took 1,296 minutes (21.6 h) over 4 panels. One minor finding rejects a panel. The soundness lens found 0 issues in 3 of 3 panels (784 lens-minutes). | 276 to 390 minutes per extra round | Phase 0 synthesis section 4 |
| U7 | **Scope requests never installed.** 9 of 35 (26%). Install takes 36 to 78 minutes and sits outside the 332. | 36 to 78 minutes each | Phase 0 timing report |
| U8 | **Graph A structure.** Verifiers launch on an empty claim list (up to 6 wasted launches on a clean round, `nodes.mjs:443-473`). Fixers run one at a time (worst case 6 x 45 = 270 minutes) while detectors could overlap. Five heavy gates start together. | Unmeasured: none ran | `nodes.mjs:485,526` |
| U9 | **No clock in the store.** The attempts table has no timestamps; all times are file times. A cycle id and step durations would make every number here directly measurable. | Measurement quality | baseline "not captured" |

## Ranking: minutes saved per round, divided by risk

**Score = proven minutes saved per round divided by the risk divisor.** Proven means measured in the baseline or the Graph A round, or computed from measured numbers by the arithmetic shown. A ceiling is listed but scores 0 until it is measured. Divisors: low 1, low-medium 1.5, medium 2, medium-high 3, high 4. Risk here is the chance that a change weakens a check, breaks a run or fails review. What a change costs to land is listed separately, with each chosen item. The two round bases cannot be added: "per change" divides by 35 graph-code versions; "per Graph A round" is the one recorded round.

### Scored (proven numbers only)

| Rank | Improvement (hypothesis) | Round basis | Saves (min) | How computed | Risk | Divisor | Score |
|---|---|---|---|---|---|---|---|
| 1 | Static preflight before the pair, and fix the list it flags (M3) | per change | 22.4 | (651.7 + 133.4) / 35 | low | 1 | 22.4 |
| 2 | Show the first failing test at once, stop by explicit cancel (M1) | per change | 18.8 | 657.8 / 35, module basis (21.2 on the test basis, 741.6 / 35) | low | 1 | 18.8 |
| 3 | Do not repeat an identical failure (H1, N2) | per Graph A round | 8.6 | 15.22 minus 6.62, plus 1,078,298 tokens | low | 1 | 8.6 |
| 4 | Environment preflight and `caffeinate -dimsu` on long checks (M4) | per change | 4.1 | 142.8 / 35 | low | 1 | 4.1 |
| 5 | Stop launching steps that cannot change the outcome (N1) | per Graph A round | 1.7 | on top of rank 3: 6.62 minus 4.91 | medium | 2 | 0.85 |

Rank 3 arithmetic: with no second attempts, `detect:portal` ends first (2.91), frees its slot for `detect:security` (3.71), which ends at 6.62; the slowest of the rest is `detect:edge` at 4.91. Rank 5 would not start `security` once the first detector had failed for good, so the round ends at 4.91.

### Not scored (ceilings and enablers)

| Change (hypothesis) | Ceiling or effect | Why it scores 0 | Risk | First step that would measure it |
|---|---|---|---|---|
| Profile, then memoize the repeated parse in renewal commands (U2) | 100 to 150 minutes per change | Mechanism unprofiled | medium (2) | Profile one `prepare` (zero risk) |
| Carry a renewal when test ids and inputs are identical (M2) | 165 minutes per change | No reviewed carry record exists | medium-high (3) | Compare input hashes of cited test files across the 10 rounds, offline |
| Run Runtime on 7 workers with private temp dirs (M5) | About 50 minutes per pair | At the reviewed 4 workers it saves about 0 | medium-high (3) | Time one pair at 6 workers in the prepared clone |
| Advisory dry-run review of the riskiest record (M6) | 400 to 480 minutes per late rejection | Catch rate unmeasured | low (1) | Shadow-run it on the next change and log what it finds |
| Post-fix module checks owned by the orchestrator (H6) | About 4.8 minutes per fix round | No fixer ran | low-medium (1.5) | Needs a round where fixers run |
| Run `gate:backend` alone and last, check at once (H5) | One INDETERMINATE round per invalidation; adds 2.5 to 6 minutes | Invalidation rate unmeasured | low (1) | Run `gate:backend` beside `gate:flutter` in the prepared clone |
| Offline preflight for the PR contract (H7) | About 0 minutes; a verdict at open | Saves no measured minutes | low (1) | Replay the 60 PRs through it |
| Drop the weaker duplicate gates (H3) | About 0 wall | Duplicates are off the critical path | medium (2) | None needed |
| Shrink the 90-minute `gate:backend` cap (H4) | 0 | The cap is harmless slack | low (1) | None needed |
| Shard the detectors into 40-file manifests (H2) | Adds about 205 minutes per round | Enabler, not a saving | medium (2) | 5-shard pilot |
| Let gate [41] validate an existing PASS (U1) | Unmeasured | Enabler for Graph A | medium-high (3) | Time `gate:local` in the prepared clone |

## The three improvements chosen

The ranking picks ranks 1 to 3. All three are low risk and none edits a pass condition. None touches `scripts/masterpiece/*.py` (an edit there rebinds the graph and costs one more 332-minute cycle); rank 1's list fix edits `scripts/ci-local-gates.sh`, which rebinds the graph too (see its landing cost).

### 1. A 0.3-minute static preflight before the pair, and fix the list it flags (M3)

- **Hypothesis:** M3. Cheap static checks before the 145-minute pair catch whole classes of loss that today surface after hours.
- **Before-number:** 785.1 minutes lost in the recorded history to two static mismatches: the r11 TOOL-PARITY rejection (651.7 minutes; finding GE-TOOL-PARITY-004) and Runtime attempt 12 (133.4 minutes, failed by two tests that read `AGENTS.md`, `CLAUDE.md` and the Cursor rules). That is 22.4 per change. The r11 defect is still in the tree: 22 modules declared, 26 registered at `3f02d65e7` (29 in the uncommitted tree; the four missing here are `test_control_plane`, `test_detector_contract`, `test_graph_ge_bridge`, `test_graph_git_publication`). Run today, the compare fails in 0.0015 minutes (0.09 s); the two tests pass in 0.28 minutes (16.9 s).
- **Exact files:** `scripts/ci-local-gates.sh:1491-1513` (the 22 declared modules; add the missing ones); `scripts/ci-local-gates.sh:681-684` (the compare; not edited); `scripts/masterpiece/graph_check_worker.py:23-41` (the registry; read only); `scripts/masterpiece/test_graph_integration.py:589,603` (the two text tests; run alone, not edited); new `scripts/graph-preflight.sh` (proposed): run the compare and the two tests, exit non-zero on any mismatch, run before `engineering_graph.py run`.
- **Deciding metric:** pair and renewal minutes lost to a static mismatch, from the rejection and failed-signature tables in `graph_telemetry.py`. Before: 785.1 (22.4 per change). Keep the change if the preflight runs before every pair in the next 5 changes, costs 0.5 minutes or less each time, and none of those changes loses pair or renewal minutes to a static mismatch.
- **No gate weakened:** the compare at `ci-local-gates.sh:681-684` and gate [41] still run unchanged afterwards. The pair still runs in full and unconditionally. The preflight can only fail earlier; it cannot pass or skip anything. Adding modules to the declared list makes that check stricter. Laya and Jev stay shadow-only and skip nothing.
- **Landing cost:** `scripts/ci-local-gates.sh` is a declared write path of all 10 setup tasks and the binding hashes those paths (`engineering_graph_runtime.py:189-191`), so fixing the list rebinds the graph: one normal change cycle (about 332 minutes), the same cycle the r11 remedy needs anyway. The preflight file is outside `scripts/masterpiece/` and outside any declared write path, so it adds no rebind. `scripts/` is a protected path, so main or dev take it only through the owner-signed maintenance route; the team branch does not need that.

### 2. Show the first failing test at once, and stop by explicit cancel (M1)

- **Hypothesis:** M1. The Runtime check runs every module even after one has failed.
- **Before-number:** 657.8 minutes ran after the first failing module across the 7 FAILED Runtime runs that had one (94.0 per run, 13.9% of Runtime minutes, 18.8 per change). The first failure landed 4.4 to 136.8 minutes into runs of 112 to 171. Test-level reconstruction: 741.6 minutes (105.9 per run, 21.2 per change). Row 78's wall-clock tail of 577 minutes is not counted (about 440 of it is sleep).
- **Exact files:** new `scripts/graph-first-failure.py` (proposed, outside `scripts/masterpiece/`): a read-only watcher that follows the attempt's `module-NN.log` files and prints the first `... FAIL` or `... ERROR` line with module and test name. Read, not edited: `scripts/masterpiece/graph_check_worker.py:487-490` (the pool joins every module; 4 workers at `:350`) and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md:7484-7500` (INV-VERIFY-052).
- **Assumption to confirm:** module logs are written as each test finishes (unittest verbose output). I did not watch a live attempt. If they only land when a module ends, the watcher works at module level, which is the basis of the 657.8 figure.
- **Deciding metric:** Runtime minutes after the first failing test on FAILED runs (`failures.avoidable_tail` in `graph_telemetry.py`). Before: 94.0 per FAILED run. Keep the change if the median over the next 3 FAILED runs is 30 minutes or less when the operator cancels at first sight, and the first failure is visible within 1 minute of landing (before: at the end of the run, up to 134.5 minutes later).
- **No gate weakened:** PASS still requires every planned module complete, planned equal to completed equal to successes, 0 skips, and the viewer PASSED on all views (`validate_module_report` at `graph_check_worker.py:361`, `ModuleResults` at `:379`, `report_valid` at `engineering_graph_runtime.py:970`). A cancelled attempt is recorded INDETERMINATE with its partial inventory kept, never PASS. No time-based abort is added (INV-VERIFY-052: failure or explicit cancellation may stop a run, elapsed time alone may not).
- **Landing cost:** none for use: it is a script, not a graph change, so no rebind. In the repository it is a new file under `scripts/`, a protected path for main or dev.

### 3. Do not repeat an identical failure (H1, with the round-level repeat N2)

- **Hypothesis:** H1. A failed step is retried with the same prompt.
- **Before-number:** round 1 used 12 Codex attempts, 2,085,647 tokens and 15.22 minutes. The 6 second attempts used a byte-identical prompt and all failed the same way: 23.18 minutes and 1,078,298 tokens (51.7%). Without them the same round ends at 6.62 minutes with 1,007,349 tokens. `--until-clean` would repeat the whole round every 15.22 minutes with no cap (N2).
- **Exact files:** `scripts/loop-graph/graph.mjs:481` and `:546` (retry count and the loop break); `scripts/loop-graph/nodes.mjs:393` and `:436` (detect and verify steps: keep one retry for crashes, signals and timeouts, none after a clean exit that failed validation; the rule uses exit code, signal and error text, which already survive `normalizeResult` at `graph.mjs:114-131`); `scripts/loop-graph/run.mjs:726-744` (stop `--until-clean` after two consecutive rounds that fail the same way); tests in `scripts/loop-graph/graph.test.mjs`.
- **Deciding metric:** Codex attempts, tokens and minutes in a doomed round on the same input. Before: 12 attempts, 2,085,647 tokens, 15.22 minutes. Keep the change if a repeat of round 1 on this tree shows at most 6 attempts, 1,007,349 tokens and 6.62 minutes, and `--until-clean` stops after the second identical INDETERMINATE round (before: never).
- **No gate weakened:** `validateDetectArtifact` (`nodes.mjs:265-308`) and `classifyRound` (`state.mjs:251-265`) are not edited. A limit hit is still a failed step and the round is still INDETERMINATE. Every attempt is still recorded (`graph.mjs:518-530`). Crashes, signals, timeouts and spawn errors keep their retry. The change only removes a second chance; it cannot add a pass. It also closes the one route by which a repeat could "succeed": the validator trusts the agent's own count (`nodes.mjs:283-291`), so a retry of a truthful "I could not finish" can pass only if the agent claims more than it read.
- **Landing cost:** `scripts/loop-graph/` is outside the graph's source binding, so no 332-minute cycle. It is a protected path, so main or dev take it only through the owner-signed maintenance route. Gate [20]'s floor of 25 tests (`ci-local-gates.sh:795`, pinned by `r122-verification-wiring.test.mjs:368-370`) stays satisfied by adding tests. Raising the floor edits `ci-local-gates.sh` and so rebinds the graph; do it with the next unavoidable edit. Never lower it.
- **Link to Phase 3:** this is where "retry with context" starts. A retry is worth its cost only when the second attempt can differ (a smaller shard, or the first failure fed back). "Same failure signature twice, stop" becomes code here instead of a memory note.

## What Graph A needs before any other change to it matters

The three chosen changes make a failing Graph A cheap. They do not make it pass. These two items cost minutes instead of saving them, so they sit outside the ranking.

**A. Make each detector claim small enough to be true (H2).**
- Before: 0 of 6 areas certified; 1,192 of 52,944 file-slots read (2.25%); best attempt 70.2%.
- Files: `scripts/loop-graph/nodes.mjs:71-104` (manifest), `:116-144` (detect prompt), `:390-418` (detect step). The checks at `:265-308` stay as they are, applied to each shard.
- Estimate, not measured: 26,472 file-slots / 40 = 662 shards per round. At the observed 25.8 files per session-minute and 5 sessions at once, that is about 205 minutes of detection and about 46 million tokens (1,750 tokens per file read). A 40-file shard may be read more slowly than the 51 to 179 files these sessions skimmed before stopping, so run a 5-shard pilot before trusting the estimate.
- Decision for you: `security` is 13,240 files and overlaps almost all of the other five areas (half of all file-slots). Keep it as its own pass, shard it, or narrow it to a security-relevant file list. Candidate lists from `scripts/audit-candidates.py` (191 lines in 5 classes, per the analysis) can add leads but cannot replace coverage.
- No gate weakened: every shard keeps the full set of checks (manifest hash, `limit_hit` false, files read equal to files planned), and a ZERO round needs every shard to certify. Shard ids change the step list, so the streak fingerprint (`state.mjs:65-73`) resets once.

**B. Let `gate:local` be able to pass (U1).** After detection works, the next failure is here, for three independent reasons (static reading): the 22-versus-26 list, the missing or stale default receipt at [28] (`ci-local-gates.sh:1123`), and the embedded 145-minute pair under a 45-minute cap. The fix in the analysis is to let gate [41] validate an existing registered PASS at the current binding instead of re-running it, keeping the same assertions (floor, `report_valid`, the fixed criterion cases). That edits `ci-local-gates.sh` (rebind, protected path) and needs independent review. It is not chosen this round because its saving is unmeasured.

## What was not measured

- Verify, fix, all five gates, the receipt re-check and `gate:local`'s 45-minute question: none ran.
- Whether a 40-file shard completes, and how long it takes (5-shard pilot).
- Whether module logs stream live (watch one running Runtime attempt).
- Where the renewal commands spend their time (profile one `prepare`).
- Contention between the CPU-bound gates.
- Review time, and anything about Laya and Jev beyond their shadow logs.

## How this retro was checked

**Re-derived from raw files in this round:** all 25 node statuses and times from `state.json`; coverage, tokens, claims, prompt length and prompt hash from the 12 attempt files and 6 logs; the agents' closing words; the 17 load and CPU samples; the cited lines in `nodes.mjs`, `graph.mjs`, `run.mjs`, `state.mjs`, `ci-local-gates.sh` and `graph_check_worker.py`; every `file:line` cite checked to fall inside its file (and the key ones read); the 22-versus-26 compare (run, 0.09 s); the two adapter tests (run, 16.9 s); the attempt counts in the evidence store (84 attempts, 41 changes, 35 with a Runtime attempt); the tail arithmetic (741.6) from the analysis's scratch files; the duration range of 6 retained receipts; the telemetry reader on the round 1 clone.

**Taken from the analysis without re-deriving:** Graph B figures (33 runs, the 60-PR replay, 78% offline rows), hosted CI timings, review latency and Laya or Jev numbers, the Package 1 review loop, the CLI growth figures, the test-mass distribution, the 10-receipt median.

**Corrections to the summaries this retro was built from:**
- The median coverage per attempt is 3.4%, not 4.9% (4.9% is the seventh of 12 sorted values).
- At the tested commit the registry holds 26 modules, not 29; 29 is the uncommitted tree (`test_graph_agent_execution`, `test_graph_feature_semantics`, `test_graph_reservations`). The declared list is at `ci-local-gates.sh:1491-1513`, not `:1488-1513`.
- `graph_check_worker.py` lines differ from the uncommitted tree (pool `:487` against `:518`, join comment `:490` against `:521`). This retro cites `3f02d65e7`.
- The areas are 6.4 to 331 times the 40-file budget; 113 times is the backend alone.
- The report's headline reason names `verify:backend`, which never ran (N4).
- The analysis put the receipt's exposed window at 141 minutes or more; the 45-minute gate cap bounds it today, and the embedded pair needs about 145.
- Setup times: `pnpm install` 24.5 seconds is 0.41 minutes.

## Where the evidence is

- Graph A round: `<agile-graphs>/graph-a-round1/` with `state.json`, `round-1/` (report, 6 detector logs, 12 `.attempt-N.tmp`), `run/` (launcher, 17 samples), `prep/` (environment, setup logs, the `pub get` patch). `<agile-graphs>` is `~/Library/Application Support/BrightPath/agile-graphs`.
- The clone the round ran in: `/Users/milto/Projects/BrightPath-runtime/work/graph-a-round1` (detached at `3f02d65e7`, 0 dirty paths).
- Re-check commands, from a clean checkout of `3f02d65e7`:

```
python3 -B -c "import re;from scripts.masterpiece.graph_check_worker import CHECKS;s=open('scripts/ci-local-gates.sh').read().split(\"graph_runtime_contract 'graph primary control\")[1].split('&&')[0];d=sorted(m[:-3].replace('/','.') for m in re.findall(r'scripts/masterpiece/test_\w+\.py',s));r=sorted(x for v in CHECKS.values() for x in v);print(len(d),len(r),d==r)"
python3 -B -m unittest scripts.masterpiece.test_graph_integration.ToolParityTests
python3 -B -c "from scripts.masterpiece import graph_telemetry as gt; print(gt.graph_a_metrics('<clone>')['summary'])"
```

The first prints `22 26 False`. The last needs the telemetry branch checked out and the round 1 clone path.

## Decisions for you

1. Build ranks 1 to 3 (all low risk).
2. Decide how Graph A's detectors are sized (40-file shards, and what `security` becomes). Without that, Graph A returns INDETERMINATE every round.
