# SEC-119 corrected custody-holder PostgreSQL proof rerun — 2026-12-22

OUT-OF-LANE: backend/src/prisma/prisma.service.ts — investigate the retained custody Jest worker-teardown warning; its root cause is not established here. No warning-free or canonical finding-closure claim is made.

## Scope and source binding

Source tested: `8a88235628d41c4aaf68a46fef58ac053bb9d958` on
`fix/sec-119-custody-holder-20261221`. Initial command:

```sh
pwd && git status --short && git branch --show-current && git rev-parse HEAD
```

Output (short status had no rows):

```text
/Users/milton/Projects/BrightPath-runtime/work/w-bld-sec-119-1221
fix/sec-119-custody-holder-20261221
8a88235628d41c4aaf68a46fef58ac053bb9d958
```

Custody passed all 19 cases; ledger headroom passed all 12 cases, in separate
single-file invocations. No product/fixture repair was needed. No backend source,
fixture, amount logic, assertion, migration, threshold or registration changed.
Only this evidence record is added by this job; exact test outputs follow.

The round-3 report has exactly one failed spec, and it is the custody spec
already requested in item 1. The same one passing invocation therefore covers
both references; there is no redundant second passing custody run.

Discovery command:

```sh
node --input-type=module -e 'import assert from "node:assert/strict"; import fs from "node:fs"; const r=JSON.parse(fs.readFileSync("docs/evidence/sec-119-custody-holder-r3-20261222.json", "utf8")); const failed=r.tests.filter(t=>t.result==="FAIL"); assert.equal(failed.length, 1); assert.equal(failed[0].path, "backend/src/finance-adjustments/finance-settlement-custody-holder.postgres.integration.spec.ts"); console.log(`ROUND3_FAILED_SPEC ${failed[0].path}`); console.log("SEC119B_SELECTORS unique_specs=2 custody_runs=1 ledger_runs=1 prior_failed_spec=custody");'
```

Output:

```text
ROUND3_FAILED_SPEC backend/src/finance-adjustments/finance-settlement-custody-holder.postgres.integration.spec.ts
SEC119B_SELECTORS unique_specs=2 custody_runs=1 ledger_runs=1 prior_failed_spec=custody
```

## Prerequisites

Before every Docker command and each Jest invocation, the orchestration ran:

```sh
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600
```

Actual output immediately before custody:

```text
OK level=1 swap_rate=0p/s available=76.7GB swap_used=0.0GB
```

Workspace install (exit 0), before either test:

```sh
export TMPDIR=/Users/milton/.hermes/cache/scratch DOTENV_CONFIG_PATH=/dev/null; CI=true nice -n 10 timeout 300 pnpm install --frozen-lockfile --prefer-offline
```

Output excerpts:

```text
Lockfile is up to date, resolution step is skipped
Already up to date
backend postinstall: Done
Done in 1m 36.1s
```

The install also ran the repository's Prisma generation. Test subprocesses
received a cleared environment containing only PATH, HOME, TMPDIR,
DOTENV_CONFIG_PATH=/dev/null, LANG=C, LC_ALL=C, TZ=UTC, NODE_PATH and the explicitly
recorded local database/migration settings below. No application environment
files or provider credentials were used. PostgreSQL used synthetic loopback
trust authentication with no password.

## Owned database preparation

Orchestration command (exit 0):

```sh
nice -n 10 python3 /Users/milton/.hermes/cache/scratch/sec119b.TOtcPY/run.py setup
```

Underlying commands and actual output follow. The image, bootstrap and
filename-derived whole migration chain match
`scripts/run-r124-finance-postgres-regression.sh`; the broader runner itself was
not invoked. The migration bind mount was read-only. Every migration ran through
its own `psql -v ON_ERROR_STOP=1` session. The ledger database was cloned before
any custody fixture ran.

## Start the only assigned container

Command (exit 0):

```sh
nice -n 10 docker run --detach --name bp-job-sec119b-pg --label com.brightpath.verification=sec119-proof-rerun --publish 127.0.0.1::5432 --env POSTGRES_USER=brightpath_sec119b --env POSTGRES_DB=bp_job_sec119_proof --env POSTGRES_HOST_AUTH_METHOD=trust --mount type=bind,source=/Users/milton/Projects/BrightPath-runtime/work/w-bld-sec-119-1221/supabase/migrations,target=/proof/migrations,readonly --health-cmd 'pg_isready -h 127.0.0.1 -U brightpath_sec119b -d bp_job_sec119_proof' --health-interval 1s --health-timeout 2s --health-retries 45 postgres:17-alpine
```

