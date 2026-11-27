# BrightPath loop graph

This directory contains a zero-dependency Node.js orchestrator for one BrightPath
audit/hardening round. It runs detectors, independent verifiers, scoped fixers,
the four canonical verification gates, and a report as a dependency DAG.

Requirements:

- Node.js 24 or newer
- an installed and authenticated `codex` CLI
- the tools required by the selected gates (`docker`, `deno`, and/or `flutter`)
- run from a BrightPath checkout

No `npm install` is needed. The implementation uses only `node:` built-ins.

## Commands

```bash
# Run or re-run one numbered round
node scripts/loop-graph/run.mjs --round 12

# Decide module convergence (INV-VERIFY-053); zero-finding rounds never converge
node scripts/loop-graph/run.mjs --until-clean

# Resume the current round; only persisted SUCCEEDED nodes are skipped
node scripts/loop-graph/run.mjs --resume

# Read-only status display; also works when state.json is absent or empty
node scripts/loop-graph/run.mjs --status

# Print topological order, dependencies, fan-out, and writer mutexes
# This creates no state/directories and spawns no child processes
node scripts/loop-graph/run.mjs --dry-run
```

Optional flags:

```bash
--concurrency 5
--scopes backend,portal,flutter,edge,db,security
```

The default concurrency is 5. The default scopes are `backend`, `portal`,
`flutter`, `edge`, `db`, and `security`. A persisted round cannot be resumed
with a different scope list or DAG shape.

`--until-clean` runs no rounds: it reports the INV-VERIFY-053 decision from
`scripts/masterpiece/convergence_decision.py` and exits 1 unless that decision is COMPLETE. `Ctrl-C`/`SIGTERM` stops new scheduling, kills active child process
groups, records the interrupted round as indeterminate, and leaves it resumable.

## DAG and worktree safety

For every selected scope, the graph creates:

```text
detect:<scope> -> verify:<scope> -> fix:<scope>
all fix:*      -> gate:{backend,portal,local,deno,flutter}
all gate:*     -> report
```

Fixers use a scheduler-level exclusive group named `working-tree-writer`.
Therefore only one `fix:*` process can mutate the shared checkout at a time,
even when `--concurrency` is greater than one. This was chosen over temporary
git worktrees because it needs no merge or commit machinery and does not need
automatic conflict merging. The tradeoff is lower fix throughput.
A failed or timed-out fixer does not block an unrelated fixer from being
attempted, but it may leave partial edits in the checkout; the orchestrator
does not roll changes back. Each fixer has only its requested
`verify:<scope>` dependency.

Mutating CLI modes also hold an exclusive `.loop-graph/run.lock`. This prevents
two orchestrator processes from racing state or launching fixers at the same
time. `--status` and `--dry-run` do not take the lock.

Detectors and verifiers run with `codex exec --sandbox read-only`. Fixers run
with `codex exec --sandbox workspace-write`. A verifier receives only each
finding's `id` and standalone `claim`; detector rationale is neither stored in
the detector JSON nor copied into the verifier prompt.

When a verifier confirms nothing, its `fix:*` node succeeds as an
orchestrator-level no-op. No workspace-write Codex process is spawned.

## Timeouts, exits, and logs

The default per-node timeout is 45 minutes. `gate:backend` overrides it to 90
minutes. Timeouts are declared on individual nodes in `nodes.mjs`.

Every external command is spawned directly, never through a `| tee` pipeline:

- stdin is an explicit `/dev/null` file descriptor, preventing non-TTY
  `codex exec` hangs;
- stdout and stderr both append to the node's log;
- the child is a detached process-group leader;
- timeout or interruption signals the negative PID (the complete process
  group), first with `SIGTERM` and then with `SIGKILL`;
- escalation is not cancelled merely because the direct child exits, and the
  writer mutex remains held through bounded group cleanup;
- the direct child's real exit code and signal are persisted.

Logs and artifacts are written beneath:

```text
.loop-graph/round-N/
  detect-backend.json
  verify-backend.json
  detect-backend.log
  verify-backend.log
  fix-backend.log
  gate-backend.log
  report.log
  report.md
```

The detector/verifier JSON is produced through Codex's
`--output-last-message` plus a strict output schema. The orchestrator validates
the temporary JSON and atomically promotes it. Missing, malformed, duplicate,
or incomplete verdict artifacts fail validation; they never silently become
zero findings.

## Round outcomes

Outcomes are deliberately distinct:

- `ZERO`: every DAG node and every gate succeeded, every verifier artifact was
  valid, and there were no `CONFIRMED` findings.
