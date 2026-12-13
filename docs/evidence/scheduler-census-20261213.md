# Gate [6] scheduler catalogue census reconciliation

Base: `9547095e1d` on the assigned `fix/scheduler-census-20261213` worker branch.
Scope: reconcile retained measurements after INV-AUTHZ-156 / ADR-007 Amendment 6;
no route, DTO, catalogue entry, admission policy or application implementation changes.
This is bounded local evidence, not canonical whole-backend verification or release approval.
The task-specific instruction "one commit per check" governs the three check fixes.

## G5.5 — built HTTP census

### Requirement and measured cause

INV-AUTHZ-156 already catalogues ten existing scheduler transports as
`SCHEDULED_JOB` / `CONTROL_PLANE`. G5.5 must continue exercising every compiled
non-catalogued binding and every typed binding. Moving a binding between these
sets does not remove an HTTP assertion or admit scheduler execution.

Before editing the pins, a Node measurement reused `builtBindings()` from
`scripts/release-artifact-http-census.test.mjs` against the freshly built graph.
Like the test it cleared ambient runtime selectors, installed the test's placeholder
environment and changed to an empty temporary directory before importing AppModule.
It joined the compiled scheduled-control-plane catalogue and release entries and
asserted all of the following, not merely a difference in cardinality:

- The stale unmapped-baseline set equals the closed scheduler binding set exactly.
- Each scheduler binding occurs in the compiled graph exactly once.
- Each corresponding release entry has its exact operation id and binding, and
  classes `SCHEDULED_JOB` / `CONTROL_PLANE`.
- Removing just those ten entries from the catalogue restores the old census pins:
  2782 non-catalogued and 122 typed. With them present the counts are 2772 and 132.

Verbatim measurement output:

```text
SCHEDULER_BINDING scheduler.jobs.drain GET /api/v1/internal/jobs/drain
SCHEDULER_BINDING scheduler.payments.cleanup GET /api/v1/internal/cron/payment-cleanup
SCHEDULER_BINDING scheduler.subscriptions.lifecycle GET /api/v1/internal/cron/subscription-lifecycle
SCHEDULER_BINDING scheduler.events.retention GET /api/v1/internal/cron/event-feed-retention
SCHEDULER_BINDING scheduler.communication.outbox GET /api/v1/internal/cron/comm-outbox
SCHEDULER_BINDING scheduler.principals.exit_fence GET /api/v1/internal/cron/principal-exit-fence
SCHEDULER_BINDING scheduler.exports.generate GET /api/v1/internal/cron/cohort-export-generate
SCHEDULER_BINDING scheduler.communication.evidence_expiry GET /api/v1/internal/cron/comm-evidence-expiry
SCHEDULER_BINDING scheduler.audit.integrity GET /api/v1/internal/cron/audit-integrity
SCHEDULER_BINDING scheduler.attendance.notice_dispatch GET /api/v1/internal/cron/tertiary-notice-dispatch
SCHEDULER_DELTA_PROVED non_catalogued=2782->2772 typed=122->132 stale_baseline=10 exact_compiled_scheduler_bindings=10
```

The brief's "10 internal cron routes" means nine `/internal/cron/*` bindings
plus `/internal/jobs/drain`, not ten bindings under the cron prefix.

### Reproduction and verification

Dependencies were synchronized first using
`pnpm install --frozen-lockfile --prefer-offline` (exit 0):

```text
Lockfile is up to date, resolution step is skipped
Already up to date
```

The production build's three steps were executed individually in `backend/`
so Nest used the required 16 GiB heap rather than package.json's appended
6656 MiB override:

```sh
nice -n 10 env NODE_OPTIONS=--max-old-space-size=16384 node node_modules/@nestjs/cli/bin/nest.js build
nice -n 10 node scripts/verify-build-artifact.js
nice -n 10 node scripts/verify-build-catalogue.js
```

Verbatim build outputs (exit 0):

```text
PASS: backend build artifact is complete (7949 source modules, 7949 emitted modules, 29318 local edges)
PASS: operation catalogue matches the built artifact (sha256:f5758be1dcc27609bbc0ca6d6f3ef41db06cd7c5d5d524528895f9916847e03c count=3321 built_routes=2911 withheld=326); receipt dist/operation-catalogue.build.json
```