Output:

```text
9f7e1d8b2e6c62c79255a9453501705960e7ee79a0fef1407b8269832faefd87
```

## Bootstrap and replay every migration

Command (exit 0):

```sh
nice -n 10 docker exec bp-job-sec119b-pg sh -c 'set -eu
export LC_ALL=C PGOPTIONS='"'"'-c client_min_messages=warning'"'"'
psql -q -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" < /proof/migrations/tests/fixtures/r124_finance_postgres_writer_bootstrap.sql
n=0
for migration in /proof/migrations/*.sql; do
  if ! output=$(psql -q -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" < "$migration" 2>&1); then
    printf '"'"'REPLAY_FAILED %s
%s
'"'"' "$migration" "$output"
    exit 1
  fi
  n=$((n + 1))
done
printf '"'"'SEC119B_WHOLE_CHAIN_REPLAY migrations=%s image=postgres:17-alpine
'"'"' "$n"
'
```

Output:

```text
WARNING:  "wal_level" is insufficient to publish logical changes
HINT:  Set "wal_level" to "logical" before creating subscriptions.
SEC119B_WHOLE_CHAIN_REPLAY migrations=734 image=postgres:17-alpine
```

The retained bootstrap warning concerns logical publication; no logical
subscription was created or claimed by these proofs. Replay and both tests
returned exit 0. The warning was not hidden or treated as a replication PASS.

## Clone the fresh whole-chain database for ledger headroom

Command (exit 0):

```sh
nice -n 10 docker exec bp-job-sec119b-pg createdb -U brightpath_sec119b -O brightpath_sec119b -T bp_job_sec119_proof brightpath_r124_lock_sec119b
```

Output:

```text
(no output)
```

## Verify PostgreSQL major version

Command (exit 0):

```sh
nice -n 10 docker exec bp-job-sec119b-pg psql -X -At -v ON_ERROR_STOP=1 -U brightpath_sec119b -d bp_job_sec119_proof -c 'SHOW server_version_num'
```

Output:

```text
170012
```

Setup command's last line:

```text
SEC119B_DATABASE image=postgres:17-alpine migrations=734 server_version_num=170012 loopback_port=55820
```

## Actual Jest subprocess settings

Both tests used NODE_PATH set to
`/Users/milton/Projects/BrightPath-runtime/work/w-bld-sec-119-1221/node_modules/.pnpm/tslib@2.8.1/node_modules`
and MIGRATIONS_DIR set to
`/Users/milton/Projects/BrightPath-runtime/work/w-bld-sec-119-1221/supabase/migrations`.

Custody: SEC119_POSTGRES_URL, DATABASE_URL and DIRECT_URL were explicitly equal to
`postgresql://brightpath_sec119b@127.0.0.1:55820/bp_job_sec119_proof`.
Its subprocess selector was:

```sh
nice -n 10 pnpm --filter backend exec jest src/finance-adjustments/finance-settlement-custody-holder.postgres.integration.spec.ts --maxWorkers=2 --runTestsByPath --colors=false
```

Ledger: R124_WRITER_POSTGRES_URL, DATABASE_URL and DIRECT_URL were explicitly equal
to `postgresql://brightpath_sec119b@127.0.0.1:55820/brightpath_r124_lock_sec119b`.
Its subprocess selector was:

```sh
nice -n 10 pnpm --filter backend exec jest src/finance-collection/ledger/ledger-headroom.postgres.integration.spec.ts --maxWorkers=2 --runTestsByPath --colors=false
```

## Corrected custody-holder proof — one invocation

Command (exit 0):

```sh
nice -n 10 python3 /Users/milton/.hermes/cache/scratch/sec119b.TOtcPY/run.py custody
```

Output (last 7 lines):