- `FINDINGS`: all evidence and gates succeeded, but at least one finding was
  confirmed. This remains `FINDINGS` even when the fixer repaired it; later
  clean rounds must prove convergence.
- `INDETERMINATE`: any node crashed, timed out, failed, was skipped, or had an
  invalid/missing artifact.

An indeterminate round resets the consecutive-zero counter to zero. It never
increments or preserves a prior streak. This prevents
`ZERO -> killed run -> ZERO` from being misreported as a clean streak. The streak counter never
converges a module (INV-VERIFY-053).

The streak is tied to the persisted DAG fingerprint. Changing scopes resets it
to zero. A later numbered round cannot bypass an unfinished current round; the
current round must be resumed first.

Normal dependency failure makes `report` itself `SKIPPED`. The CLI therefore
performs an unconditional finalization step after graph execution: it writes
an indeterminate `report.md` and resets the counter while preserving the
truthful skipped node status.

## Durable state and resume

State lives at `.loop-graph/state.json` and is written via same-directory
temporary files plus atomic rename. `.loop-graph/` is gitignored.

The top-level shape is:

```json
{
  "version": 1,
  "currentRound": 12,
  "consecutiveZeroRounds": 1,
  "zeroStreakFingerprint": "...",
  "rounds": {
    "12": {
      "number": 12,
      "scopes": ["backend", "portal"],
      "graphFingerprint": "...",
      "counterBeforeRound": 0,
      "counterAfterRound": 1,
      "outcome": "ZERO",
      "confirmedFindings": 0,
      "reportPath": ".loop-graph/round-12/report.md",
      "nodes": {
        "detect:backend": {
          "status": "SUCCEEDED",
          "startedAt": "...",
          "endedAt": "...",
          "exitCode": 0,
          "signal": null,
          "timedOut": false,
          "processGroupId": null,
          "logPath": ".loop-graph/round-12/detect-backend.log",
          "attempts": []
        }
      }
    }
  }
}
```

On resume, only `SUCCEEDED` nodes are skipped. `RUNNING` (stale after a crash),
`FAILED`, `SKIPPED`, and `PENDING` nodes become runnable again. Persisted
successful detector and verifier artifacts are revalidated first. An invalid
artifact invalidates that node and every downstream success.

State records each attempt, final status, timestamps, real exit code/signal,
timeout flag, active process-group ID, error or skip reason, and log path.
Attempt numbers continue across resume instead of being reused. Round
directories retain the full command output and Markdown report, so state
explains both convergence and stalling.

Detached groups belonging to a state-marked stale `RUNNING` node are terminated
before resume. To avoid killing a reused PID, cleanup refuses a live group
whose recorded identity is older than the safety window; that condition
requires human inspection instead of starting a potentially concurrent writer.

## Adding or changing a node

Edit `createRoundNodes` in `nodes.mjs`:

1. Give the node a unique `id`, `kind`, `phase`, and explicit `deps`.
2. Set `logPath`, `timeoutMs`, and `retries`.
3. For an external node, provide an async `invocation()` returning
   `{ command, args, cwd }`; use argument arrays rather than a logging pipeline.
4. If it writes the checkout, set
   `exclusiveGroup: "working-tree-writer"` and depend on its verifier.
5. If it creates structured evidence, validate a temporary artifact before
   promotion and include its shape in resume validation.
6. Add or update fake-executor coverage in `graph.test.mjs`.

Cycle, duplicate-ID, missing-dependency, and changed persisted-graph checks
fail loudly before a child is spawned.

## Safety boundary

The orchestrator never runs `git commit`, `git push`, migration/apply/reset
commands, or direct database operations. Fix prompts explicitly forbid those
actions. The `db` scope edits schema/migration source files only; it does not
apply them. The backend gate owns its clean environment and writes a receipt
bound to HEAD, tracked state, and non-ignored untracked backend inputs. The
report depends on a final receipt re-check after all parallel gates:

```bash
node scripts/canonical-backend-verification.mjs run
bash scripts/ci-local-gates.sh
bash scripts/test-edge-functions.sh supabase/functions/
cd apps/flutter && FLUTTER_SUPPRESS_ANALYTICS=true flutter test
```

The orchestrator reports and leaves all source changes uncommitted. A human
reviews the working tree and decides whether to commit or push.

## Tests

```bash
node --test scripts/loop-graph/
```

Tests use a fake executor and never invoke Codex, Docker, Deno, Flutter, git, or
a database.