For each named gate run, the exact `node_test_floor` function at
`scripts/ci-local-gates.sh:224-249` was loaded verbatim into `nice -n 10 bash -c`.
Only the selected invocation was executed, never the complete gate script.
Before every heavy command the worker memory guard ran with `--wait 600` and
returned `OK`, not `HIGH`.

Command from gate [6]:
`node_test_floor 'release artifact HTTP census' scripts/release-artifact-http-census.test.mjs 5`.

```text
Before: FAIL: release artifact HTTP census (exit 1, 2/5, floor 5):
Round 1: PASS (5/5, floor 5)
Round 2: PASS (5/5, floor 5)
```

The before/round labels above identify separate executions; the text following
those labels is copied from their command output. The initial failures reported
`expected: 2782`, `actual: 2772` and `expected: 122`, `actual: 132`.

Additional direct run:
`nice -n 10 node --test --test-reporter=tap scripts/release-artifact-http-census.test.mjs`
(exit 0):

```text
# G5.5 HTTP census: non-catalogued=2772 refused-404-disabled=2772
# G5.5 typed answers: 503 RELEASE_AUTHORITY_UNAVAILABLE x132
# pass 5
# fail 0
```

Dependent-test discovery across `scripts`, `apps/portal/e2e` and `backend/src`
found the companion `scripts/release-artifact-http-revocation.test.mjs`.
Its direct TAP run exited 0 with `# pass 5` and `# fail 0`.
The closed localhost database is deliberately unavailable in these artifact
HTTP tests; their warnings are not evidence of a live backend connection.

Changed-script lint:
`nice -n 10 backend/node_modules/.bin/eslint --config scripts/agent-tool-eslint.config.mjs scripts/release-artifact-http-census.test.mjs --max-warnings=0`
returned exit 0; the command's success marker was
`PASS: eslint scripts/release-artifact-http-census.test.mjs`.

No backend source module is touched, so module coverage and changed-source-line
coverage are not applicable; no coverage threshold or exclusion was changed.
The existing invariant's meaning is unchanged, so no new clause is introduced.

## G2.1 — shrink-only unmapped-route ratchet

INV-VERIFY-090 / INV-AUTHZ-028 require the committed baseline to equal the
remaining unmapped set. The gate itself identified precisely the ten bindings
listed in the G5.5 measurement as `STALE_UNMAPPED_BASELINE`. Only those rows
were removed; other unmapped cron routes remain in the baseline.

The initial gate command was copied from section [6]:
`node_test_floor 'release catalogue unmapped-route ratchet' scripts/check-release-catalogue-unmapped.test.mjs 9`.
The same verbatim function, memory guard and `nice -n 10` wrapper described above
were used for both reruns.

```text
Before: FAIL: release catalogue unmapped-route ratchet (exit 1, 7/9, floor 9):
Round 1: PASS (9/9, floor 9)
Round 2: PASS (9/9, floor 9)
```

The suite's printed `CONTROL_AUTHORITY_BINDING_MISMATCH` is an intentional
hostile fixture in its first test, not a real-tree failure; the initial
real-tree failure was the ten stale baseline rows.

A Node assertion over `git show 9547095e1d:backend/release-catalogue-unmapped.baseline`
and the exact zero-context baseline diff verified zero additions and ten
deletions and emitted:

```text
BASELINE_SHRINK_PROVED before=3101 after=3091 added=0 removed=10
```

Independent checker commands (exit 0):

```sh
nice -n 10 node scripts/check-release-catalogue.mjs --selftest
nice -n 10 node scripts/check-release-catalogue.mjs
```

Verbatim output:

```text
release-catalogue selftest: PASS (10 cases)
release-catalogue: entries=146 failures=0 catalogue_unmapped_binding_total=3091 unmapped_new=0 (unmapped routes are denied in release-restricted runtimes; baseline backend/release-catalogue-unmapped.baseline)
```

No catalogue entry was added or edited, so route/DTO generation and the G3.4
catalogue-addition pin do not apply to this change.