```text

A worker process has failed to exit gracefully and has been force exited. This is likely caused by tests leaking due to improper teardown. Try running with --detectOpenHandles to find leaks. Active timers can also cause this, ensure that .unref() was called on them.
Test Suites: 1 passed, 1 total
Tests:       19 passed, 19 total
Snapshots:   0 total
Time:        4.814 s
Ran all test suites within paths "src/finance-adjustments/finance-settlement-custody-holder.postgres.integration.spec.ts".
```

The complete run exercised canonical, legacy-finance and legacy-financial
paths, including the repaired sibling-school fixture cases. Retained diagnostic:

```text
A worker process has failed to exit gracefully and has been force exited. This is likely caused by tests leaking due to improper teardown. Try running with --detectOpenHandles to find leaks. Active timers can also cause this, ensure that .unref() was called on them.
```

The orchestration command's last lines were:

```text
EXIT custody: 0
SEC119B_SPEC_PASS selector=src/finance-adjustments/finance-settlement-custody-holder.postgres.integration.spec.ts tests=19 skipped=0
```

No failing first attempt or backend edit occurred in this session. The teardown
warning remains a follow-up; assertion success is not warning-free verification.

## Ledger headroom regression — one invocation

Command (exit 0):

```sh
nice -n 10 python3 /Users/milton/.hermes/cache/scratch/sec119b.TOtcPY/run.py ledger
```

Output (last 5 lines):

```text
Test Suites: 1 passed, 1 total
Tests:       12 passed, 12 total
Snapshots:   0 total
Time:        34.462 s, estimated 37 s
Ran all test suites within paths "src/finance-collection/ledger/ledger-headroom.postgres.integration.spec.ts".
```

The orchestration command's last lines were:

```text
EXIT ledger: 0
SEC119B_SPEC_PASS selector=src/finance-collection/ledger/ledger-headroom.postgres.integration.spec.ts tests=12 skipped=0
```

## Required narrow repository checks

```sh
TMPDIR=/Users/milton/.hermes/cache/scratch nice -n 10 node scripts/check-backend-jest-mount-scope.mjs
```

Exit 0, last line:

```text
PASS: 7058 backend jest specs read only inside backend/ (INV-VERIFY-097)
```

```sh
TMPDIR=/Users/milton/.hermes/cache/scratch nice -n 10 node --test scripts/script-tests-registered.test.mjs
```

Exit 0, last lines:

```text
ℹ tests 15
ℹ suites 0
ℹ pass 15
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 229.128166
```

No backend file was edited, so there are no changed production lines requiring
lint, type-check, coverage comparison or a new mutation in this evidence-only
change. Whole-backend/canonical verification, broader R124 regression and whole
CI were not run, per the single-spec/one-container task.

## Remove the recorded owned container with its volume

Command (exit 0):

```sh
nice -n 10 docker rm --force --volumes bp-job-sec119b-pg
```

Output:

```text
bp-job-sec119b-pg
```

## Read back the exact owned anonymous volume — absent

Command (exit 0):

```sh
nice -n 10 docker volume ls --filter name=d6c34cbfe9791cf9311798ee6499544e003d12dd7d0b7968f50872d0bd4fcd42 --format '{{.Name}}'
```

Output:

```text
(no output)
```

## Required final container listing — header only

Command (exit 0):

```sh
nice -n 10 docker ps -a --filter name=bp-job-sec119b
```

Output:

```text
CONTAINER ID   IMAGE     COMMAND   CREATED   STATUS    PORTS     NAMES
```

## Machine check — no matching container names

Command (exit 0):

```sh
nice -n 10 docker ps -a --filter name=bp-job-sec119b --format '{{.Names}}'
```

Output:

```text
(no output)
```

Cleanup orchestration command (exit 0):

```sh
nice -n 10 python3 /Users/milton/.hermes/cache/scratch/sec119b.TOtcPY/run.py cleanup
```

Actual completion markers:

```text
SEC119B_VOLUME_REMOVED count=1
SEC119B_STACK_REMOVED docker_ps_a_filter_name_bp_job_sec119b=empty
```

## LESSONS

- Retained custody worker-teardown warning | instance: preserve the diagnostic
  alongside the successful 19-case result, without forced exit or suppression
  | tool cause: not established; custody teardown is at
  `backend/src/finance-adjustments/finance-settlement-custody-holder.postgres.integration.spec.ts:101`
  and database construction is at `backend/src/prisma/prisma.service.ts:27`
  | class check: Jest's existing worker-exit diagnostic, not a new check
  | proof: exact warning and exit 0 above. Investigation is handed off, not closed.
- Duplicate task selector | instance: resolve the failed selector from round 3
  and execute the unique custody file once | tool cause: task items 1 and 2 name
  the same spec | class check: assert exactly one failed selector and exact path
  equality | proof: the `ROUND3_FAILED_SPEC` line above.
- Bootstrap publication warning | instance: retain it without changing the
  canonical plain-image replay for this proof | tool cause:
  `supabase/migrations/tests/fixtures/r124_finance_postgres_writer_bootstrap.sql:74`
  creates a publication | class check: replay with ON_ERROR_STOP=1 plus both
  database proofs | proof: exact warning and successful replay/test lines above.
  No logical-replication verification is claimed.
- Evidence metadata exceeded a file-tool line limit | instance: report the actual
  executed orchestration commands and read the complete short-line test logs,
  rather than parse truncated command JSON | tool cause: read_file truncates
  long lines, so the first collection attempt raised
  `json.decoder.JSONDecodeError: Invalid control character at: line 2 column 2016 (char 2017)`
  | class check: parse only untruncated metadata and assert required real summary
  lines plus empty cleanup logs before writing this record | proof: the two real
  test summaries and cleanup output above; no test rerun or invented output.

## Bounded task report

```json
{
  "verdict": "DONE",
  "commits": [
    "The final handoff supplies the single evidence-only commit hash."
  ],
  "tests": [
    {
      "command": "nice -n 10 python3 /Users/milton/.hermes/cache/scratch/sec119b.TOtcPY/run.py custody",
      "exit_code": 0,
      "last_lines": [
        "",
        "A worker process has failed to exit gracefully and has been force exited. This is likely caused by tests leaking due to improper teardown. Try running with --detectOpenHandles to find leaks. Active timers can also cause this, ensure that .unref() was called on them.",
        "Test Suites: 1 passed, 1 total",
        "Tests:       19 passed, 19 total",
        "Snapshots:   0 total",
        "Time:        4.814 s",
        "Ran all test suites within paths \"src/finance-adjustments/finance-settlement-custody-holder.postgres.integration.spec.ts\"."
      ]
    },
    {
      "command": "nice -n 10 python3 /Users/milton/.hermes/cache/scratch/sec119b.TOtcPY/run.py ledger",
      "exit_code": 0,
      "last_lines": [
        "Test Suites: 1 passed, 1 total",
        "Tests:       12 passed, 12 total",
        "Snapshots:   0 total",
        "Time:        34.462 s, estimated 37 s",
        "Ran all test suites within paths \"src/finance-collection/ledger/ledger-headroom.postgres.integration.spec.ts\"."
      ]
    }
  ],
  "stack_removed": {
    "container": "bp-job-sec119b-pg",
    "evidence_command": "nice -n 10 docker ps -a --filter name=bp-job-sec119b",
    "evidence_log_line": "CONTAINER ID   IMAGE     COMMAND   CREATED   STATUS    PORTS     NAMES",
    "volume_removed": true
  },
  "follow_ups": [
    {
      "owner": "gate owner",
      "path": "backend/src/prisma/prisma.service.ts",
      "needed": "Investigate the retained custody worker-teardown warning; root cause not established.",
      "evidence_command": "nice -n 10 python3 /Users/milton/.hermes/cache/scratch/sec119b.TOtcPY/run.py custody",
      "evidence_log_line": "A worker process has failed to exit gracefully and has been force exited. This is likely caused by tests leaking due to improper teardown. Try running with --detectOpenHandles to find leaks. Active timers can also cause this, ensure that .unref() was called on them."
    },
    {
      "owner": "gate owner at the join",
      "needed": "Preserve the predecessor-answered SEC-119 runner-registration handoff; registration is outside this evidence-only job."
    }
  ]
}
```

## Claim limits

This proves the requested owned-database rerun and named regression on the
recorded source. It does not certify code convergence, whole-backend coverage,
release readiness, deployment, live behavior or closure of the separate
registration/teardown follow-ups.

Scratch command metadata and full logs:
`/Users/milton/.hermes/cache/scratch/sec119b.TOtcPY/` (ephemeral; commands and last
output lines are preserved durably here).
